import { type KeyboardEvent, useEffect, useRef, useState } from "react";
import type { HatimPackage } from "../../shared/packages";
import { type HatimDetail, type ReadingPart, readingKey } from "../../shared/quran";
import {
  type Rotation,
  daysLabel,
  everyDays,
  formatRange,
  formatSpan,
  lastRound,
  nextShiftRound,
  nextTourRound,
  partToSeat,
  roundSpan,
  seatToPart,
  shiftsAt,
} from "../../shared/rotation";
import { readingSeats } from "../lib/schedule";
import { Modal } from "./Modal";
import { CheckIcon } from "./Mosaic";

import { formatDate } from "../lib/format";
import { StarMark } from "./Brand";

const monthName = new Intl.DateTimeFormat("tr-TR", { timeZone: "Europe/Istanbul", month: "long", year: "numeric" });

type ScheduleRow = {
  round: number;
  last: number;
  parts: ReadingPart[];
};
type ScheduleMonth = { name: string; rows: ScheduleRow[] };

const byPart = (a: ReadingPart, b: ReadingPart) => a.juz - b.juz || a.hizb - b.hizb;

function calendarMonths(hatim: HatimDetail, rot: Rotation, count: number, userId: string) {
  const current = hatim.currentRound ?? 1;
  const seats = readingSeats(hatim, rot, count, userId);
  const start = Math.min(...seats.map((p) => p.from));
  const end = lastRound(rot) ?? (seats.length ? nextTourRound(rot, start, count) - 1 : current);
  const history = new Map<number, Map<string, ReadingPart>>();

  function add(part: ReadingPart) {
    const parts = history.get(part.round) ?? new Map<string, ReadingPart>();
    parts.set(readingKey(part), part);
    history.set(part.round, parts);
  }
  for (const part of hatim.claims) {
    if (part.userId === userId && part.round < current) add(part);
  }
  for (const mark of hatim.readingMarks) {
    if (!mark.read) continue;
    const seat = partToSeat(mark.juz, shiftsAt(rot, mark.round), count);
    const scheduled = mark.round >= start && mark.round <= end &&
      seats.some((p) => p.seat === seat && p.hizb === mark.hizb && p.from <= mark.round);
    if (!scheduled) add(mark);
  }

  const rows: ScheduleRow[] = [...history].map(([round, parts]) => ({
    round, last: round, parts: [...parts.values()].sort(byPart),
  }));
  for (let round = start; round <= end;) {
    const shifts = shiftsAt(rot, round);
    let next = Math.min(nextShiftRound(rot, round), end + 1);
    const parts: ReadingPart[] = [];
    for (const { seat, hizb, from } of seats) {
      if (from <= round) parts.push({ round, juz: seatToPart(seat, shifts, count), hizb });
      else next = Math.min(next, from);
    }
    rows.push({ round, last: next - 1, parts: parts.sort(byPart) });
    round = next;
  }

  const months: ScheduleMonth[] = [];
  for (const row of rows.sort((a, b) => a.round - b.round)) {
    const name = monthName.format(roundSpan(rot, row.round).from);
    const previous = months.at(-1);
    if (previous?.name === name) previous.rows.push(row);
    else months.push({ name, rows: [row] });
  }
  return { months, totalPeriods: seats.length ? end - start + 1 : 0, end };
}

export type ReadingState = {
  isRead: (part: ReadingPart) => boolean;
  busy: boolean;
  onChange: (part: ReadingPart, read: boolean) => void;
};

export function ReadingToggle({
  part,
  label,
  reading,
}: {
  part: ReadingPart;
  label: string;
  reading: ReadingState;
}) {
  const read = reading.isRead(part);
  return (
    <button
      type="button"
      aria-label={`${label} · Okudum`}
      aria-pressed={read}
      disabled={reading.busy}
      onClick={() => reading.onChange(part, !read)}
      className={`press inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-3 text-[13px] font-semibold disabled:opacity-60 sm:px-4 ${read ? "bg-moss text-ink" : "bg-white text-ink/70 ring-1 ring-inset ring-ink/15 hover:text-ink"}`}
    >
      {read && <CheckIcon className="size-4" />}
      Okudum
    </button>
  );
}

