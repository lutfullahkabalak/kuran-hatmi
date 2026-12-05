import { type HatimDetail, type ReadingPart, readingKey } from "../../shared/quran";
import { type Rotation, partToSeat, shiftsAt } from "../../shared/rotation";

export function rotationOf(h: HatimDetail): Rotation | null {
  return h.cycleDays && h.shiftDays && h.startsAt
    ? { cycleDays: h.cycleDays, shiftDays: h.shiftDays, startsAt: h.startsAt, endsAt: h.endsAt }
    : null;
}

/** Dönemi başlayan atama okunmuş görünür; kişinin seçimi otomatik işaretin önüne geçer. */
export function readingStatus(hatim: Pick<HatimDetail, "currentRound" | "readingMarks">) {
  const overrides = new Map(hatim.readingMarks.map((mark) => [readingKey(mark), mark.read]));
  return (part: ReadingPart) => overrides.get(readingKey(part)) ?? (part.round <= (hatim.currentRound ?? 0));
}

/** Panodaki bu dönem ve sıradaki dönemden kişinin devam eden yerlerini çıkarır. */
export function readingSeats(hatim: HatimDetail, rot: Rotation, count: number, userId: string) {
  const seats = new Map<string, { seat: number; hizb: number; from: number }>();
  for (const c of hatim.claims) {
    if (c.userId !== userId || c.round < (hatim.currentRound ?? 1)) continue;
    const seat = partToSeat(c.juz, shiftsAt(rot, c.round), count);
    const key = `${seat}-${c.hizb}`;
    const prev = seats.get(key);
    if (!prev || c.round < prev.from) seats.set(key, { seat, hizb: c.hizb, from: c.round });
  }
  return [...seats.values()];
}
