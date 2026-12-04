import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";

// Gün numaraları (1970-01-01'den beri gün, Türkiye takvimi; bkz. shared/rotation.ts `dayIndex`) ile çalışan,
// uygulamanın tasarımına uygun takvim. Tarayıcının kendi tarih seçicisi yerine kullanılır (sahip isteği).
// Takvim, alanın altında (yer yoksa üstünde) açılır pencere olarak, içeriği itmeden görünür.

const DAY = 86_400_000;
const MONTHS = [
  "Ocak",
  "Şubat",
  "Mart",
  "Nisan",
  "Mayıs",
  "Haziran",
  "Temmuz",
  "Ağustos",
  "Eylül",
  "Ekim",
  "Kasım",
  "Aralık",
];
const WEEKDAYS = ["Pt", "Sa", "Ça", "Pe", "Cu", "Ct", "Pz"];
const ease = [0.23, 1, 0.32, 1] as const;

const ymd = (day: number) => {
  const d = new Date(day * DAY);
  return { y: d.getUTCFullYear(), m: d.getUTCMonth(), d: d.getUTCDate() };
};
const dayOf = (y: number, m: number, d: number) => Date.UTC(y, m, d) / DAY;

/** "31 Aralık 2026, Perşembe". */
export function longDate(day: number) {
  return new Date(day * DAY).toLocaleDateString("tr-TR", {
    timeZone: "UTC",
    day: "numeric",
    month: "long",
    year: "numeric",
    weekday: "long",
  });
}

