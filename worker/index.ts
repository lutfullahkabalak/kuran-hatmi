import { Hono } from "hono";
import {
  type AppEnv,
  createSession,
  destroyOtherSessions,
  destroySession,
  hashPassword,
  loadUser,
  requireUser,
  toUser,
  type UserRow,
  verifyPassword,
} from "./auth";
import { normalizePhone } from "../shared/phone";
import { type Claim, HIZB_COUNT, type HatimDetail, type HatimSummary, MAX_ROUNDS, type ReadingPart } from "../shared/quran";
import {
  CUSTOM_MAX_PARTS,
  CUSTOM_MIN_PARTS,
  CUSTOM_PART_MAX_LEN,
  isHatimKind,
  packageOf,
} from "../shared/packages";
import {
  type Rotation,
  HISTORY_ROUNDS,
  MAX_DAYS,
  MIN_DAYS,
  dayIndex,
  dayStart,
  isDays,
  partToSeat,
  MAX_END_DAYS,
  isEnded,
  lastRound,
  nextTourRound,
  parseDateInput,
  roundAt,
  roundSpan,
  seatToPart,
  shiftsAt,
} from "../shared/rotation";
import { ORG_VISIBLE_SQL, checkShareTarget, orgRoutes } from "./orgs";

const app = new Hono<AppEnv>().basePath("/api");

app.use("*", loadUser);

app.onError((err, c) => {
  console.error(err);
  return c.json({ error: "Beklenmeyen bir hata oluştu." }, 500);
});

// Kurum entegrasyonu: /api/sso ve /api/me/orgs (worker/orgs.ts, docs/entegrasyon.md).
app.route("/", orgRoutes);

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function shortId() {
  const alphabet = "abcdefghijkmnpqrstuvwxyz23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(10));
  return [...bytes].map((b) => alphabet[b % alphabet.length]).join("");
}

/* ---------------- Auth ---------------- */

app.get("/auth/me", (c) => c.json({ user: c.get("user") }));

const USER_COLS = "id, name, email, phone, password_hash";

/**
 * Telefonla giriş (SMS doğrulaması yok, sahip kararı):
 * - numara yeni: `name` gelmediyse { need: "name" }, geldiyse hesap açılır;
 * - hesap şifresiz: doğrudan giriş;
 * - hesap şifreli: `password` gelmediyse { need: "password" }, gelirse doğrulanır.
 */
app.post("/auth/phone", async (c) => {
  const body = await c.req.json<{ phone?: string; name?: string; password?: string }>().catch(() => ({}) as never);
  const phone = normalizePhone(body.phone ?? "");
  if (!phone) return c.json({ error: "Geçerli bir telefon numarası girin." }, 400);

  const row = await c.env.DB.prepare(`SELECT ${USER_COLS} FROM users WHERE phone = ?`).bind(phone).first<UserRow>();
  if (!row) {
    const name = body.name?.replace(/\s+/g, " ").trim() ?? "";
    if (!name) return c.json({ need: "name" });
    if (name.length < 2 || name.length > 60) return c.json({ error: "Lütfen adınızı ve soyadınızı girin." }, 400);
    const id = crypto.randomUUID();
    await c.env.DB.prepare(
      "INSERT INTO users (id, name, email, phone, password_hash, created_at) VALUES (?, ?, ?, ?, '', ?)",
    )
      .bind(id, name, `tel:${phone}`, phone, Date.now())
      .run();
    await createSession(c, id);
    return c.json({ user: toUser({ id, name, email: `tel:${phone}`, phone, password_hash: "" }) });
  }
  if (row.password_hash) {
    if (!body.password) return c.json({ need: "password" });
    if (!(await verifyPassword(body.password, row.password_hash))) return c.json({ error: "Şifre hatalı." }, 401);
  }
  await createSession(c, row.id);
  return c.json({ user: toUser(row) });
});

