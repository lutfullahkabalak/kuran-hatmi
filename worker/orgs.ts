/**
 * Kurum entegrasyonu (ayrıntı ve örnekler: docs/entegrasyon.md).
 *
 * Kayıtlı bir kurum, kendi kullanıcısını HS256 ile imzalanmış kısa ömürlü bir JWT ile `/api/sso` adresine
 * gönderir. Token doğrulanınca kullanıcı telefon numarasıyla Hatim hesabına eşleşir (yoksa hesap açılır),
 * oturum açılır ve kurumdaki grupları kaydedilir. Kullanıcı ana sayfada kurumun ve gruplarının hatimlerini görür.
 */
import { Hono } from "hono";
import type { Context } from "hono";
import { type AppEnv, createSession, destroySession, requireUser } from "./auth";
import { normalizePhone } from "../shared/phone";
import type { OrgMembership } from "../shared/quran";

export const SSO_AUDIENCE = "hatim";
/** Token ömrü (exp − iat) en fazla bu kadar olabilir. */
export const SSO_MAX_LIFETIME_S = 600;
/** Saat farkı toleransı. */
const CLOCK_SKEW_S = 60;
export const SSO_MAX_GROUPS = 500;
const ID_RE = /^[A-Za-z0-9._:@-]{1,64}$/;
export const ORG_ID_RE = /^[a-z0-9][a-z0-9-]{1,31}$/;

/** `/giris?sso_hata=<kod>` ile kullanıcıya gösterilen hata kodları. */
export type SsoError = "gecersiz" | "imza" | "kurum" | "suresi-dolmus" | "kullanilmis" | "telefon" | "ad";

export type SsoClaims = {
  iss: string;
  aud: string;
  sub: string;
  jti: string;
  iat: number;
  exp: number;
  phone: string;
  name: string;
  manager: boolean;
  groups: { id: string; name: string; manager: boolean }[];
  returnTo: string;
};

const enc = new TextEncoder();
const dec = new TextDecoder();

function b64urlDecode(part: string): Uint8Array | null {
  if (!/^[A-Za-z0-9_-]*$/.test(part)) return null;
  const b64 = part.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (part.length % 4)) % 4);
  try {
    return Uint8Array.from(atob(b64), (ch) => ch.charCodeAt(0));
  } catch {
    return null;
  }
}

function parseJson(bytes: Uint8Array | null): Record<string, unknown> | null {
  if (!bytes) return null;
  try {
    const v = JSON.parse(dec.decode(bytes));
    return v && typeof v === "object" && !Array.isArray(v) ? v : null;
  } catch {
    return null;
  }
}

function cleanName(v: unknown, max: number) {
  return typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "";
}

/** Yalnızca site içi yol (açık yönlendirme olmasın): "/" ile başlar, "//" ya da "/\" ile başlamaz. */
export function safeReturnTo(v: unknown) {
  return typeof v === "string" && /^\/(?![/\\])[^\s]*$/.test(v) && v.length <= 300 ? v : "/";
}

/** JWT'nin başlık ve gövdesini çözer; imzayı doğrulamaz. */
export function decodeJwt(token: string) {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const header = parseJson(b64urlDecode(parts[0]));
  const payload = parseJson(b64urlDecode(parts[1]));
  const signature = b64urlDecode(parts[2]);
  if (!header || !payload || !signature) return null;
  return { header, payload, signature, signed: enc.encode(`${parts[0]}.${parts[1]}`) };
}

/** HS256 imzasını sabit zamanlı karşılaştırmayla doğrular (WebCrypto verify). Anahtar: sırrın UTF-8 baytları. */
export async function verifyHs256(signed: Uint8Array, signature: Uint8Array, secret: string) {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, [
    "verify",
  ]);
  return crypto.subtle.verify("HMAC", key, signature, signed);
}