export function ReadingCalendar({
  open,
  onClose,
  hatim,
  rot,
  pkg,
  userId,
  reading,
}: {
  open: boolean;
  onClose: () => void;
  hatim: HatimDetail;
  rot: Rotation;
  pkg: HatimPackage;
  userId: string;
  reading: ReadingState;
}) {
  return (
    <Modal open={open} onClose={onClose} labelledBy="reading-calendar-title" className="bg-paper! sm:max-w-3xl">
      {open && <CalendarContent hatim={hatim} rot={rot} pkg={pkg} userId={userId} onClose={onClose} reading={reading} />}
    </Modal>
  );
}

function CalendarContent({
  hatim,
  rot,
  pkg,
  userId,
  onClose,
  reading,
}: {
  hatim: HatimDetail;
  rot: Rotation;
  pkg: HatimPackage;
  userId: string;
  onClose: () => void;
  reading: ReadingState;
}) {
  const current = hatim.currentRound ?? 1;
  const close = useRef<HTMLButtonElement>(null);
  const { months, totalPeriods, end } = calendarMonths(hatim, rot, pkg.count, userId);

  useEffect(() => {
    const previous = document.activeElement;
    close.current?.focus({ preventScroll: true });
    return () => {
      if (previous instanceof HTMLElement) previous.focus({ preventScroll: true });
    };
  }, []);

  function keepFocusInCalendar(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== "Tab") return;
    const controls = event.currentTarget.querySelectorAll<HTMLElement>("button:enabled");
    const first = controls[0];
    const last = controls[controls.length - 1];
    if ((event.shiftKey && event.target === first) || (!event.shiftKey && event.target === last)) {
      event.preventDefault();
      (event.shiftKey ? last : first)?.focus();
    }
  }

  return (
    <div className="p-3 pb-6 sm:p-5" onKeyDown={keepFocusInCalendar}>
      <header className="card relative overflow-hidden bg-pine px-5 pt-7 pb-6 text-white sm:px-8">
        <StarMark className="pointer-events-none absolute -top-10 -right-8 size-44 text-white/[0.06]" />
        <button
          ref={close}
          type="button"
          onClick={onClose}
          aria-label="Kapat"
          className="press absolute top-3 right-3 grid size-11 place-items-center rounded-full bg-white/15 hover:bg-white/25"
        >
          <svg viewBox="0 0 20 20" className="size-5" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden>
            <path d="M5 5l10 10M15 5L5 15" strokeLinecap="round" />
          </svg>
        </button>
        <p className="pr-12 text-[12px] font-semibold tracking-[0.14em] break-words text-white/70 uppercase">{hatim.title}</p>
        <h2 id="reading-calendar-title" className="mt-2 pr-5 font-display text-[34px] leading-none font-semibold tracking-[-0.03em] sm:text-[42px]">
          Okuma takvimim
        </h2>
        <p className="mt-3 text-[14px] text-white/75">
          Her dönem {daysLabel(rot.cycleDays)}, {everyDays(rot.shiftDays).toLocaleLowerCase("tr")} sıradakine geçilir.
          {totalPeriods > 0 && ` Toplam ${totalPeriods} dönem.`}
        </p>
      </header>
      {months.length ? (
        <>
          <p className="mt-3 px-2 text-[13px] text-ink/60">
            Dönem başlayınca parçalarınız otomatik işaretlenir. İşaretleri yalnızca siz görürsünüz.
          </p>
          {months.map((month) => (
            <section key={month.name} className="card mt-3 p-3 sm:p-6">
              <h3 className="px-2 pb-3 font-display text-[18px] font-semibold tracking-[-0.03em] first-letter:uppercase">
                {month.name}
              </h3>
              <ol className="flex flex-col gap-2">
                {month.rows.map((row) => (
                  <CalendarRow
                    key={`${row.round}-${readingKey(row.parts[0])}`}
                    row={row}
                    current={row.round === current}
                    rot={rot}
                    pkg={pkg}
                    reading={reading}
                  />
                ))}
              </ol>
            </section>
          ))}
          {totalPeriods > 0 && (
            <p className="mt-4 px-2 text-[13px] text-ink/60">
              {hatim.endsAt
                ? `Hatim ${formatDate(hatim.endsAt)} günü sona erer.`
                : `${formatDate(roundSpan(rot, end).to)} itibarıyla takvim başa döner.`}
            </p>
          )}
        </>
      ) : (
        <div className="card mt-3 p-8 text-center">
          <p className="text-ink/60">
            Henüz bir {pkg.unit.one} almadınız. Panodan bir {pkg.unit.one} alınca takviminiz burada çıkar.
          </p>
          <button type="button" onClick={onClose} className="btn btn-ink mt-6">Hatme dön</button>
        </div>
      )}
    </div>
  );
}

