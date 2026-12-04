import type { Context, MiddlewareHandler } from "hono";
import { getCookie, setCookie, deleteCookie } from "hono/cookie";
import type { User } from "../shared/quran";

export type Env = { DB: D1Database };
export type AppEnv = { Bindings: Env; Variables: { user: User | null } };

const COOKIE = "hatim_sid";
const SESSION_DAYS = 30;
const ITERATIONS = 100_000; // Workers PBKDF2 üst sınırı

const enc = new TextEncoder();

function toHex(buf: ArrayBuffer | Uint8Array) {
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
function fromHex(hex: string) {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return out;
}

async function pbkdf2(password: string, salt: Uint8Array, iterations: number) {
  const key = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
  return crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations }, key, 256);
}

export async function hashPassword(password: string) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const hash = await pbkdf2(password, salt, ITERATIONS);
  return `pbkdf2$${ITERATIONS}$${toHex(salt)}$${toHex(hash)}`;
}

export async function verifyPassword(password: string, stored: string) {
  if (!stored) return false;
  const [, iter, saltHex, hashHex] = stored.split("$");
  const hash = new Uint8Array(await pbkdf2(password, fromHex(saltHex), Number(iter)));
  const expected = fromHex(hashHex);
  if (hash.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < hash.length; i++) diff |= hash[i] ^ expected[i];
  return diff === 0;
}

async function sha256(value: string) {
  return toHex(await crypto.subtle.digest("SHA-256", enc.encode(value)));
}

export async function createSession(c: Context<AppEnv>, userId: string) {
  const token = toHex(crypto.getRandomValues(new Uint8Array(32)));
  const expires = Date.now() + SESSION_DAYS * 86_400_000;
  await c.env.DB.prepare("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)")
    .bind(await sha256(token), userId, expires)
    .run();
  setCookie(c, COOKIE, token, {
    httpOnly: true,
    // Yerel ağdan http ile test ederken (telefon) çerez kaydedilebilsin. Yayında (Cloudflare tüneli
    // arkasında) istek kapsayıcıya http gelir; tarayıcıdaki asıl şema X-Forwarded-Proto'dadır.
    secure:
      new URL(c.req.url).protocol === "https:" || c.req.header("x-forwarded-proto") === "https",
    sameSite: "Lax",
    path: "/",
    maxAge: SESSION_DAYS * 86_400,
  });
}

export async function destroySession(c: Context<AppEnv>) {
  const token = getCookie(c, COOKIE);
  if (token) {
    await c.env.DB.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(await sha256(token)).run();
  }
  deleteCookie(c, COOKIE, { path: "/" });
}

export type UserRow = { id: string; name: string; email: string; phone: string | null; password_hash: string };

/** Telefonla açılan hesaplarda email sütunu 'tel:' yer tutucusudur, şifresizlerde password_hash boştur. */
export function toUser(row: UserRow): User {
  return {
    id: row.id,
    name: row.name,
    phone: row.phone,
    email: row.email.startsWith("tel:") ? null : row.email,
    hasPassword: row.password_hash !== "",
  };
}

export const loadUser: MiddlewareHandler<AppEnv> = async (c, next) => {
  const token = getCookie(c, COOKIE);
  let user: User | null = null;
  if (token) {
    const row = await c.env.DB.prepare(
      `SELECT u.id, u.name, u.email, u.phone, u.password_hash FROM sessions s JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ? AND s.expires_at > ?`,
    )
      .bind(await sha256(token), Date.now())
      .first<UserRow>();
    user = row ? toUser(row) : null;
  }
  c.set("user", user);
  await next();
};

/** Şifre konunca/değişince bu oturum dışındaki tüm oturumları kapatır. */
export async function destroyOtherSessions(c: Context<AppEnv>, userId: string) {
  const token = getCookie(c, COOKIE) ?? "";
  await c.env.DB.prepare("DELETE FROM sessions WHERE user_id = ? AND token_hash != ?")
    .bind(userId, await sha256(token))
    .run();
}

export const requireUser: MiddlewareHandler<AppEnv> = async (c, next) => {
  if (!c.get("user")) return c.json({ error: "Giriş yapmanız gerekiyor." }, 401);
  await next();
};