/** Eski e-posta + şifre hesapları için giriş (yeni e-posta kaydı yok). */
app.post("/auth/login", async (c) => {
  const body = await c.req.json<{ email?: string; password?: string }>().catch(() => ({}) as never);
  const email = body.email?.trim().toLowerCase() ?? "";
  if (!EMAIL_RE.test(email)) return c.json({ error: "Geçerli bir e-posta adresi girin." }, 400);
  const row = await c.env.DB.prepare(`SELECT ${USER_COLS} FROM users WHERE email = ?`).bind(email).first<UserRow>();
  if (!row || !(await verifyPassword(body.password ?? "", row.password_hash))) {
    return c.json({ error: "E-posta veya şifre hatalı." }, 401);
  }
  await createSession(c, row.id);
  return c.json({ user: toUser(row) });
});

/** Şifre koyma / değiştirme / kaldırma. Şifre varsa mevcut şifre istenir. */
app.post("/auth/password", requireUser, async (c) => {
  const body = await c.req.json<{ password?: string; current?: string; remove?: boolean }>().catch(() => ({}) as never);
  const me = c.get("user")!;
  const row = await c.env.DB.prepare(`SELECT ${USER_COLS} FROM users WHERE id = ?`).bind(me.id).first<UserRow>();
  if (!row) return c.json({ error: "Hesap bulunamadı." }, 404);
  if (row.password_hash && !(await verifyPassword(body.current ?? "", row.password_hash))) {
    return c.json({ error: "Mevcut şifre hatalı." }, 401);
  }
  if (body.remove) {
    if (!row.phone) return c.json({ error: "Telefon numarası olmayan hesapta şifre kaldırılamaz." }, 400);
    await c.env.DB.prepare("UPDATE users SET password_hash = '' WHERE id = ?").bind(me.id).run();
    return c.json({ user: toUser({ ...row, password_hash: "" }) });
  }
  const password = body.password ?? "";
  if (password.length < 6) return c.json({ error: "Şifre en az 6 karakter olmalı." }, 400);
  const hash = await hashPassword(password);
  await c.env.DB.prepare("UPDATE users SET password_hash = ? WHERE id = ?").bind(hash, me.id).run();
  await destroyOtherSessions(c, me.id);
  return c.json({ user: toUser({ ...row, password_hash: hash }) });
});

/** Eski e-posta hesabına telefon numarası ekleme. */
app.post("/auth/phone/link", requireUser, async (c) => {
  const body = await c.req.json<{ phone?: string }>().catch(() => ({}) as never);
  const phone = normalizePhone(body.phone ?? "");
  if (!phone) return c.json({ error: "Geçerli bir telefon numarası girin." }, 400);
  const me = c.get("user")!;
  const taken = await c.env.DB.prepare("SELECT 1 FROM users WHERE phone = ? AND id != ?").bind(phone, me.id).first();
  if (taken) return c.json({ error: "Bu numara başka bir hesapta kayıtlı." }, 409);
  await c.env.DB.prepare("UPDATE users SET phone = ? WHERE id = ?").bind(phone, me.id).run();
  const row = await c.env.DB.prepare(`SELECT ${USER_COLS} FROM users WHERE id = ?`).bind(me.id).first<UserRow>();
  return c.json({ user: toUser(row!) });
});

app.post("/auth/logout", async (c) => {
  await destroySession(c);
  return c.json({ ok: true });
});

/* ---------------- Hatimler ---------------- */

const SUMMARY_SQL = `
  SELECT h.id, h.kind, h.parts, h.title, h.description, h.created_by AS createdBy, u.name AS creatorName,
         h.created_at AS createdAt, h.rounds, h.cycle_days AS cycleDays, h.shift_days AS shiftDays, h.starts_at AS startsAt, h.ends_at AS endsAt,
         -- Tamamen alınmış parça sayısı: tam kayıt ya da 4 hizbi de alınmış cüz.
         (SELECT COUNT(DISTINCT c.round * 1000 + c.juz) FROM juz_claims c WHERE c.hatim_id = h.id AND (c.hizb = 0 OR
            (SELECT COUNT(*) FROM juz_claims x WHERE x.hatim_id = c.hatim_id AND x.round = c.round AND x.juz = c.juz) >= 4)) AS claimed,
         (SELECT COUNT(DISTINCT c.round * 1000 + c.juz) FROM juz_claims c WHERE c.hatim_id = h.id AND (c.hizb = 0 OR
            (SELECT COUNT(*) FROM juz_claims x WHERE x.hatim_id = c.hatim_id AND x.round = c.round AND x.juz = c.juz) >= 4)) AS completed,
         (SELECT COUNT(DISTINCT c.user_id) FROM juz_claims c WHERE c.hatim_id = h.id) AS participants,
         (SELECT MAX(c.claimed_at) FROM juz_claims c WHERE c.hatim_id = h.id) AS lastClaimAt,
         h.org_id AS orgId, o.name AS orgName, h.org_group_id AS groupId, g.name AS groupName
  FROM hatims h JOIN users u ON u.id = h.created_by
  LEFT JOIN orgs o ON o.id = h.org_id
  LEFT JOIN org_groups g ON g.org_id = h.org_id AND g.external_id = h.org_group_id`;