function CalendarRow({
  row,
  current,
  rot,
  pkg,
  reading,
}: {
  row: ScheduleRow;
  current: boolean;
  rot: Rotation;
  pkg: HatimPackage;
  reading: ReadingState;
}) {
  const [expanded, setExpanded] = useState(false);
  const partName = (p: ReadingPart) => `${pkg.part(p.juz).title}${p.hizb ? ` · ${p.hizb}. Hizb` : ""}`;
  const periods = row.last - row.round + 1;
  const span = formatRange(roundSpan(rot, row.round).from, roundSpan(rot, row.last).to);
  const single = periods === 1 && row.parts.length === 1;

  return (
    <li className={`rounded-[20px] p-2 ${current ? "bg-moss" : "bg-paper"}`}>
      <div className="flex items-center gap-2 sm:gap-3">
        <span className={`grid size-11 shrink-0 place-items-center rounded-[14px] font-display text-xl font-semibold ${current ? "bg-ink text-white" : "bg-white"}`}>
          {row.parts[0].juz}
        </span>
        <div className="min-w-0 flex-1">
          <span className="block text-[14px] font-bold break-words">{row.parts.map(partName).join(", ")}</span>
          <span className="block text-[12.5px] font-medium text-ink/65 tabular-nums">
            {span}
            {periods > 1 && ` · ${periods} dönem boyunca`}
          </span>
        </div>
        {current && <span className="hidden shrink-0 rounded-full bg-ink px-2.5 py-1 text-[11px] font-bold text-moss sm:inline">Şimdi</span>}
        {single ? (
          <ReadingToggle part={row.parts[0]} label={`${partName(row.parts[0])}, ${span}`} reading={reading} />
        ) : (
          <button
            type="button"
            aria-label={`${span} · Okudum işaretleri`}
            aria-expanded={expanded}
            onClick={() => setExpanded(!expanded)}
            className="btn btn-soft px-3 text-[13px]"
          >
            {current && row.parts.every(reading.isRead) && <CheckIcon className="size-4" />}
            Okudum
            <svg viewBox="0 0 20 20" className={`size-3.5 ${expanded ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden>
              <path d="m5 8 5 5 5-5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        )}
      </div>
      {expanded && (
        <ul className="mt-2 divide-y divide-ink/10 rounded-[14px] bg-white/80 px-2 sm:px-3">
          {Array.from({ length: periods }, (_, i) => row.round + i).flatMap((round) =>
            row.parts.map((part) => {
              const target = { ...part, round };
              const date = formatSpan(rot, round);
              const name = partName(part);
              return (
                <li key={readingKey(target)} className="flex items-center justify-between gap-2 py-1.5">
                  <span className="min-w-0 break-words text-sm">
                    <span className="block font-semibold">{name}</span>
                    <span className="block text-xs text-ink/65">{date}</span>
                  </span>
                  <ReadingToggle part={target} label={`${name}, ${date}`} reading={reading} />
                </li>
              );
            }),
          )}
        </ul>
      )}
    </li>
  );
}