export function DatePicker({
  value,
  onChange,
  min,
  max,
  today,
  placeholder = "Tarih seçin",
  shortcuts = [],
  id,
}: {
  value: number | null;
  onChange: (day: number | null) => void;
  min: number;
  max: number;
  today: number;
  placeholder?: string;
  /** Hızlı seçimler: bugünden kaç gün sonra. */
  shortcuts?: { label: string; days: number }[];
  id?: string;
}) {
  const [open, setOpen] = useState(false);
  const anchor = useRef<HTMLButtonElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{
    left: number;
    width: number;
    top?: number;
    bottom?: number;
  }>({ left: 0, width: 320 });

  // Açılır pencere body'ye taşınır (modalın overflow'u kesmesin); konumu alana göre hesaplanır.
  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      const r = anchor.current?.getBoundingClientRect();
      if (!r) return;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const width = Math.min(Math.max(r.width, 320), 360, vw - 16);
      const left = Math.min(Math.max(8, r.left), vw - width - 8);
      const h = pop.current?.offsetHeight ?? 420;
      const below = vh - r.bottom - 8;
      if (below >= h || below >= r.top - 8)
        setPos({ left, width, top: r.bottom + 8 });
      else setPos({ left, width, bottom: vh - r.top + 8 });
    };
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open]);

  // Dışarı tıklayınca ya da Esc ile kapanır; Esc altta açık modalı kapatmaz.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!pop.current?.contains(t) && !anchor.current?.contains(t))
        setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopImmediatePropagation();
      setOpen(false);
      anchor.current?.focus();
    };
    document.addEventListener("pointerdown", onDown, true);
    window.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("pointerdown", onDown, true);
      window.removeEventListener("keydown", onKey, true);
    };
  }, [open]);
  const start = ymd(value ?? today);
  const [view, setView] = useState({ y: start.y, m: start.m });

  const first = dayOf(view.y, view.m, 1);
  const daysInMonth = dayOf(view.y, view.m + 1, 1) - first;
  // 1970-01-01 perşembeydi; haftayı pazartesiden başlatırız.
  const lead = (first + 3) % 7;
  const cells = [
    ...Array.from({ length: lead }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => first + i),
  ];
  const canPrev = first > min;
  const canNext = first + daysInMonth <= max;
  const shift = (n: number) =>
    setView(({ y, m }) => ({
      y: y + Math.floor((m + n) / 12),
      m: (((m + n) % 12) + 12) % 12,
    }));

  function pick(day: number) {
    onChange(day);
    const p = ymd(day);
    setView({ y: p.y, m: p.m });
    setOpen(false);
    anchor.current?.focus();
  }

  return (
    <div>
      <button
        ref={anchor}
        id={id}
        type="button"
        aria-haspopup="dialog"
        onClick={() => {
          if (!open) setView({ y: start.y, m: start.m });
          setOpen((o) => !o);
        }}
        aria-expanded={open}
        className={`field press flex items-center gap-3 text-left ${open ? "shadow-[inset_0_0_0_2px_var(--color-pine),0_0_0_5px_rgb(150_30_72/0.12)]!" : ""}`}
      >
        <svg
          viewBox="0 0 20 20"
          className="size-[18px] shrink-0 text-pine"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.9"
          aria-hidden
        >
          <rect x="3" y="4.5" width="14" height="12.5" rx="3" />
          <path d="M3 8.5h14M7 2.5v4M13 2.5v4" strokeLinecap="round" />
        </svg>
        <span
          className={`min-w-0 flex-1 truncate font-semibold ${value === null ? "font-normal text-ink/35" : ""}`}
        >
          {value === null ? placeholder : longDate(value)}
        </span>
        <svg
          viewBox="0 0 20 20"
          className={`size-4 shrink-0 text-ink/40 transition-transform duration-200 ${open ? "rotate-180" : ""}`}
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          aria-hidden
        >
          <path d="M5 8l5 5 5-5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {createPortal(
        <AnimatePresence>
          {open && (
            <motion.div
              ref={pop}
              role="dialog"
              aria-label="Tarih seçin"
              initial={{
                opacity: 0,
                scale: 0.96,
                y: pos.bottom !== undefined ? 6 : -6,
              }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.12 } }}
              transition={{ duration: 0.2, ease }}
              style={{
                ...pos,
                transformOrigin:
                  pos.bottom !== undefined ? "bottom center" : "top center",
              }}
              className="fixed z-[60] rounded-[24px] bg-white p-3 shadow-[0_0_0_1px_rgb(22_19_29/0.08),0_24px_48px_-16px_rgb(22_19_29/0.35)] sm:p-4"
            >
              {shortcuts.length > 0 && (
                <div className="mb-3 flex flex-wrap gap-1.5">
                  {shortcuts.map((s) => {
                    const day = today + s.days;
                    const on = value === day;
                    return (
                      <button
                        key={s.label}
                        type="button"
                        disabled={day < min || day > max}
                        onClick={() => pick(day)}
                        className={`press h-8 rounded-full px-3 text-[13px] font-semibold transition-colors disabled:opacity-30 ${
                          on
                            ? "bg-pine text-white"
                            : "bg-paper text-ink/70 hover:text-ink"
                        }`}
                      >
                        {s.label}
                      </button>
                    );
                  })}
                </div>
              )}
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => shift(-1)}
                  disabled={!canPrev}
                  aria-label="Önceki ay"
                  className="press grid size-9 place-items-center rounded-full bg-paper disabled:opacity-30"
                >
                  <svg
                    viewBox="0 0 20 20"
                    className="size-4"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                  >
                    <path
                      d="M12 5l-5 5 5 5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </button>
                <span
                  className="font-display text-[18px] font-semibold tracking-[-0.02em]"
                  aria-live="polite"
                >
                  {MONTHS[view.m]} {view.y}
                </span>
                <button
                  type="button"
                  onClick={() => shift(1)}
                  disabled={!canNext}
                  aria-label="Sonraki ay"
                  className="press grid size-9 place-items-center rounded-full bg-paper disabled:opacity-30"
                >
                  <svg
                    viewBox="0 0 20 20"
                    className="size-4"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                  >
                    <path
                      d="M8 5l5 5-5 5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </button>
              </div>
              <div className="mt-3 grid grid-cols-7 gap-1 text-center">
                {WEEKDAYS.map((w) => (
                  <span
                    key={w}
                    className="pb-1 text-[11px] font-semibold tracking-wide text-ink/40 uppercase"
                  >
                    {w}
                  </span>
                ))}
                {cells.map((day, i) => {
                  if (day === null) return <span key={`e${i}`} />;
                  const disabled = day < min || day > max;
                  const selected = day === value;
                  const isToday = day === today;
                  return (
                    <button
                      key={day}
                      type="button"
                      disabled={disabled}
                      onClick={() => pick(day)}
                      aria-label={longDate(day)}
                      aria-pressed={selected}
                      className={`press relative grid aspect-square max-h-11 w-full place-items-center rounded-[12px] text-[14px] font-semibold tabular-nums transition-colors duration-150 disabled:cursor-not-allowed disabled:text-ink/20 ${
                        selected
                          ? "bg-pine text-white"
                          : isToday
                            ? "text-pine shadow-[inset_0_0_0_1.5px_var(--color-pine)]"
                            : "text-ink enabled:hover:bg-paper"
                      }`}
                    >
                      {ymd(day).d}
                    </button>
                  );
                })}
              </div>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body,
      )}
    </div>
  );
}
