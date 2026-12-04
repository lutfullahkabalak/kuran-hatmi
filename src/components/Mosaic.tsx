import { AnimatePresence, motion } from "motion/react";
import { type Claim, HIZB_COUNT } from "../../shared/quran";
import type { HatimPackage } from "../../shared/packages";
import { firstName } from "../lib/format";
import { Avatar } from "./Brand";

/** Ayrı “okundu” adımı yok: bir parçayı almak okunmuş sayılır. */
export type JuzState = "free" | "other" | "mine";

/**
 * Bir parçanın durumu, o parçadaki kayıtlardan (tam kayıt ya da hizbler).
 * Hizbleri kısmen alınmış cüz hâlâ alınabilir olduğu için “boş” sayılır; karoda hizb şeridi görünür.
 */
export function juzState(list: Claim[] | undefined, userId: string): JuzState {
  if (!list?.length || !isFull(list)) return "free";
  return list.some((c) => c.userId === userId) ? "mine" : "other";
}

export function isFull(list: Claim[]) {
  return list.some((c) => c.hizb === 0) || list.length >= HIZB_COUNT;
}

/** Cüzün 4 hizbi: tam kayıt hepsini doldurur. */
export function hizbSlots(list: Claim[] | undefined): (Claim | undefined)[] {
  const whole = list?.find((c) => c.hizb === 0);
  return Array.from({ length: HIZB_COUNT }, (_, i) => whole ?? list?.find((c) => c.hizb === i + 1));
}

/** Parçayı tek kişi mi almış (tam kayıt ya da 4 hizbin hepsi aynı kişide)? O kişinin kaydı. */
export function soleClaim(list: Claim[] | undefined): Claim | undefined {
  if (!list?.length || !isFull(list)) return undefined;
  return list.every((c) => c.userId === list[0].userId) ? list[0] : undefined;
}

/** Durum → renk. Alınan her parça aynı yeşil (sizde de başkasında da); boş beyaz. */
export const STATE_BG: Record<JuzState, string> = {
  free: "bg-white",
  other: "bg-moss",
  mine: "bg-moss",
};

export const STATE_LABEL: Record<JuzState, string> = {
  free: "Boş",
  other: "Alındı",
  mine: "Sizde",
};

const ease = [0.23, 1, 0.32, 1] as const;

/** Ana sayfa kartları için paket uzunluğunda küçük mozaik: alınanlar, boşlar sırayla. */
export function MiniMosaic({ count, claimed }: { count: number; claimed: number }) {
  // Çok bölümlü özel hatimlerde hücreler yerine tek ilerleme çubuğu.
  if (count > 60) {
    return (
      <div className="h-3 overflow-hidden rounded-full bg-ink/[0.07]">
        <motion.div
          className="h-full rounded-full bg-moss-deep"
          initial={{ width: 0 }}
          animate={{ width: `${(claimed / count) * 100}%` }}
          transition={{ duration: 0.6, delay: 0.15, ease }}
        />
      </div>
    );
  }
  return (
    <div className={`grid gap-[3px] ${count <= 10 ? "grid-cols-10" : "grid-cols-15"}`}>
      {Array.from({ length: count }, (_, i) => (
        <motion.span
          key={i}
          className={`aspect-square rounded-[4px] ${
            i < claimed ? "bg-moss-deep" : "bg-ink/[0.07]"
          }`}
          initial={{ opacity: 0, scale: 0.4 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.35, delay: 0.15 + i * 0.012, ease }}
        />
      ))}
    </div>
  );
}