type SummaryRow = Omit<HatimSummary, "parts" | "completedAt" | "currentRound" | "firstRound" | "org" | "group"> & {
  parts: string | null;
  lastClaimAt: number | null;
  orgId: string | null;
  orgName: string | null;
  groupId: string | null;
  groupName: string | null;
};

function rotationOf(row: {
  cycleDays: number | null;
  shiftDays: number | null;
  startsAt: number | null;
  endsAt: number | null;
}): Rotation | null {
  return row.cycleDays && row.shiftDays && row.startsAt
    ? { cycleDays: row.cycleDays, shiftDays: row.shiftDays, startsAt: row.startsAt, endsAt: row.endsAt }
    : null;
}

function toSummary(row: SummaryRow): HatimSummary {
  let parts: string[] | null = null;
  if (row.parts) {
    try {
      parts = JSON.parse(row.parts);
    } catch {
      parts = null;
    }
  }
  const { lastClaimAt, orgId, orgName, groupId, groupName, ...fields } = row;
  const rest = {
    ...fields,
    org: orgId ? { id: orgId, name: orgName ?? orgId } : null,
    group: orgId && groupId ? { id: groupId, name: groupName ?? groupId } : null,
  };
  const rot = rotationOf(row);
  if (rot) {
    // Dönüşlü hatim bitiş tarihine kadar (yoksa hiç bitmeden) sürer; gösterilen hatimler: son birkaç dönem,
    // bu dönem ve sıradaki dönem. Bitiş tarihi geçtiyse son dönem "bu dönem" olarak kalır.
    const last = lastRound(rot) ?? Infinity;
    const current = Math.min(roundAt(rot, Date.now()), last);
    return {
      ...rest,
      parts,
      rounds: Math.min(current + 1, last),
      currentRound: current,
      firstRound: Math.max(1, current - HISTORY_ROUNDS),
      completedAt: null,
    };
  }
  // Ayrı “okudum” adımı yok: tüm parçalar alınınca hatim tamamlanır, tarih son alınan parçanınkidir.
  const done = row.claimed >= packageOf(row.kind, parts).count * row.rounds;
  return { ...rest, parts, currentRound: null, firstRound: 1, completedAt: done ? lastClaimAt : null };
}

app.use("/hatims/*", requireUser);
app.use("/hatims", requireUser);

/**
 * Ana sayfada kullanıcının üyesi olduğu hatimler (açtığı, parça aldığı, bağlantıyla açtığı) ile bağlı olduğu
 * kurumun geneline ya da gruplarına paylaşılan hatimler listelenir.
 */
app.get("/hatims", async (c) => {
  const userId = c.get("user")!.id;
  const { results } = await c.env.DB.prepare(
    `${SUMMARY_SQL}
     WHERE EXISTS (SELECT 1 FROM hatim_members m WHERE m.hatim_id = h.id AND m.user_id = ?)
        OR ${ORG_VISIBLE_SQL}
     ORDER BY h.created_at DESC LIMIT 300`,
  )
    .bind(userId, userId, userId)
    .all<SummaryRow>();
  return c.json({ hatims: results.map(toSummary) });
});

