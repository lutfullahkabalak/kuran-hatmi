import { useEffect, useRef } from "react";
import { AnimatePresence, motion } from "motion/react";
import { type Claim, formatRange, hizbPages } from "../../shared/quran";
import type { HatimPackage } from "../../shared/packages";
import { arabicNumber, relativeTime } from "../lib/format";
import { AyahRosette, HayratWord } from "./HayratWord";
import { Avatar, StarMark } from "./Brand";
import { CheckIcon, hizbSlots, juzState, soleClaim } from "./Mosaic";
import { Modal } from "./Modal";

export type JuzAction = "claim" | "release";
/** Eylem işleyicisi; hizb 0 = parçanın tamamı. */
export type OnJuzAction = (juz: number, action: JuzAction, el: Element | null, hizb?: number) => void;

const ease = [0.23, 1, 0.32, 1] as const;

export function JuzSheet({
  pkg,
  juz,
  claims,
  userId,
  onClose,
  onNavigate,
  onAction,
}: {
  pkg: HatimPackage;
  juz: number | null;
  claims: Claim[];
  userId: string;
  onClose: () => void;
  onNavigate: (juz: number) => void;
  onAction: OnJuzAction;
}) {
  return (
    <Modal open={juz !== null} onClose={onClose} labelledBy="juz-title">
      {juz !== null && (
        <Content
          pkg={pkg}
          juz={juz}
          claims={claims}
          userId={userId}
          onClose={onClose}
          onNavigate={onNavigate}
          onAction={onAction}
        />
      )}
    </Modal>
  );
}

