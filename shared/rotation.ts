// Dönüşlü hatim (2026-12-04, sahip isteği): hatim her `cycleDays` günde bir yeniden okunur; her okuma
// dönemi bir "hatim" (round) olur. Kişiler bir kez yer (koltuk) seçer, her `shiftDays` günde bir sıradaki
// parçaya geçer (sonuncudan sonra başa döner). İki süre de serbestçe gün olarak girilir (sahip isteği:
// sabit seçenek yok).
//
// Koltuk `juz_claims` içinde round = 1 olarak, dönüş 0'daki parça numarasıyla saklanır. Dönem ve dönüş
// sayıları tarihten hesaplanır; gün sınırları Türkiye saatine (UTC+3, yaz saati yok) göredir.

/** Okuma süresi ve geçiş aralığı için gün sınırları. */
export const MIN_DAYS = 1;
export const MAX_DAYS = 365;

export function isDays(v: unknown): v is number {
  return typeof v === "number" && Number.isInteger(v) && v >= MIN_DAYS && v <= MAX_DAYS;
}

/** `endsAt`: isteğe bağlı bitiş günü (Türkiye saatiyle 00:00, dahil); son dönem bu günü içeren dönemdir. */
export type Rotation = { cycleDays: number; shiftDays: number; startsAt: number; endsAt?: number | null };

const DAY = 86_400_000;
const TZ = 3 * 3_600_000;

/** Türkiye saatine göre gün numarası (1970-01-01'den beri). */
export function dayIndex(ts: number) {
  return Math.floor((ts + TZ) / DAY);
}

/** Gün numarasının Türkiye saatiyle 00:00 anı (ms). */
export function dayStart(day: number) {
  return day * DAY - TZ;
}

/** Verilen anın düştüğü okuma dönemi (1’den başlar). */
export function roundAt(r: Rotation, ts: number) {
  return Math.floor(Math.max(0, dayIndex(ts) - dayIndex(r.startsAt)) / r.cycleDays) + 1;
}

/** Dönemin başlangıç ve bitiş anı (bitiş = sonraki dönemin başlangıcı). */
export function roundSpan(r: Rotation, round: number) {
  const start = dayIndex(r.startsAt) + (round - 1) * r.cycleDays;
  let end = start + r.cycleDays;
  if (r.endsAt) end = Math.min(end, dayIndex(r.endsAt) + 1);
  return { from: dayStart(start), to: dayStart(end) };
}

/** Bitiş tarihi varsa son dönem; yoksa null. */
export function lastRound(r: Rotation) {
  return r.endsAt ? roundAt(r, r.endsAt) : null;
}

/** Bitiş günü geçtiyse true (bitiş günü dahil okunur). */
export function isEnded(endsAt: number | null | undefined, now = Date.now()) {
  return !!endsAt && dayIndex(now) > dayIndex(endsAt);
}

/** "2026-12-31" (Türkiye takvim günü) → o günün gün numarası; geçersizse null. */
export function parseDateInput(text: string) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (!m) return null;
  const ms = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const d = new Date(ms);
  if (d.getUTCDate() !== Number(m[3])) return null;
  return ms / DAY;
}

/** Gün numarası → "2026-12-31" (tarih alanı için). */
export function dateInputValue(day: number) {
  return new Date(day * DAY).toISOString().slice(0, 10);
}

/** Bitiş tarihi en fazla bu kadar gün ileride olabilir. */
export const MAX_END_DAYS = 5 * 366;

/** Dönemin başladığı gün kaç kez sıradaki parçaya geçilmiş. */
export function shiftsAt(r: Rotation, round: number) {
  return Math.floor(((round - 1) * r.cycleDays) / r.shiftDays);
}

/** Koltuk numarasının o dönemdeki parçası. */
export function seatToPart(seat: number, shifts: number, count: number) {
  return ((seat - 1 + shifts) % count) + 1;
}

/** Parçanın o dönemdeki koltuğu. */
export function partToSeat(part: number, shifts: number, count: number) {
  return ((((part - 1 - shifts) % count) + count) % count) + 1;
}

/** Bu dönemden sonra parçaların değiştiği ilk dönem. */
export function nextShiftRound(r: Rotation, round: number) {
  const now = shiftsAt(r, round);
  let k = round + 1;
  while (shiftsAt(r, k) === now) k++;
  return k;
}

/** İlk parçaya yeniden geçilen dönem. */
export function nextTourRound(r: Rotation, first: number, count: number) {
  return Math.ceil(((shiftsAt(r, first) + count) * r.shiftDays) / r.cycleDays) + 1;
}

/** "Her gün", "Her hafta", "Her 10 günde bir". */
export function everyDays(days: number) {
  if (days === 1) return "Her gün";
  if (days === 7) return "Her hafta";
  return `Her ${days} günde bir`;
}

/** "1 gün", "7 gün". */
export function daysLabel(days: number) {
  return `${days} gün`;
}

/** Dönemin göreli adı: "Bu hafta", "Yarın", "Sonraki dönem" …; uzaktaysa null. */
export function relativeRoundName(cycleDays: number, delta: number) {
  const names =
    cycleDays === 1
      ? ["Dün", "Bugün", "Yarın"]
      : cycleDays === 7
        ? ["Geçen hafta", "Bu hafta", "Gelecek hafta"]
        : ["Önceki dönem", "Bu dönem", "Sonraki dönem"];
  return delta >= -1 && delta <= 1 ? names[delta + 1] : null;
}

/** "4–10 Aralık", "28 Kasım – 4 Aralık", tek günlük dönemde "4 Aralık". */
export function formatSpan(r: Rotation, round: number) {
  const { from, to } = roundSpan(r, round);
  return formatRange(from, to);
}

/** [from, to) aralığını gün olarak yazar; `to` sonraki günün başlangıcıdır. */
export function formatRange(from: number, to: number) {
  const last = to - DAY;
  const opt = { timeZone: "Europe/Istanbul" } as const;
  const day = (ts: number) => new Date(ts).toLocaleDateString("tr-TR", { ...opt, day: "numeric" });
  const dm = (ts: number) => new Date(ts).toLocaleDateString("tr-TR", { ...opt, day: "numeric", month: "long" });
  const dmy = (ts: number) => new Date(ts).toLocaleDateString("tr-TR", { ...opt, day: "numeric", month: "long", year: "numeric" });
  if (dayIndex(last) <= dayIndex(from)) return dm(from);
  const a = new Date(from + TZ);
  const b = new Date(last + TZ);
  if (a.getUTCFullYear() !== b.getUTCFullYear()) return `${dmy(from)} – ${dmy(last)}`;
  return a.getUTCMonth() === b.getUTCMonth() ? `${day(from)}–${dm(last)}` : `${dm(from)} – ${dm(last)}`;
}

/** Ekranda gösterilen geçmiş dönem sayısı (eskileri listelenmez). */
export const HISTORY_ROUNDS = 6;