/** Token'ı doğrular ve alanları temizler. Tek kullanımlık kontrolü (jti) burada yapılmaz. */
export async function verifySsoToken(
  db: D1Database,
  token: string,
  now = Date.now(),
): Promise<{ claims: SsoClaims; orgName: string } | { error: SsoError }> {
  const jwt = decodeJwt(token.trim());
  if (!jwt || jwt.header.alg !== "HS256") return { error: "gecersiz" };
  const p = jwt.payload;
  if (typeof p.iss !== "string" || !ORG_ID_RE.test(p.iss)) return { error: "kurum" };
  const org = await db
    .prepare("SELECT name, secret FROM orgs WHERE id = ? AND active = 1")
    .bind(p.iss)
    .first<{ name: string; secret: string }>();
  if (!org) return { error: "kurum" };
  if (!(await verifyHs256(jwt.signed, jwt.signature, org.secret))) return { error: "imza" };

  const nowS = Math.floor(now / 1000);
  const aud = Array.isArray(p.aud) ? p.aud : [p.aud];
  if (!aud.includes(SSO_AUDIENCE)) return { error: "gecersiz" };
  if (typeof p.iat !== "number" || typeof p.exp !== "number") return { error: "gecersiz" };
  if (p.exp <= nowS || p.iat > nowS + CLOCK_SKEW_S) return { error: "suresi-dolmus" };
  if (p.exp - p.iat > SSO_MAX_LIFETIME_S) return { error: "gecersiz" };
  if (typeof p.jti !== "string" || p.jti.length < 8 || p.jti.length > 128) return { error: "gecersiz" };
  if (typeof p.sub !== "string" || !ID_RE.test(p.sub)) return { error: "gecersiz" };

  const phone = normalizePhone(typeof p.phone === "string" ? p.phone : "");
  if (!phone) return { error: "telefon" };
  const name = cleanName(p.name, 60);
  if (name.length < 2) return { error: "ad" };

  const groups = new Map<string, SsoClaims["groups"][number]>();
  if (p.groups !== undefined) {
    if (!Array.isArray(p.groups) || p.groups.length > SSO_MAX_GROUPS) return { error: "gecersiz" };
    for (const g of p.groups as unknown[]) {
      const item = g as { id?: unknown; name?: unknown; manager?: unknown } | null;
      const id = typeof item?.id === "number" ? String(item.id) : item?.id;
      const gname = cleanName(item?.name, 80);
      if (typeof id !== "string" || !ID_RE.test(id) || !gname) return { error: "gecersiz" };
      groups.set(id, { id, name: gname, manager: item?.manager === true });
    }
  }

  return {
    orgName: org.name,
    claims: {
      iss: p.iss,
      aud: SSO_AUDIENCE,
      sub: p.sub,
      jti: p.jti,
      iat: p.iat,
      exp: p.exp,
      phone,
      name,
      manager: p.manager === true,
      groups: [...groups.values()],
      returnTo: safeReturnTo(p.return_to),
    },
  };
}

/**
 * Kurum kullanıcısını Hatim hesabına bağlar: önce daha önceki bağlantı (kurum + sub), yoksa telefon numarası,
 * o da yoksa yeni hesap. Ardından kurumdaki yetki ve grup üyelikleri token'dakiyle değiştirilir.
 */
export async function linkOrgUser(db: D1Database, c: SsoClaims, now = Date.now()) {
  const linked = await db
    .prepare("SELECT user_id FROM org_users WHERE org_id = ? AND external_id = ?")
    .bind(c.iss, c.sub)
    .first<{ user_id: string }>();
  let userId = linked?.user_id;
  if (!userId) {
    const byPhone = await db.prepare("SELECT id FROM users WHERE phone = ?").bind(c.phone).first<{ id: string }>();
    userId = byPhone?.id;
  }
  if (!userId) {
    userId = crypto.randomUUID();
    await db
      .prepare("INSERT INTO users (id, name, email, phone, password_hash, created_at) VALUES (?, ?, ?, ?, '', ?)")
      .bind(userId, c.name, `tel:${c.phone}`, c.phone, now)
      .run();
  }

  const stmts: D1PreparedStatement[] = [
    // Aynı Hatim hesabı kurumda başka bir kimliğe bağlıysa o bağlantı bu kimliğe taşınır.
    db.prepare("DELETE FROM org_users WHERE org_id = ? AND user_id = ? AND external_id != ?").bind(c.iss, userId, c.sub),
    db
      .prepare(
        `INSERT INTO org_users (org_id, external_id, user_id, manager, synced_at) VALUES (?, ?, ?, ?, ?)
         ON CONFLICT (org_id, external_id) DO UPDATE SET user_id = excluded.user_id, manager = excluded.manager,
           synced_at = excluded.synced_at`,
      )
      .bind(c.iss, c.sub, userId, c.manager ? 1 : 0, now),
    db.prepare("DELETE FROM org_group_members WHERE org_id = ? AND user_id = ?").bind(c.iss, userId),
  ];
  for (const g of c.groups) {
    stmts.push(
      db
        .prepare(
          `INSERT INTO org_groups (org_id, external_id, name) VALUES (?, ?, ?)
           ON CONFLICT (org_id, external_id) DO UPDATE SET name = excluded.name`,
        )
        .bind(c.iss, g.id, g.name),
      db
        .prepare("INSERT INTO org_group_members (org_id, group_id, user_id, manager) VALUES (?, ?, ?, ?)")
        .bind(c.iss, g.id, userId, g.manager ? 1 : 0),
    );
  }
  await db.batch(stmts);
  return userId;
}

/** Token'ı bir kez kullanılmış olarak kaydeder; daha önce kullanıldıysa false. Süresi geçenleri temizler. */
async function consumeJti(db: D1Database, c: SsoClaims, now: number) {
  const [, res] = await db.batch([
    db.prepare("DELETE FROM org_token_uses WHERE expires_at < ?").bind(now),
    db
      .prepare("INSERT OR IGNORE INTO org_token_uses (org_id, jti, expires_at) VALUES (?, ?, ?)")
      .bind(c.iss, c.jti, (c.exp + CLOCK_SKEW_S) * 1000),
  ]);
  return (res.meta.changes ?? 0) > 0;
}