function Content({
  pkg,
  juz,
  claims,
  userId,
  onClose,
  onNavigate,
  onAction,
}: {
  pkg: HatimPackage;
  juz: number;
  claims: Claim[];
  userId: string;
  onClose: () => void;
  onNavigate: (juz: number) => void;
  onAction: OnJuzAction;
}) {
  const state = juzState(claims, userId);
  // Tek bir kişinin tüm cüzü aldığı durum (tam kayıt); hizbli cüzde ayrı ayrı gösterilir.
  const whole = claims.find((c) => c.hizb === 0);
  const claim = whole ?? (pkg.kind === "kuran" ? undefined : soleClaim(claims));
  const isMine = claim?.userId === userId;
  const splittable = pkg.kind === "kuran" && !whole;
  const part = pkg.part(juz);
  const btnRef = useRef<HTMLButtonElement>(null);
  const prev = juz > 1 ? juz - 1 : null;
  const next = juz < pkg.count ? juz + 1 : null;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return;
      if (e.key === "ArrowLeft" && prev) onNavigate(prev);
      if (e.key === "ArrowRight" && next) onNavigate(next);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [prev, next, onNavigate]);

  const stage = state === "free" ? "bg-pine text-white" : "bg-moss text-ink";
  const navCls =
    state === "free" ? "text-white/70 hover:bg-white/15 hover:text-white" : "text-ink/60 hover:bg-ink/10 hover:text-ink";

  return (
    <div className="relative overflow-hidden">
      {/* Başlık sahnesi: duruma göre renk değiştirir */}
      <div
        className={`relative overflow-hidden px-5 pt-4 pb-7 transition-colors duration-500 sm:px-7 sm:pt-6 ${stage}`}
      >
        <StarMark className="pointer-events-none absolute -bottom-24 -left-16 size-64 opacity-[0.1]" />
        <span className="pointer-events-none absolute top-16 left-8 size-5 rounded-full bg-current opacity-15" />

        <div className="relative flex items-center justify-between">
          <NavButton label={`Önceki ${pkg.unit.one}`} disabled={!prev} onClick={() => prev && onNavigate(prev)} dir="left" cls={navCls} />
          <span className="text-[12px] font-semibold tracking-[0.14em] uppercase opacity-70">{pkg.kind === "kuran" ? "Cüz " : ""}{juz} / {pkg.count}</span>
          <div className="flex gap-1">
            <NavButton label={`Sonraki ${pkg.unit.one}`} disabled={!next} onClick={() => next && onNavigate(next)} dir="right" cls={navCls} />
            <button
              onClick={onClose}
              aria-label="Kapat"
              className={`press grid size-10 place-items-center rounded-full transition-colors ${navCls}`}
            >
              <svg viewBox="0 0 20 20" className="size-5" fill="none" stroke="currentColor" strokeWidth="2.2">
                <path d="M5 5l10 10M15 5L5 15" strokeLinecap="round" />
              </svg>
            </button>
          </div>
        </div>

        <AnimatePresence mode="popLayout" initial={false}>
          <motion.div
            key={juz}
            className="relative mt-3 flex items-end justify-between gap-4"
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -24, transition: { duration: 0.15 } }}
            transition={{ duration: 0.4, ease }}
          >
            {part.named ? (
              <div className="flex min-w-0 flex-1 flex-wrap items-end justify-between gap-x-4 gap-y-1 py-4">
                <h2
                  id="juz-title"
                  className="min-w-0 font-display text-[44px] leading-[0.95] font-semibold tracking-[-0.03em] text-balance sm:text-[56px]"
                >
                  {part.title}
                </h2>
                {part.ottoman && (
                  <p lang="ota" dir="rtl" className="ml-auto pb-1 font-ottoman text-[30px] leading-[1.4] opacity-80 [font-synthesis:none] sm:text-[36px]">
                    {part.ottoman}
                  </p>
                )}
              </div>
            ) : (
              <div>
                <h2
                  id="juz-title"
                  className={`font-display leading-[0.8] font-semibold tracking-[-0.03em] tabular-nums ${
                    pkg.kind === "hizb" ? "text-[72px] sm:text-[96px]" : "text-[120px] sm:text-[150px]"
                  }`}
                >
                  {pkg.kind === "hizb" ? part.num : juz}
                </h2>
                {pkg.kind === "hizb" && <p className="mt-2 text-[15px] font-semibold opacity-70">Sayfa</p>}
              </div>
            )}
            <div className={`min-w-0 pb-1 text-right ${part.named || pkg.kind === "hizb" ? "hidden" : ""}`}>
              {pkg.kind === "kuran" && (
                <div
                  className="mb-3 flex items-center justify-start gap-2"
                  dir="rtl"
                  role="img"
                  aria-label={`الجزء ${arabicNumber(juz)}`}
                >
                  <span className="opacity-80">
                    <HayratWord word="eljuz" height="40px" decorative />
                  </span>
                  <AyahRosette n={juz} className="size-[38px] opacity-80" />
                </div>
              )}
              {pkg.kind !== "hizb" && (
                <p className="font-display text-[22px] leading-tight font-bold tracking-[-0.03em] text-balance">
                  {part.title}
                </p>
              )}
              {part.detail && <p className="mt-1.5 text-[13px] font-medium opacity-70 tabular-nums">{part.detail}</p>}
            </div>
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Durum ve eylemler */}
      <div className="relative px-5 pt-5 pb-7 sm:px-7 sm:pb-8">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.div
            key={`${juz}-${state}`}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6, transition: { duration: 0.12 } }}
            transition={{ duration: 0.35, ease }}
          >
            {splittable ? (
              <HizbPicker juz={juz} claims={claims} userId={userId} onAction={onAction} />
            ) : (
              <>
                <StatusRow claim={claim} isMine={isMine} unit={pkg.unit.one} />

                <div className="mt-4">
                  {state === "free" && (
                    <button
                      ref={btnRef}
                      onClick={() => onAction(juz, "claim", btnRef.current)}
                      className="btn btn-primary h-14 w-full rounded-2xl text-base"
                    >
                      Bu {pkg.unit.acc} ben okuyacağım
                    </button>
                  )}
                  {isMine && (
                    <button
                      onClick={() => onAction(juz, "release", null)}
                      className="btn btn-soft h-12 w-full rounded-2xl text-sm hover:text-clay"
                    >
                      Bu {pkg.unit.acc} bırak
                    </button>
                  )}
                </div>
              </>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}

/** Kur’ân Hatmi: üstte cüzün tamamını alma butonu, altında 2×2 hizb. */
function HizbPicker({
  juz,
  claims,
  userId,
  onAction,
}: {
  juz: number;
  claims: Claim[];
  userId: string;
  onAction: OnJuzAction;
}) {
  const wholeRef = useRef<HTMLButtonElement>(null);
  const slots = hizbSlots(claims);
  const othersIn = claims.some((c) => c.userId !== userId);
  const mineCount = claims.filter((c) => c.userId === userId).length;
  const free = slots.filter((h) => !h).length;

  return (
    <div>
      {!othersIn && free > 0 && (
        <button
          ref={wholeRef}
          onClick={() => onAction(juz, "claim", wholeRef.current, 0)}
          className="btn btn-primary h-14 w-full rounded-2xl text-base"
        >
          {mineCount > 0 ? "Kalan hizbleri de al, cüz tamamen sizde olsun" : "Cüzün tamamını ben okuyacağım"}
        </button>
      )}
      <p className="mt-4 mb-2.5 text-[13px] font-semibold text-ink/55">
        {othersIn || free === 0 ? "Hizbler" : "Ya da bir hizb seçin"}
      </p>
      <div className="grid grid-cols-2 gap-2.5">
        {slots.map((h, i) => (
          <HizbCard key={i} juz={juz} hizb={i + 1} claim={h} userId={userId} onAction={onAction} />
        ))}
      </div>
    </div>
  );
}

function HizbCard({
  juz,
  hizb,
  claim,
  userId,
  onAction,
}: {
  juz: number;
  hizb: number;
  claim: Claim | undefined;
  userId: string;
  onAction: OnJuzAction;
}) {
  const ref = useRef<HTMLButtonElement>(null);
  const mine = claim?.userId === userId;
  const pages = formatRange(hizbPages(juz, hizb));
  const head = (
    <div>
      <div className="font-display text-[22px] leading-none font-semibold tracking-[-0.03em]">
        {hizb}.<span className="ml-[0.3em] text-[0.6em]">Hizb</span>
      </div>
      <div className="mt-1 text-[12px] font-medium opacity-60 tabular-nums">Sayfa {pages}</div>
    </div>
  );

  if (!claim) {
    return (
      <button
        ref={ref}
        onClick={() => onAction(juz, "claim", ref.current, hizb)}
        aria-label={`${hizb}. hizbi al (sayfa ${pages})`}
        className="press flex min-h-[104px] flex-col justify-between rounded-2xl bg-white p-3.5 text-left shadow-[inset_0_0_0_1.5px_rgb(22_19_29/0.1)] transition-shadow [@media(hover:hover)]:hover:shadow-[inset_0_0_0_2px_var(--color-pine)]"
      >
        {head}
        <span className="mt-3 flex items-center gap-1 text-[13px] font-semibold text-pine">
          <svg viewBox="0 0 20 20" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="2.6">
            <path d="M10 4v12M4 10h12" strokeLinecap="round" />
          </svg>
          Al
        </span>
      </button>
    );
  }
  return (
    <div
      className={`flex min-h-[104px] flex-col justify-between rounded-2xl p-3.5 ${
        "bg-moss"
      }`}
    >
      {head}
      <div className="mt-3 flex items-center gap-1.5">
        <Avatar id={claim.userId} name={claim.userName} size={18} ring={false} />
        <span className="min-w-0 flex-1 truncate text-[13px] font-semibold">{mine ? "Siz" : claim.userName}</span>
        {mine && claim.hizb > 0 ? (
          <button
            onClick={() => onAction(juz, "release", null, hizb)}
            className="press -my-1 rounded-full px-2 py-1 text-[12px] font-semibold text-ink/55 hover:bg-ink/10 hover:text-clay"
          >
            Bırak
          </button>
        ) : (
          <span className="grid size-5 shrink-0 place-items-center rounded-full bg-moss-deep text-white">
            <CheckIcon className="size-3" />
          </span>
        )}
      </div>
    </div>
  );
}

function StatusRow({ claim, isMine, unit }: { claim: Claim | undefined; isMine: boolean; unit: string }) {
  if (!claim) {
    return (
      <div className="flex items-center gap-3 rounded-2xl bg-paper p-3.5">
        <span className="grid size-10 place-items-center rounded-full border-2 border-dashed border-pine/40 text-pine">
          <svg viewBox="0 0 20 20" className="size-4" fill="none" stroke="currentColor" strokeWidth="2.2">
            <path d="M10 4v12M4 10h12" strokeLinecap="round" />
          </svg>
        </span>
        <div className="text-sm">
          <div className="font-bold">Bu {unit} okuyucusunu bekliyor</div>
          <div className="text-ink/50">Alan kişi okumuş sayılır.</div>
        </div>
      </div>
    );
  }
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-paper p-3.5">
      <Avatar id={claim.userId} name={claim.userName} size={40} ring={false} />
      <div className="min-w-0 flex-1 text-sm">
        <div className="truncate font-bold">
          {isMine ? "Siz" : claim.userName}{" "}
          <span className="font-medium text-ink/60">{isMine ? "aldınız" : "aldı"}</span>
        </div>
        <div className="text-ink/50">{relativeTime(claim.claimedAt)} · Allah kabul etsin</div>
      </div>
      <span className="grid size-8 place-items-center rounded-full bg-moss-deep text-white">
        <CheckIcon />
      </span>
    </div>
  );
}

function NavButton({
  label,
  disabled,
  onClick,
  dir,
  cls,
}: {
  label: string;
  disabled: boolean;
  onClick: () => void;
  dir: "left" | "right";
  cls: string;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className={`press grid size-10 place-items-center rounded-full transition-colors disabled:opacity-25 ${cls}`}
    >
      <svg viewBox="0 0 20 20" className="size-5" fill="none" stroke="currentColor" strokeWidth="2">
        <path
          d={dir === "left" ? "M12 5l-5 5 5 5" : "M8 5l5 5-5 5"}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </button>
  );
}