app.post("/hatims", async (c) => {
  const body = await c.req
    .json<{
      title?: string;
      description?: string;
      kind?: string;
      parts?: unknown;
      rounds?: unknown;
      cycleDays?: unknown;
      shiftDays?: unknown;
      endsOn?: unknown;
      org?: unknown;
      group?: unknown;
    }>()
    .catch(() => ({}) as never);
  if (!isHatimKind(body.kind ?? "kuran")) return c.json({ error: "Geçersiz hatim paketi." }, 400);
  const kind = body.kind ?? "kuran";
  const title = body.title?.trim() ?? "";
  const description = body.description?.trim() || null;
  if (title.length < 2 || title.length > 80) return c.json({ error: "Hatim adı 2–80 karakter olmalı." }, 400);
  if (description && description.length > 280) return c.json({ error: "Açıklama en fazla 280 karakter." }, 400);
  let parts: string | null = null;
  if (kind === "ozel") {
    const list = Array.isArray(body.parts)
      ? body.parts.map((p) => (typeof p === "string" ? p.replace(/\s+/g, " ").trim() : "")).filter(Boolean)
      : [];
    if (list.length < CUSTOM_MIN_PARTS || list.length > CUSTOM_MAX_PARTS)
      return c.json({ error: `Özel hatimde ${CUSTOM_MIN_PARTS}–${CUSTOM_MAX_PARTS} bölüm olmalı.` }, 400);
    if (list.some((p) => p.length > CUSTOM_PART_MAX_LEN))
      return c.json({ error: `Bölüm adları en fazla ${CUSTOM_PART_MAX_LEN} karakter olmalı.` }, 400);
    parts = JSON.stringify(list);
  }
  const rounds = Number(body.rounds ?? 1);
  if (!Number.isInteger(rounds) || rounds < 1 || rounds > MAX_ROUNDS)
    return c.json({ error: `Hatim sayısı 1–${MAX_ROUNDS} olmalı.` }, 400);
  // Dönüşlü hatim: okuma süresi ve sıradaki parçaya geçme aralığı, gün olarak (aralık süreden kısa olamaz).
  const cycle = body.cycleDays ?? null;
  const shift = body.shiftDays ?? cycle;
  if (cycle !== null) {
    if (!isDays(cycle) || !isDays(shift))
      return c.json({ error: `Gün sayıları ${MIN_DAYS}–${MAX_DAYS} arasında olmalı.` }, 400);
    if (shift < cycle) return c.json({ error: "Sıradakine geçiş, okuma süresinden kısa olamaz." }, 400);
  }
  const now = Date.now();
  // Bitiş tarihi isteğe bağlı, "YYYY-AA-GG" (Türkiye takvim günü); bugünden önce olamaz.
  let endsAt: number | null = null;
  if (body.endsOn) {
    const day = typeof body.endsOn === "string" ? parseDateInput(body.endsOn) : null;
    const today = dayIndex(now);
    if (day === null) return c.json({ error: "Geçersiz bitiş tarihi." }, 400);
    if (day < today) return c.json({ error: "Bitiş tarihi bugünden önce olamaz." }, 400);
    if (day > today + MAX_END_DAYS) return c.json({ error: "Bitiş tarihi en fazla 5 yıl sonrası olabilir." }, 400);
    endsAt = dayStart(day);
  }
  const userId = c.get("user")!.id;
  // Kurum entegrasyonu: hatim bir kurumun tamamına ya da bir grubuna paylaşılabilir (yetkiye bağlı).
  const orgId = typeof body.org === "string" && body.org ? body.org : null;
  const groupId = orgId && typeof body.group === "string" && body.group ? body.group : null;
  if (orgId) {
    const denied = await checkShareTarget(c.env.DB, userId, orgId, groupId);
    if (denied) return c.json({ error: denied }, 403);
  }
  const id = shortId();
  const startsAt = cycle ? dayStart(dayIndex(now)) : null;
  await c.env.DB.batch([
    c.env.DB.prepare(
      `INSERT INTO hatims (id, kind, parts, title, description, created_by, created_at, rounds, cycle_days, shift_days, starts_at, ends_at, org_id, org_group_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).bind(id, kind, parts, title, description, userId, now, cycle ? 1 : rounds, cycle, cycle ? shift : null, startsAt, endsAt, orgId, groupId),
    c.env.DB.prepare("INSERT INTO hatim_members (hatim_id, user_id, joined_at) VALUES (?, ?, ?)").bind(id, userId, now),
  ]);
  return c.json({ id });
});

async function loadHatim(db: D1Database, id: string, userId: string): Promise<HatimDetail | null> {
  const row = await db.prepare(`${SUMMARY_SQL} WHERE h.id = ?`).bind(id).first<SummaryRow>();
  if (!row) return null;
  const hatim = toSummary(row);
  const { results } = await db
    .prepare(
      `SELECT c.round, c.juz, c.hizb, c.user_id AS userId, u.name AS userName, c.claimed_at AS claimedAt,
              c.completed_at AS completedAt
       FROM juz_claims c JOIN users u ON u.id = c.user_id WHERE c.hatim_id = ? ORDER BY c.round, c.juz, c.hizb`,
    )
    .bind(id)
    .all<Claim>();
  const rot = rotationOf(hatim);
  if (!rot) return { ...hatim, claims: results, readingMarks: [] };
  const { results: readingMarks } = await db.prepare(
    "SELECT round, juz, hizb, is_read AS read FROM hatim_reading_marks WHERE hatim_id = ? AND user_id = ?",
  ).bind(id, userId).all<ReadingPart & { read: number }>();
  // Dönüşlü: koltuklar (round = 1) her dönemde o dönemin parçasına kaydırılarak gösterilir.
  // Kişi, koltuğu aldığı dönemden önceki dönemlerde görünmez.
  const count = packageOf(hatim.kind, hatim.parts).count;
  const claims: Claim[] = [];
  for (let r = hatim.firstRound; r <= hatim.rounds; r++) {
    const shifts = shiftsAt(rot, r);
    for (const seat of results)
      if (roundAt(rot, seat.claimedAt) <= r) claims.push({ ...seat, round: r, juz: seatToPart(seat.juz, shifts, count) });
  }
  claims.sort((a, b) => a.round - b.round || a.juz - b.juz || a.hizb - b.hizb);
  return { ...hatim, claims, readingMarks: readingMarks.map((mark) => ({ ...mark, read: mark.read === 1 })) };
}

app.get("/hatims/:id", async (c) => {
  const hatim = await loadHatim(c.env.DB, c.req.param("id"), c.get("user")!.id);
  if (!hatim) return c.json({ error: "Hatim bulunamadı." }, 404);
  // Bağlantıyla açan kişi üye olur; hatim artık onun ana sayfasında da görünür.
  await c.env.DB.prepare("INSERT OR IGNORE INTO hatim_members (hatim_id, user_id, joined_at) VALUES (?, ?, ?)")
    .bind(hatim.id, c.get("user")!.id, Date.now())
    .run();
  c.header("Cache-Control", "private, no-store");
  return c.json({ hatim });
});

app.delete("/hatims/:id", async (c) => {
  const res = await c.env.DB.prepare("DELETE FROM hatims WHERE id = ? AND created_by = ?")
    .bind(c.req.param("id"), c.get("user")!.id)
    .run();
  if (!res.meta.changes) return c.json({ error: "Bu hatmi yalnızca oluşturan kişi silebilir." }, 403);
  return c.json({ ok: true });
});

/** Hatmi açan kişi bir hatim daha ekler. */
app.post("/hatims/:id/rounds", async (c) => {
  const id = c.req.param("id");
  const res = await c.env.DB.prepare(
    "UPDATE hatims SET rounds = rounds + 1 WHERE id = ? AND created_by = ? AND rounds < ? AND cycle_days IS NULL",
  )
    .bind(id, c.get("user")!.id, MAX_ROUNDS)
    .run();
  if (!res.meta.changes) return c.json({ error: "Yalnızca hatmi açan kişi hatim ekleyebilir." }, 403);
  return c.json({ hatim: await loadHatim(c.env.DB, id, c.get("user")!.id) });
});

function parseRound(body: { round?: unknown }, rounds: number) {
  const round = Number(body.round ?? 1);
  return Number.isInteger(round) && round >= 1 && round <= rounds ? round : null;
}

function parseJuz(body: { juz?: unknown }) {
  const juz = Number(body.juz);
  return Number.isInteger(juz) && juz >= 1 && juz <= CUSTOM_MAX_PARTS ? juz : null;
}

/** 0 = parçanın tamamı, 1–4 = hizb. */
function parseHizb(body: { hizb?: unknown }) {
  const hizb = Number(body.hizb ?? 0);
  return Number.isInteger(hizb) && hizb >= 0 && hizb <= HIZB_COUNT ? hizb : null;
}

type TargetRow = {
  kind: string;
  parts: string | null;
  rounds: number;
  cycleDays: number | null;
  shiftDays: number | null;
  startsAt: number | null;
  endsAt: number | null;
};

function loadTarget(db: D1Database, id: string) {
  return db
    .prepare("SELECT kind, parts, rounds, cycle_days AS cycleDays, shift_days AS shiftDays, starts_at AS startsAt, ends_at AS endsAt FROM hatims WHERE id = ?")
    .bind(id)
    .first<TargetRow>();
}

app.post("/hatims/:id/reading", async (c) => {
  const body = await c.req.json<Partial<ReadingPart> & { read?: boolean }>().catch(() => null);
  const round = body?.round;
  if (!body || typeof round !== "number" || !Number.isSafeInteger(round) || round < 1 || typeof body.read !== "boolean")
    return c.json({ error: "Geçersiz okuma işareti." }, 400);
  const juz = parseJuz(body);
  const hizb = parseHizb(body);
  if (!juz || hizb === null) return c.json({ error: "Geçersiz parça." }, 400);

  const id = c.req.param("id");
  const userId = c.get("user")!.id;
  const db = c.env.DB;
  const row = await loadTarget(db, id);
  if (!row) return c.json({ error: "Hatim bulunamadı." }, 404);
  const rot = rotationOf(row);
  if (!rot) return c.json({ error: "Okuma işareti dönüşlü hatimlerde kullanılabilir." }, 400);

  const count = packageOf(row.kind, row.parts ? JSON.parse(row.parts) : null).count;
  const last = lastRound(rot) ?? nextTourRound(rot, roundAt(rot, Date.now()) + 1, count) - 1;
  if (round > last || juz > count || (hizb > 0 && row.kind !== "kuran"))
    return c.json({ error: "Geçersiz okuma dönemi veya parça." }, 400);

  const seat = partToSeat(juz, shiftsAt(rot, round), count);
  // Atama varsa elle konan veya kaldırılan işareti sakla.
  const result = await db.prepare(
    `INSERT INTO hatim_reading_marks (hatim_id, user_id, round, juz, hizb, is_read)
     SELECT hatim_id, user_id, ?, ?, hizb, ?
     FROM juz_claims
     WHERE hatim_id = ? AND round = 1 AND juz = ? AND hizb = ? AND user_id = ? AND claimed_at < ?
     ON CONFLICT (hatim_id, user_id, round, juz, hizb) DO UPDATE SET is_read = excluded.is_read`,
  ).bind(round, juz, Number(body.read), id, seat, hizb, userId, roundSpan(rot, round).to).run();
  if (result.meta.changes) return c.json({ mark: { round, juz, hizb, read: body.read } });

  if (!body.read) {
    // Yeri bırakılmış parçanın kişisel işareti de kaldırılabilir.
    await db.prepare(
      "DELETE FROM hatim_reading_marks WHERE hatim_id = ? AND user_id = ? AND round = ? AND juz = ? AND hizb = ?",
    ).bind(id, userId, round, juz, hizb).run();
    return c.json({ mark: null });
  }
  return c.json({ error: "Yalnızca size ayrılan parçaları işaretleyebilirsiniz." }, 403);
});

/**
 * İstekteki (hatim, parça) çiftini veritabanındaki kayda çevirir. Dönüşlü hatimde yalnızca bu dönem ve
 * sıradaki dönem değiştirilebilir; parça o dönemin kaydırmasıyla koltuğa çevrilir (round = 1).
 */
function resolveTarget(
  row: TargetRow,
  roundIn: unknown,
  juz: number,
  claiming: boolean,
): { round: number; juz: number; at: number } | { error: string } {
  if (claiming && isEnded(row.endsAt)) return { error: "Bu hatmin bitiş tarihi geçti; yeni parça alınamaz." };
  const count = packageOf(row.kind, row.parts ? JSON.parse(row.parts) : null).count;
  if (juz > count) return { error: "Geçersiz parça." };
  const rot = rotationOf(row);
  if (!rot) {
    const round = parseRound({ round: roundIn }, row.rounds);
    return round ? { round, juz, at: Date.now() } : { error: "Geçersiz hatim." };
  }
  const current = roundAt(rot, Date.now());
  const round = Number(roundIn ?? current);
  const last = lastRound(rot);
  if (!Number.isInteger(round) || round < current || round > current + 1 || (last !== null && round > last))
    return { error: "Yalnızca bu dönem ve sıradaki dönem değiştirilebilir." };
  // Sıradaki dönem için alınan yer o dönemin başından geçerli sayılır; yoksa bu dönemde de görünürdü.
  const at = round > current ? roundSpan(rot, round).from : Date.now();
  return { round: 1, juz: partToSeat(juz, shiftsAt(rot, round), count), at };
}

app.post("/hatims/:id/claim", async (c) => {
  const body = await c.req.json<{ juz?: number; hizb?: number; round?: number }>().catch(() => ({}) as { juz?: number; hizb?: number; round?: number });
  let juz = parseJuz(body);
  const hizb = parseHizb(body);
  if (!juz || hizb === null) return c.json({ error: "Geçersiz parça." }, 400);
  const id = c.req.param("id");
  const userId = c.get("user")!.id;
  const row = await loadTarget(c.env.DB, id);
  if (!row) return c.json({ error: "Hatim bulunamadı." }, 404);
  const target = resolveTarget(row, body.round, juz, true);
  if ("error" in target) return c.json({ error: target.error }, 400);
  const { round } = target;
  juz = target.juz;
  if (hizb > 0 && row.kind !== "kuran") return c.json({ error: "Hizb yalnızca Kur’ân Hatmi’nde alınabilir." }, 400);

  // Almak okunmuş sayılır (ayrı "Okudum" adımı yok), bu yüzden completed_at da yazılır.
  const now = target.at;
  const insert = (cond: string, ...args: unknown[]) =>
    c.env.DB.prepare(
      `INSERT OR IGNORE INTO juz_claims (hatim_id, round, juz, hizb, user_id, claimed_at, completed_at)
       SELECT ?, ?, ?, ?, ?, ?, ? WHERE NOT EXISTS
         (SELECT 1 FROM juz_claims WHERE hatim_id = ? AND round = ? AND juz = ? ${cond})`,
    ).bind(id, round, juz, hizb, userId, now, now, id, round, juz, ...args);

  let taken: boolean;
  if (hizb > 0) {
    // Hizb: aynı hizb ya da cüzün tamamı alınmışsa atlanır.
    const res = await insert("AND hizb IN (0, ?)", hizb).run();
    taken = (res.meta.changes ?? 0) > 0;
  } else {
    // Tamamı: cüzde başkasının hizbi yoksa kişinin kendi hizbleri tam kayda dönüşür.
    const [, res] = await c.env.DB.batch([
      c.env.DB.prepare(
        `DELETE FROM juz_claims WHERE hatim_id = ? AND round = ? AND juz = ? AND user_id = ? AND hizb > 0
         AND NOT EXISTS (SELECT 1 FROM juz_claims WHERE hatim_id = ? AND round = ? AND juz = ? AND user_id != ?)`,
      ).bind(id, round, juz, userId, id, round, juz, userId),
      insert(""),
    ]);
    taken = (res.meta.changes ?? 0) > 0;
  }
  return c.json({ taken, hatim: await loadHatim(c.env.DB, id, userId) });
});

app.post("/hatims/:id/release", async (c) => {
  const body = await c.req.json<{ juz?: number; hizb?: number; round?: number }>().catch(() => ({}) as { juz?: number; hizb?: number; round?: number });
  const hizb = parseHizb(body);
  const juzIn = parseJuz(body);
  if (!juzIn || hizb === null) return c.json({ error: "Geçersiz parça." }, 400);
  const id = c.req.param("id");
  const row = await loadTarget(c.env.DB, id);
  if (!row) return c.json({ error: "Hatim bulunamadı." }, 404);
  const target = resolveTarget(row, body.round, juzIn, false);
  if ("error" in target) return c.json({ error: target.error }, 400);
  const { round, juz } = target;
  await c.env.DB.prepare(
    "DELETE FROM juz_claims WHERE hatim_id = ? AND round = ? AND juz = ? AND hizb = ? AND user_id = ?",
  )
    .bind(id, round, juz, hizb, c.get("user")!.id)
    .run();
  return c.json({ hatim: await loadHatim(c.env.DB, id, c.get("user")!.id) });
});

app.all("*", (c) => c.json({ error: "Bulunamadı." }, 404));

export default app;