/** Hatim parçalarının (cüz / bölüm / parça) karo panosu. */
export function Board({
  pkg,
  items,
  claims,
  userId,
  onOpen,
}: {
  pkg: HatimPackage;
  items: { juz: number; s: JuzState }[];
  claims: Map<number, Claim[]>;
  userId: string;
  onOpen: (juz: number) => void;
}) {
  return (
    <motion.div layout className="grid grid-cols-3 gap-2 sm:grid-cols-5 sm:gap-2.5">
      <AnimatePresence initial={false} mode="popLayout">
        {items.map(({ juz, s }, i) => {
          const list = claims.get(juz);
          const c = soleClaim(list);
          const split = !c && !!list?.length;
          const part = pkg.part(juz);
          return (
            <motion.button
              layout
              key={juz}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.8, transition: { duration: 0.15 } }}
              transition={{ duration: 0.45, ease, delay: Math.min(i, 30) * 0.012 }}
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => onOpen(juz)}
              aria-label={`${part.title} — ${
                c
                  ? c.userId === userId
                    ? "sizde"
                    : `${c.userName} aldı`
                  : split
                    ? `${list!.length}/${HIZB_COUNT} hizb alındı`
                    : "boş"
              }`}
              className={`group relative flex aspect-square flex-col justify-between overflow-hidden rounded-[18px] p-3 text-left transition-[background-color,box-shadow] duration-300 sm:aspect-[1/1.05] sm:p-3.5 ${STATE_BG[s]} ${
                s === "free"
                  ? "shadow-[inset_0_0_0_1.5px_rgb(22_19_29/0.08)] [@media(hover:hover)]:hover:shadow-[inset_0_0_0_2px_var(--color-pine)]"
                  : ""
              }`}
            >
              <div className="min-w-0">
                <span
                  className={`font-display font-semibold tracking-[-0.03em] ${
                    part.named
                      ? "line-clamp-3 min-w-0 pr-1 text-[17px] leading-[1.1] text-balance sm:text-[20px]"
                      : pkg.kind === "hizb"
                        ? "block text-[22px] leading-[0.95] whitespace-nowrap tabular-nums sm:text-[30px]"
                        : "text-[32px] leading-[0.9] tabular-nums sm:text-[40px]"
                  } ${
                    s === "free"
                      ? `${part.named ? "text-ink/45" : "text-ink/25"} transition-colors group-hover:text-pine`
                      : s === "other"
                        ? "text-ink/55"
                        : "text-ink"
                  }`}
                >
                  {part.named ? (
                    part.title
                  ) : (
                    <>
                      {part.num}
                      <span
                        className={`font-semibold tracking-normal ${pkg.kind === "hizb" ? "mt-1 block text-[12px] sm:text-[13px]" : "ml-[0.3em] text-[0.45em]"}`}
                      >
                        {part.numUnit}
                      </span>
                    </>
                  )}
                </span>
              </div>
              <div className="min-w-0">
                {split ? (
                  <HizbBar list={list!} showAdd={s === "free"} />
                ) : c ? (
                  <div className="flex items-center gap-1.5">
                    <Avatar id={c.userId} name={c.userName} size={18} ring={false} />
                    <span className="min-w-0 flex-1 truncate text-[12px] font-semibold sm:text-[13px]">
                      {c.userId === userId ? "Siz" : firstName(c.userName)}
                    </span>
                    <span className="grid size-5 shrink-0 place-items-center rounded-full bg-moss-deep text-white">
                      <CheckIcon className="size-3" />
                    </span>
                  </div>
                ) : (
                  <div className="flex items-center gap-1 text-[12px] font-semibold text-pine sm:text-[13px]">
                    <svg viewBox="0 0 20 20" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="2.6">
                      <path d="M10 4v12M4 10h12" strokeLinecap="round" />
                    </svg>
                    Al
                  </div>
                )}
              </div>
            </motion.button>
          );
        })}
      </AnimatePresence>
    </motion.div>
  );
}

/** Karonun altında cüzün 4 hizbi: alınan koyu yeşil, boş soluk. */
function HizbBar({ list, showAdd }: { list: Claim[]; showAdd: boolean }) {
  return (
    <div className="flex items-center gap-1.5">
      <div className="flex flex-1 gap-[3px]">
        {hizbSlots(list).map((h, i) => (
          <span
            key={i}
            className={`h-2 flex-1 rounded-full ${
              !h ? "bg-ink/10" : "bg-moss-deep"
            }`}
          />
        ))}
      </div>
      {showAdd ? (
        <svg viewBox="0 0 20 20" className="size-3.5 shrink-0 text-pine" fill="none" stroke="currentColor" strokeWidth="2.6" aria-hidden>
          <path d="M10 4v12M4 10h12" strokeLinecap="round" />
        </svg>
      ) : (
        <span className="grid size-5 shrink-0 place-items-center rounded-full bg-moss-deep text-white">
          <CheckIcon className="size-3" />
        </span>
      )}
    </div>
  );
}

/** 30 parçalı ilerleme şeridi. */
export function Strip({ states, className = "" }: { states: JuzState[]; className?: string }) {
  if (states.length > 60) {
    const taken = states.filter((s) => s !== "free").length;
    return (
      <div className={`flex overflow-hidden rounded-full bg-white/12 ${className}`}>
        <motion.span
          className="h-full bg-moss"
          initial={{ width: 0 }}
          animate={{ width: `${(taken / states.length) * 100}%` }}
          transition={{ duration: 0.6, delay: 0.2, ease }}
        />
      </div>
    );
  }
  return (
    <div className={`flex gap-[3px] ${className}`}>
      {states.map((s, i) => (
        <motion.span
          key={i}
          className={`h-full flex-1 rounded-full ${
            s === "free" ? "bg-white/12" : "bg-moss"
          }`}
          initial={{ scaleY: 0 }}
          animate={{ scaleY: 1 }}
          transition={{ duration: 0.5, delay: 0.2 + i * 0.02, ease }}
        />
      ))}
    </div>
  );
}

export function CheckIcon({ className = "size-[18px]" }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 20" className={className} fill="none" stroke="currentColor" strokeWidth="2.6">
      <path d="M4.5 10.5l3.5 3.5 7.5-8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
