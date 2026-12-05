import type { HatimDetail, HatimSummary, OrgMembership, ReadingMark, ReadingPart, User } from "../../shared/quran";
import type { HatimKind } from "../../shared/packages";

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

async function request<T>(path: string, init?: { method?: string; body?: unknown }): Promise<T> {
  const res = await fetch(`/api${path}`, {
    method: init?.method ?? (init?.body ? "POST" : "GET"),
    headers: init?.body ? { "content-type": "application/json" } : undefined,
    body: init?.body ? JSON.stringify(init.body) : undefined,
    credentials: "same-origin",
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(data.error ?? "Bir şeyler ters gitti.", res.status);
  return data as T;
}

export const api = {
  me: () => request<{ user: User | null }>("/auth/me"),
  phoneLogin: (phone: string, extra?: { name?: string; password?: string }) =>
    request<{ user?: User; need?: "name" | "password" }>("/auth/phone", { body: { phone, ...extra } }),
  login: (email: string, password: string) =>
    request<{ user: User }>("/auth/login", { body: { email, password } }),
  setPassword: (body: { password?: string; current?: string; remove?: boolean }) =>
    request<{ user: User }>("/auth/password", { body }),
  linkPhone: (phone: string) => request<{ user: User }>("/auth/phone/link", { body: { phone } }),
  logout: () => request<{ ok: true }>("/auth/logout", { method: "POST" }),

  hatims: () => request<{ hatims: HatimSummary[] }>("/hatims"),
  createHatim: (
    kind: HatimKind,
    title: string,
    description: string,
    parts?: string[],
    rounds = 1,
    rotation?: { cycleDays: number; shiftDays: number },
    endsOn?: string,
    share?: { org: string; group: string | null },
  ) =>
    request<{ id: string }>("/hatims", {
      body: { kind, title, description, parts, rounds, ...rotation, endsOn: endsOn || undefined, ...share },
    }),
  orgs: () => request<{ orgs: OrgMembership[] }>("/me/orgs"),
  addRound: (id: string) => request<{ hatim: HatimDetail }>(`/hatims/${id}/rounds`, { body: {} }),
  hatim: (id: string) => request<{ hatim: HatimDetail }>(`/hatims/${id}`),
  deleteHatim: (id: string) => request<{ ok: true }>(`/hatims/${id}`, { method: "DELETE" }),
  claim: (id: string, round: number, juz: number, hizb = 0) =>
    request<{ taken: boolean; hatim: HatimDetail }>(`/hatims/${id}/claim`, { body: { round, juz, hizb } }),
  release: (id: string, round: number, juz: number, hizb = 0) =>
    request<{ hatim: HatimDetail }>(`/hatims/${id}/release`, { body: { round, juz, hizb } }),
  markReading: (id: string, part: ReadingPart, read: boolean) =>
    request<{ mark: ReadingMark | null }>(`/hatims/${id}/reading`, { body: { ...part, read } }),
};