export async function orgMemberships(db: D1Database, userId: string): Promise<OrgMembership[]> {
  const [{ results: orgs }, { results: groups }] = await db.batch([
    db
      .prepare(
        `SELECT o.id, o.name, ou.manager FROM org_users ou JOIN orgs o ON o.id = ou.org_id
         WHERE ou.user_id = ? AND o.active = 1 ORDER BY o.name`,
      )
      .bind(userId),
    db
      .prepare(
        `SELECT m.org_id AS orgId, g.external_id AS id, g.name, m.manager FROM org_group_members m
         JOIN org_groups g ON g.org_id = m.org_id AND g.external_id = m.group_id
         WHERE m.user_id = ? ORDER BY g.name`,
      )
      .bind(userId),
  ]) as [
    D1Result<{ id: string; name: string; manager: number }>,
    D1Result<{ orgId: string; id: string; name: string; manager: number }>,
  ];
  return orgs.map((o) => ({
    id: o.id,
    name: o.name,
    manager: o.manager === 1,
    groups: groups
      .filter((g) => g.orgId === o.id)
      .map((g) => ({ id: g.id, name: g.name, manager: g.manager === 1 })),
  }));
}

/**
 * Hatmi bir kuruma / gruba paylaşma yetkisi. Kurum geneli: kurum yöneticisi. Grup: o grubun yöneticisi ya da
 * (grup kullanıcının listesindeyse) kurum yöneticisi. Hata yoksa null.
 */
export async function checkShareTarget(db: D1Database, userId: string, orgId: string, groupId: string | null) {
  const org = (await orgMemberships(db, userId)).find((o) => o.id === orgId);
  if (!org) return "Bu kurumda hatim açamazsınız.";
  if (groupId === null) return org.manager ? null : "Kurumun tamamına hatim açma yetkiniz yok.";
  const group = org.groups.find((g) => g.id === groupId);
  if (!group) return "Bu gruba hatim açamazsınız.";
  return group.manager || org.manager ? null : "Bu gruba hatim açma yetkiniz yok.";
}

/** Ana sayfa listesine kurum/grup hatimlerini ekleyen koşul; iki kez kullanıcı kimliği bağlanır. */
export const ORG_VISIBLE_SQL = `(h.org_id IS NOT NULL AND EXISTS (SELECT 1 FROM orgs o WHERE o.id = h.org_id AND o.active = 1) AND (
    (h.org_group_id IS NULL AND EXISTS (SELECT 1 FROM org_users ou WHERE ou.org_id = h.org_id AND ou.user_id = ?))
    OR EXISTS (SELECT 1 FROM org_group_members gm WHERE gm.org_id = h.org_id AND gm.group_id = h.org_group_id AND gm.user_id = ?)))`;

async function readToken(c: Context<AppEnv>) {
  if (c.req.method === "POST") {
    const type = c.req.header("content-type") ?? "";
    if (type.includes("application/json")) {
      const body = await c.req.json<{ token?: unknown }>().catch(() => null);
      return typeof body?.token === "string" ? body.token : "";
    }
    const form = await c.req.parseBody().catch(() => null);
    return typeof form?.token === "string" ? form.token : "";
  }
  return c.req.query("token") ?? "";
}

export const orgRoutes = new Hono<AppEnv>();

/**
 * Tek oturum açma (SSO). `GET /api/sso?token=…` ya da `POST /api/sso` (form alanı `token`; uzun grup listeleri
 * için önerilir). Başarıda oturum açılır ve `return_to` yoluna (varsayılan "/") yönlendirilir; hatada
 * `/giris?sso_hata=<kod>` sayfasına.
 */
orgRoutes.on(["GET", "POST"], "/sso", async (c) => {
  c.header("Cache-Control", "no-store");
  c.header("Referrer-Policy", "no-referrer");
  const fail = (code: SsoError) => c.redirect(`/giris?sso_hata=${code}`, 303);
  const token = await readToken(c);
  if (!token || token.length > 64_000) return fail("gecersiz");
  const now = Date.now();
  const result = await verifySsoToken(c.env.DB, token, now);
  if ("error" in result) return fail(result.error);
  const { claims } = result;
  if (!(await consumeJti(c.env.DB, claims, now))) return fail("kullanilmis");
  const userId = await linkOrgUser(c.env.DB, claims, now);
  // Tarayıcıda başka bir hesap açıksa kapatılır; kurumdan gelen kişi kendi hesabıyla girer.
  await destroySession(c);
  await createSession(c, userId);
  return c.redirect(claims.returnTo, 303);
});

/** Kullanıcının kurumları ve grupları (hatim açarken paylaşım seçenekleri için). */
orgRoutes.get("/me/orgs", requireUser, async (c) => {
  c.header("Cache-Control", "private, no-store");
  return c.json({ orgs: await orgMemberships(c.env.DB, c.get("user")!.id) });
});
