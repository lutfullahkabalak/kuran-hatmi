import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { AnimatePresence, animate, motion, useMotionValue, useTransform } from "motion/react";
import { toast } from "sonner";
import { type Claim, HIZB_COUNT, type HatimDetail, MAX_ROUNDS } from "../../shared/quran";
import { type HatimPackage, packageOf } from "../../shared/packages";
import { api } from "../lib/api";
import { useAuth } from "../lib/auth";
import { formatDate, relativeTime } from "../lib/format";
import { Board, CheckIcon, STATE_BG, STATE_LABEL, Strip, isFull, juzState, type JuzState } from "../components/Mosaic";
import { JuzSheet, type JuzAction } from "../components/JuzSheet";

const EMPTY: Claim[] = [];
import { Avatar, StarMark } from "../components/Brand";
import { FullPageLoader, Spinner } from "../components/Loader";
import { Modal } from "../components/Modal";
import { HatimComplete, burstFrom } from "../components/Celebrate";
import {
  type Rotation,
  daysLabel,
  everyDays,
  formatRange,
  formatSpan,
  isEnded,
  lastRound,
  nextShiftRound,
  partToSeat,
  relativeRoundName,
  roundSpan,
  seatToPart,
  shiftsAt,
} from "../../shared/rotation";

function rotationOf(h: HatimDetail): Rotation | null {
  return h.cycleDays && h.shiftDays && h.startsAt
    ? { cycleDays: h.cycleDays, shiftDays: h.shiftDays, startsAt: h.startsAt, endsAt: h.endsAt }
    : null;
}

/** Dönüşlü hatimde dönemin adı: "Bu dönem", "Gelecek hafta", "Dün" … ya da "3. Hatim". */
function roundName(h: HatimDetail, round: number) {
  if (!h.cycleDays || !h.currentRound) return `${round}. Hatim`;
  return relativeRoundName(h.cycleDays, round - h.currentRound) ?? `${round}. Hatim`;
}

const POLL_MS = 6000;
const ease = [0.23, 1, 0.32, 1] as const;

function groupClaims(claims: Claim[]) {
  const map = new Map<number, Claim[]>();
  for (const c of claims) map.set(c.juz, [...(map.get(c.juz) ?? []), c]);
  return map;
}

/** Bir hatmin (turun) tamamen alınmış parça sayısı. */
function fullCount(claims: Claim[]) {
  return [...groupClaims(claims).values()].filter(isFull).length;
}

function applyOptimistic(
  h: HatimDetail,
  round: number,
  juz: number,
  hizb: number,
  action: JuzAction,
  userId: string,
  userName: string,
) {
  const now = Date.now();
  let claims = h.claims;
  const inJuz = claims.filter((c) => c.round === round && c.juz === juz);
  if (action === "claim") {
    const blocked =
      hizb > 0
        ? inJuz.some((c) => c.hizb === 0 || c.hizb === hizb)
        : inJuz.some((c) => c.userId !== userId || c.hizb === 0);
    if (!blocked) {
      // Tamamını alırken kişinin kendi hizbleri tam kayda dönüşür.
      if (hizb === 0) claims = claims.filter((c) => !(c.round === round && c.juz === juz));
      claims = [
        ...claims,
        {
          round,
          juz,
          hizb,
          userId,
          userName,
          claimedAt: now,
          completedAt: now,
        },
      ];
    }
  } else {
    claims = claims.filter((c) => !(c.round === round && c.juz === juz && c.hizb === hizb && c.userId === userId));
  }
  let full = 0;
  for (let r = h.firstRound; r <= h.rounds; r++) full += fullCount(claims.filter((c) => c.round === r));
  return {
    ...h,
    claims,
    claimed: full,
    completed: full,
    participants: new Set(claims.map((c) => c.userId)).size,
  };
}

export function HatimPage() {
  const { id = "", round: roundParam } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [hatim, setHatim] = useState<HatimDetail | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [openJuz, setOpenJuz] = useState<number | null>(null);
  const [celebrate, setCelebrate] = useState(false);
  const inflight = useRef(0);

  const load = useCallback(async () => {
    try {
      const r = await api.hatim(id);
      if (inflight.current === 0) setHatim(r.hatim);
    } catch (e) {
      if ((e as { status?: number }).status === 404) setNotFound(true);
    }
  }, [id]);

  useEffect(() => {
    load();
    const t = setInterval(() => document.visibilityState === "visible" && load(), POLL_MS);
    const onVis = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", onVis);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [load]);

  // Hangi hatim (tur) açık: adresteki numara, yoksa ilk bitmemiş hatim.
  const round = useMemo(() => {
    if (!hatim) return 1;
    const n = Number(roundParam);
    if (Number.isInteger(n) && n >= hatim.firstRound && n <= hatim.rounds) return n;
    // Dönüşlü hatimde içinde bulunulan dönem açılır.
    if (hatim.currentRound) return hatim.currentRound;
    const count = packageOf(hatim.kind, hatim.parts).count;
    for (let r = 1; r <= hatim.rounds; r++) if (fullCount(hatim.claims.filter((c) => c.round === r)) < count) return r;
    return hatim.rounds;
  }, [hatim, roundParam]);
  const roundClaims = useMemo(() => (hatim?.claims ?? []).filter((c) => c.round === round), [hatim, round]);
  const claims = useMemo(() => groupClaims(roundClaims), [roundClaims]);

  useEffect(() => {
    setOpenJuz(null);
  }, [round]);

  const onAction = useCallback(
    async (juz: number, action: JuzAction, el: Element | null, hizb = 0) => {
      if (!hatim || !user) return;
      if (action === "claim" && isEnded(hatim.endsAt)) {
        toast.warning("Bu hatmin bitiş tarihi geçti; yeni parça alınamaz.");
        return;
      }
      if (hatim.currentRound && round < hatim.currentRound) {
        toast.warning("Geçmiş dönemler değiştirilemez.");
        return;
      }
      const prev = hatim;
      setHatim(applyOptimistic(prev, round, juz, hizb, action, user.id, user.name));
      if (action === "claim") burstFrom(el, "moss");
      inflight.current++;
      try {
        if (action === "claim") {
          const r = await api.claim(id, round, juz, hizb);
          setHatim(r.hatim);
          const pk = packageOf(r.hatim.kind, r.hatim.parts);
          const name = hizb ? `${pk.part(juz).title} ${hizb}. Hizb` : pk.part(juz).title;
          if (!r.taken)
            toast.warning(
              hizb
                ? "Bu hizb az önce başkası tarafından alındı."
                : `Bu ${pk.unit.one} artık tamamen alınamıyor; başkası almış.`,
            );
          else if (fullCount(r.hatim.claims.filter((c) => c.round === round)) === pk.count) {
            setOpenJuz(null);
            setTimeout(() => setCelebrate(true), 350);
          } else toast.success(`${name} sizde. Allah kabul etsin.`);
        } else {
          setHatim((await api.release(id, round, juz, hizb)).hatim);
        }
      } catch (e) {
        setHatim(prev);
        toast.error((e as Error).message);
      } finally {
        inflight.current--;
      }
    },
    [hatim, user, id, round],
  );

  if (notFound) {
    return (
      <div className="card rise mx-auto mt-16 max-w-md overflow-hidden text-center">
        <div className="grid place-items-center bg-clay py-10 text-white">
          <span className="font-display text-[96px] leading-none font-semibold tracking-[-0.03em]">404</span>
        </div>
        <div className="p-8">
          <h1 className="font-display text-3xl font-semibold tracking-[-0.03em]">Hatim bulunamadı</h1>
          <p className="mt-2 text-ink/55">Bağlantı hatalı olabilir ya da hatim silinmiş.</p>
          <Link to="/" className="btn btn-ink mt-7">
            Hatimlere dön
          </Link>
        </div>
      </div>
    );
  }
  if (!hatim || !user) return <FullPageLoader />;

  const isOwner = hatim.createdBy === user.id;
  const pkg = packageOf(hatim.kind, hatim.parts);
  const states = Array.from({ length: pkg.count }, (_, i) => juzState(claims.get(i + 1), user.id));
  const mine = roundClaims.filter((c) => c.userId === user.id).sort((a, b) => a.juz - b.juz || a.hizb - b.hizb);
  const roundClaimed = fullCount(roundClaims);
  const complete = roundClaimed === pkg.count;
  const pct = Math.round((roundClaimed / pkg.count) * 100);
  const rot = rotationOf(hatim);
  const multi = hatim.rounds > 1;
  const showRounds = multi || isOwner || !!rot;
  const ended = isEnded(hatim.endsAt);
  const roundDoneAt = complete && !rot ? Math.max(...roundClaims.map((c) => c.claimedAt)) : null;
  const goRound = (r: number) => navigate(`/hatim/${hatim.id}/${r}`, { replace: true });
  const rounds = (variant: "strip" | "card") => (
    <Rounds
      variant={variant}
      hatim={hatim}
      pkg={pkg}
      current={round}
      userId={user.id}
      canAdd={isOwner && !rot && hatim.rounds < MAX_ROUNDS}
      onPick={goRound}
      onAdded={(h) => {
        setHatim(h);
        goRound(h.rounds);
      }}
    />
  );

  return (
    <div className="pt-1">
      <Link
        to="/"
        className="press -ml-2 inline-flex h-9 items-center gap-1 rounded-full px-2 text-sm font-semibold text-ink/50 transition-colors hover:text-ink"
      >
        <svg viewBox="0 0 20 20" className="size-4" fill="none" stroke="currentColor" strokeWidth="2.2">
          <path d="M12 5l-5 5 5 5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        Hatimler
      </Link>

      {/* Başlık bentosu */}
      <section className={`mt-3 grid gap-3 ${showRounds ? "lg:grid-cols-[1.6fr_1fr]" : ""}`}>
        <header
          className={`rise relative isolate overflow-hidden rounded-[36px] px-6 pt-7 pb-6 sm:px-9 sm:pt-9 ${
            complete ? "bg-moss text-ink" : "bg-pine text-white"
          }`}
        >
          <StarMark
            className={`pointer-events-none absolute -right-16 -bottom-20 size-72 ${complete ? "text-ink/[0.06]" : "text-white/[0.07]"}`}
          />
          <div className="relative">
            <div className="flex flex-wrap items-center gap-2">
              <p
                className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-[13px] font-semibold ${
                  complete ? "bg-ink text-moss" : "bg-white/15"
                }`}
              >
                <Avatar id={hatim.createdBy} name={hatim.creatorName} size={20} ring={false} />
                {isOwner ? "Siz" : hatim.creatorName} başlattı · {relativeTime(hatim.createdAt)}
              </p>
              {rot ? (
                <p
                  className={`inline-flex rounded-full px-3 py-1.5 text-[13px] font-semibold tabular-nums ${
                    complete ? "bg-white/60" : "bg-sand text-ink"
                  }`}
                >
                  {roundName(hatim, round)}
                  <span className="ml-1 font-medium opacity-55">· {formatSpan(rot, round)}</span>
                </p>
              ) : (
                multi && (
                  <p
                    className={`inline-flex rounded-full px-3 py-1.5 text-[13px] font-semibold tabular-nums ${
                      complete ? "bg-white/60" : "bg-sand text-ink"
                    }`}
                  >
                    {round}. Hatim
                    <span className="ml-1 font-medium opacity-55">/ {hatim.rounds}</span>
                  </p>
                )
              )}
              {hatim.endsAt && (
                <p
                  className={`inline-flex rounded-full px-3 py-1.5 text-[13px] font-semibold tabular-nums ${
                    ended ? "bg-clay text-white" : complete ? "bg-white/60" : "bg-white/15"
                  }`}
                >
                  {ended ? "Süresi doldu" : "Son gün"}
                  <span className="ml-1 font-medium opacity-70">· {formatDate(hatim.endsAt)}</span>
                </p>
              )}
            </div>
            <h1 className="mt-5 font-display text-[40px] leading-[0.95] font-semibold tracking-[-0.03em] text-balance sm:text-[60px]">
              {hatim.title}
            </h1>
            {hatim.description && (
              <p
                className={`mt-3 max-w-2xl text-[16px] text-pretty sm:text-[17px] ${complete ? "text-ink/70" : "text-white/75"}`}
              >
                {hatim.description}
              </p>
            )}
            <div className="mt-6 flex flex-wrap gap-2">
              <ShareButton title={hatim.title} />
              {isOwner && <DeleteButton id={hatim.id} onDeleted={() => navigate("/")} light={!complete} />}
            </div>
          </div>
        </header>

        {showRounds && <div className="hidden min-w-0 lg:block">{rounds("card")}</div>}
      </section>

      {/* Telefon: dönüşler, bölüm panosunun hemen üstünde */}
      {showRounds && <div className="mt-3 min-w-0 lg:hidden">{rounds("strip")}</div>}

      {/* Dönüşlü hatim: düzen ve kişinin okuma takvimi, panonun üstünde */}
      {rot && <RotationCard hatim={hatim} rot={rot} pkg={pkg} round={round} userId={user.id} />}

      {/* Pano + yan panel */}
      <section className="mt-3 grid gap-3 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <JuzBoard pkg={pkg} states={states} claims={claims} userId={user.id} onOpen={setOpenJuz} />
        <div className="flex min-w-0 flex-col gap-3">
          <MyJuz pkg={pkg} claims={mine} onOpen={setOpenJuz} />
          <Participants pkg={pkg} claims={roundClaims} meId={user.id} />
        </div>
      </section>

      {/* Doluluk ve sayılar, bölümlerin altında */}
      <section className="mt-3 grid gap-3 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <div
          className="rise relative flex flex-col justify-between overflow-hidden rounded-[36px] bg-ink p-6 text-white sm:p-8"
          style={{ animationDelay: "80ms" }}
        >
          <div className="flex items-start justify-between">
            <span className="text-[13px] font-semibold tracking-[0.14em] text-white/50 uppercase">
              {complete ? "Tamamlandı" : "Alındı"}
            </span>
            {roundDoneAt && (
              <span className="ml-auto mr-2 rounded-full bg-moss px-2.5 py-1 text-[12px] font-semibold text-ink">
                {formatDate(roundDoneAt)}
              </span>
            )}
            <span className="rounded-full bg-white/10 px-2.5 py-1 text-[12px] font-semibold tabular-nums">
              {roundClaimed}/{pkg.count} {pkg.unit.one}
            </span>
          </div>
          <div className="my-4 font-display text-[96px] leading-[0.8] font-semibold tracking-[-0.03em] text-moss tabular-nums sm:text-[128px]">
            <Counter value={pct} />
            <span className="text-[0.4em] tracking-normal text-white/40">%</span>
          </div>
          <Strip states={states} className="h-10" />
        </div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-1">
          <NumberTile label="Alınan" value={roundClaimed} total={pkg.count} className="bg-moss" />
          <NumberTile label="Katılımcı" value={new Set(roundClaims.map((c) => c.userId)).size} className="bg-slate" />
        </div>
      </section>

      <JuzSheet
        pkg={pkg}
        juz={openJuz}
        claims={(openJuz && claims.get(openJuz)) || EMPTY}
        userId={user.id}
        onClose={() => setOpenJuz(null)}
        onNavigate={setOpenJuz}
        onAction={onAction}
      />
      <HatimComplete
        open={celebrate}
        title={rot ? `${hatim.title} · ${formatSpan(rot, round)}` : multi ? `${hatim.title} · ${round}. Hatim` : hatim.title}
        pkg={pkg}
        onClose={() => setCelebrate(false)}
      />
    </div>
  );
}

function Counter({ value, suffix = "" }: { value: number; suffix?: string }) {
  const mv = useMotionValue(0);
  const text = useTransform(mv, (v) => `${Math.round(v)}${suffix}`);
  useEffect(() => {
    const c = animate(mv, value, { duration: 1.4, ease });
    return () => c.stop();
  }, [mv, value]);
  return <motion.span>{text}</motion.span>;
}

function NumberTile({
  label,
  value,
  total,
  className,
}: {
  label: string;
  value: number;
  total?: number;
  className: string;
}) {
  return (
    <div className={`rise rounded-[28px] p-4 sm:p-6 ${className}`} style={{ animationDelay: "140ms" }}>
      <div className="text-[12px] font-semibold opacity-60 sm:text-[14px]">{label}</div>
      <div className="mt-2 font-display text-[40px] leading-none font-semibold tracking-[-0.03em] tabular-nums sm:text-[56px]">
        <Counter value={value} />
        {total && <span className="text-[0.45em] tracking-normal opacity-40">/{total}</span>}
      </div>
    </div>
  );
}

/* ---------------- Pano ---------------- */

type Filter = "all" | "free" | "mine";

function JuzBoard({
  pkg,
  states,
  claims,
  userId,
  onOpen,
}: {
  pkg: HatimPackage;
  states: JuzState[];
  claims: Map<number, Claim[]>;
  userId: string;
  onOpen: (juz: number) => void;
}) {
  const [filter, setFilter] = useState<Filter>("all");
  const items = states
    .map((s, i) => ({ juz: i + 1, s }))
    .filter(({ s, juz }) =>
      filter === "all" ? true : filter === "free" ? s === "free" : !!claims.get(juz)?.some((c) => c.userId === userId),
    );
  const freeCount = states.filter((s) => s === "free").length;

  return (
    <div className="card p-3 sm:p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 px-1 pt-1">
        <h2 className="font-display text-[28px] leading-none font-semibold tracking-[-0.03em]">{pkg.unit.plural}</h2>
        <div className="segment bg-paper!">
          {(
            [
              ["all", "Tümü"],
              ["free", `Boş · ${freeCount}`],
              ["mine", "Benim"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              onClick={() => setFilter(key)}
              className={`press relative h-9 rounded-full px-3.5 text-sm font-semibold transition-colors duration-200 sm:px-4 ${
                filter === key ? "text-white" : "text-ink/55 hover:text-ink"
              }`}
            >
              {filter === key && (
                <motion.span
                  layoutId="juz-filter"
                  className="absolute inset-0 rounded-full bg-ink"
                  transition={{ type: "spring", duration: 0.4, bounce: 0.15 }}
                />
              )}
              <span className="relative tabular-nums">{label}</span>
            </button>
          ))}
        </div>
      </div>

      {items.length === 0 ? (
        <p className="rounded-[22px] bg-paper p-10 text-center font-semibold text-ink/50">
          {filter === "free" ? `Boş ${pkg.unit.one} kalmadı. Mâşallah!` : `Henüz bir ${pkg.unit.poss} yok.`}
        </p>
      ) : (
        <Board pkg={pkg} items={items} claims={claims} userId={userId} onOpen={onOpen} />
      )}

      <div className="mt-4 flex flex-wrap justify-center gap-x-5 gap-y-2 text-[13px] font-medium text-ink/55">
        {(["free", "other", "mine"] as const).map((s) => (
          <span key={s} className="flex items-center gap-2">
            <i
              className={`size-3.5 rounded-[5px] ${STATE_BG[s]} ${s === "free" ? "shadow-[inset_0_0_0_1.5px_rgb(22_19_29/0.15)]" : ""}`}
            />
            {STATE_LABEL[s]}
          </span>
        ))}
      </div>
    </div>
  );
}

/* ---------------- Hatimler (turlar) ---------------- */

/**
 * Bir hatmin kaç kez okunacağı: numaralı yuvarlaklar. Telefonda başlığın üstünde yana kayan şerit,
 * geniş ekranda sağ sütunun en üstünde, hepsi görünen kart. Halka o hatmin ilerlemesini gösterir.
 */
function Rounds({
  variant,
  hatim,
  pkg,
  current,
  userId,
  canAdd,
  onPick,
  onAdded,
}: {
  variant: "strip" | "card";
  hatim: HatimDetail;
  pkg: HatimPackage;
  current: number;
  userId: string;
  canAdd: boolean;
  onPick: (round: number) => void;
  onAdded: (h: HatimDetail) => void;
}) {
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const stats = useMemo(
    () =>
      Array.from({ length: hatim.rounds - hatim.firstRound + 1 }, (_, i) => {
        const r = hatim.firstRound + i;
        const list = hatim.claims.filter((c) => c.round === r);
        return {
          r,
          full: fullCount(list),
          mine: list.some((c) => c.userId === userId),
          any: list.length > 0,
        };
      }),
    [hatim, userId],
  );
  const done = stats.filter((s) => s.full === pkg.count).length;
  const roundsNote = hatim.cycleDays
    ? roundName(hatim, current)
    : `${done}/${hatim.rounds} tamamlandı`;
  const activeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    // Yalnızca şeridi yatay kaydır; sayfa dikey olarak yerinden oynamasın.
    const el = activeRef.current;
    const box = el?.parentElement;
    if (variant === "strip" && el && box)
      box.scrollTo({
        left:
          box.scrollLeft +
          el.getBoundingClientRect().left -
          box.getBoundingClientRect().left -
          (box.clientWidth - el.offsetWidth) / 2,
        behavior: "smooth",
      });
  }, [current, variant]);

  const circles = (
    <>
      {stats.map((s) => {
        const r = s.r;
        const on = r === current;
        const isDone = s.full === pkg.count;
        const frac = s.full / pkg.count;
        return (
          <button
            key={r}
            ref={on ? activeRef : undefined}
            onClick={() => onPick(r)}
            aria-current={on ? "page" : undefined}
            aria-label={`${roundName(hatim, r)} — ${isDone ? "tamamlandı" : `${s.full}/${pkg.count} ${pkg.unit.one}`}${s.mine ? ", sizin parçanız var" : ""}`}
            className={`press relative grid size-12 shrink-0 snap-center place-items-center rounded-full font-display text-[17px] font-semibold tabular-nums transition-colors duration-300 ${
              on
                ? "bg-pine text-white"
                : isDone
                  ? "bg-moss text-ink"
                  : "bg-white text-ink shadow-[inset_0_0_0_1.5px_rgb(22_19_29/0.08)] [@media(hover:hover)]:hover:text-pine"
            }`}
          >
            {!isDone && frac > 0 && (
              <svg
                viewBox="0 0 48 48"
                className="pointer-events-none absolute inset-0 size-full -rotate-90"
                aria-hidden
              >
                <circle
                  cx="24"
                  cy="24"
                  r="22.5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="3"
                  strokeLinecap="round"
                  pathLength={1}
                  strokeDasharray={`${frac} 1`}
                  className={on ? "text-moss" : "text-moss-deep"}
                />
              </svg>
            )}
            {isDone && !on ? <CheckIcon className="size-5 text-moss-deep" /> : r}
            {hatim.currentRound === r && !on && (
              <span className="absolute -bottom-1 left-1/2 h-1 w-4 -translate-x-1/2 rounded-full bg-pine" />
            )}
            {s.mine && (
              <span className="absolute -top-0.5 -right-0.5 size-3.5 rounded-full bg-sand ring-2 ring-paper" />
            )}
          </button>
        );
      })}
      {canAdd && (
        <button
          onClick={() => setConfirm(true)}
          aria-label="Bir hatim daha ekle"
          className="press grid size-12 shrink-0 snap-center place-items-center rounded-full border-2 border-dashed border-pine/35 text-pine transition-colors hover:border-pine hover:bg-pine/5"
        >
          <svg viewBox="0 0 20 20" className="size-5" fill="none" stroke="currentColor" strokeWidth="2.4">
            <path d="M10 4v12M4 10h12" strokeLinecap="round" />
          </svg>
        </button>
      )}
    </>
  );

  return (
    <>
      {variant === "strip" ? (
        // Telefon: kartın içinde yana kayan şerit
        <div className="card rise overflow-hidden py-5" style={{ animationDelay: "160ms" }}>
          <div className="flex items-baseline justify-between gap-3 px-5">
            <h2 className="font-display text-[22px] font-semibold tracking-[-0.035em]">Hatimler</h2>
            <span className="text-sm font-semibold text-ink/45 tabular-nums">{roundsNote}</span>
          </div>
          <div className="mt-3 flex snap-x scroll-px-5 gap-2 overflow-x-auto px-5 py-1 [scrollbar-width:none]">
            {circles}
          </div>
        </div>
      ) : (
        // Geniş ekran: hepsi görünen kart
        <div className="card rise h-full p-6" style={{ animationDelay: "40ms" }}>
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="font-display text-[22px] font-semibold tracking-[-0.035em]">Hatimler</h2>
            <span className="text-sm font-semibold text-ink/45 tabular-nums">{roundsNote}</span>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">{circles}</div>
        </div>
      )}

      <Modal open={confirm} onClose={() => !busy && setConfirm(false)} labelledBy="round-title" className="sm:max-w-sm">
        <div className="p-6 sm:p-7">
          <h2 id="round-title" className="font-display text-[28px] font-semibold tracking-[-0.03em]">
            Bir hatim daha eklensin mi?
          </h2>
          <p className="mt-2 text-ink/55">
            {hatim.rounds + 1}. hatim açılır; {pkg.count} {pkg.unit.one} yeniden dağıtılabilir.
          </p>
          <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button onClick={() => setConfirm(false)} className="btn btn-ghost">
              Vazgeç
            </button>
            <button
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  const r = await api.addRound(hatim.id);
                  onAdded(r.hatim);
                  setConfirm(false);
                  toast.success(`${r.hatim.rounds}. hatim eklendi`);
                } catch (e) {
                  toast.error((e as Error).message);
                } finally {
                  setBusy(false);
                }
              }}
              className="btn btn-primary"
            >
              {busy ? <Spinner /> : "Ekle"}
            </button>
          </div>
        </div>
      </Modal>
    </>
  );
}

/* ---------------- Yan panel ---------------- */

type ScheduleRow = {
  /** Satırın ilk dönemi. */
  round: number;
  /** Satırda kaç dönem var (aynı parça her dönem yeniden okunur). */
  periods: number;
  from: number;
  to: number;
  parts: { juz: number; hizb: number }[];
};

/**
 * Kişinin okuma takvimi: bu dönemden başlayarak, parçaların değişmediği ardışık dönemler tek satırda.
 * Kişinin yerleri (koltuklar) bu dönemdeki ve sıradaki dönemdeki kayıtlarından çıkarılır.
 */
function readingSchedule(hatim: HatimDetail, rot: Rotation, count: number, userId: string, limit = 12): ScheduleRow[] {
  const cur = hatim.currentRound ?? 1;
  const last = lastRound(rot) ?? Infinity;
  const seats = new Map<string, { seat: number; hizb: number; from: number }>();
  for (const c of hatim.claims) {
    if (c.userId !== userId || c.round < cur) continue;
    const seat = partToSeat(c.juz, shiftsAt(rot, c.round), count);
    const key = `${seat}-${c.hizb}`;
    const prev = seats.get(key);
    if (!prev || c.round < prev.from) seats.set(key, { seat, hizb: c.hizb, from: c.round });
  }
  if (seats.size === 0) return [];
  const rows: ScheduleRow[] = [];
  for (let r = cur; r <= last && rows.length < limit; ) {
    const end = Math.min(nextShiftRound(rot, r) - 1, last);
    const shifts = shiftsAt(rot, r);
    const parts = [...seats.values()]
      .filter((x) => x.from <= end)
      .map((x) => ({ juz: seatToPart(x.seat, shifts, count), hizb: x.hizb }))
      .sort((a, b) => a.juz - b.juz || a.hizb - b.hizb);
    // Koltuk sıradaki dönemde başlıyorsa satır o dönemden başlar.
    const start = Math.max(r, Math.min(...[...seats.values()].map((x) => x.from)));
    if (parts.length) rows.push({ round: start, periods: end - start + 1, from: roundSpan(rot, start).from, to: roundSpan(rot, end).to, parts });
    r = end + 1;
  }
  return rows;
}

/** Dönüşlü hatim: okuma süresi, sıradakine geçiş, sonraki geçiş; kişinin okuma takvimi bir modalda. */
function RotationCard({
  hatim,
  rot,
  pkg,
  round,
  userId,
}: {
  hatim: HatimDetail;
  rot: Rotation;
  pkg: HatimPackage;
  round: number;
  userId: string;
}) {
  const [open, setOpen] = useState(false);
  const last = lastRound(rot);
  const nextRound = nextShiftRound(rot, round);
  const nextDate = last === null || nextRound <= last ? formatDate(roundSpan(rot, nextRound).from) : null;
  const schedule = useMemo(() => readingSchedule(hatim, rot, pkg.count, userId), [hatim, rot, pkg.count, userId]);
  const now = schedule[0]?.round === hatim.currentRound ? schedule[0] : null;
  const partName = (p: { juz: number; hizb: number }) => `${pkg.part(p.juz).title}${p.hizb ? ` · ${p.hizb}. Hizb` : ""}`;
  const facts = [
    { label: "Okuma süresi", value: daysLabel(rot.cycleDays) },
    { label: "Sıradakine geçiş", value: everyDays(rot.shiftDays) },
    ...(nextDate ? [{ label: "Sonraki geçiş", value: nextDate }] : []),
    ...(hatim.endsAt ? [{ label: "Son gün", value: formatDate(hatim.endsAt) }] : []),
  ];
  return (
    <section className="card rise mt-3 p-5 sm:p-6" style={{ animationDelay: "60ms" }}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-display text-[22px] font-semibold tracking-[-0.035em]">Dönüşlü hatim</h2>
          <p className="mt-1 text-[14px] text-ink/60">
            {now ? (
              <>
                Bu dönem sizde: <span className="font-semibold text-ink">{now.parts.map(partName).join(", ")}</span>
              </>
            ) : schedule.length ? (
              <>
                {formatDate(schedule[0].from)} itibarıyla sizde:{" "}
                <span className="font-semibold text-ink">{schedule[0].parts.map(partName).join(", ")}</span>
              </>
            ) : (
              `Panodan bir ${pkg.unit.one} alın; her dönem sıradakine geçersiniz.`
            )}
          </p>
        </div>
        {schedule.length > 0 && (
          <button type="button" onClick={() => setOpen(true)} className="btn btn-primary h-11 shrink-0 px-5 text-[14px]">
            <CalendarIcon />
            Okuma takvimim
          </button>
        )}
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-2 text-[14px] sm:grid-cols-4">
        {facts.map((f) => (
          <div key={f.label} className="rounded-2xl bg-paper px-4 py-3">
            <dt className="text-[12px] text-ink/55">{f.label}</dt>
            <dd className="mt-0.5 font-semibold tabular-nums">{f.value}</dd>
          </div>
        ))}
      </dl>
      <Modal open={open} onClose={() => setOpen(false)} labelledBy="schedule-title">
        <div className="relative overflow-hidden bg-pine px-6 pt-7 pb-6 text-white sm:px-8">
          <StarMark className="absolute -top-10 -right-8 size-40 text-white/[0.06]" />
          <p className="text-[12px] font-semibold tracking-[0.14em] text-white/70 uppercase">{hatim.title}</p>
          <h2 id="schedule-title" className="mt-2 font-display text-[34px] leading-none font-semibold tracking-[-0.03em]">
            Okuma takvimim
          </h2>
          <p className="mt-2 text-[14px] text-white/70">
            Her dönem {daysLabel(rot.cycleDays)}; {everyDays(rot.shiftDays).toLocaleLowerCase("tr")} sıradakine geçilir.
          </p>
        </div>
        <ol className="flex flex-col gap-2 p-4 sm:p-6">
          {schedule.map((row) => {
            const current = row.round === hatim.currentRound;
            return (
              <li
                key={row.round}
                className={`flex items-center gap-3 rounded-[20px] p-2 pr-4 ${current ? "bg-moss" : "bg-paper"}`}
              >
                <span
                  className={`grid size-11 shrink-0 place-items-center rounded-[14px] font-display text-xl font-semibold ${
                    current ? "bg-ink text-white" : "bg-white"
                  }`}
                >
                  {row.parts[0].juz}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[14px] font-bold text-pretty">{row.parts.map(partName).join(", ")}</span>
                  <span className="block text-[12.5px] font-medium text-ink/60 tabular-nums">
                    {formatRange(row.from, row.to)}
                    {row.periods > 1 && ` · ${row.periods} dönem boyunca`}
                  </span>
                </span>
                {current && (
                  <span className="shrink-0 rounded-full bg-ink px-2.5 py-1 text-[11px] font-bold text-moss">Şimdi</span>
                )}
              </li>
            );
          })}
        </ol>
        <div className="flex flex-col gap-3 px-6 pb-6 sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <p className="text-[12.5px] text-ink/50">
            {last !== null && schedule.at(-1)!.to >= roundSpan(rot, last).to
              ? `Hatim ${formatDate(hatim.endsAt!)} günü sona erer.`
              : "Takvim böyle devam eder; burada yakın dönemler gösteriliyor."}
          </p>
          <button type="button" onClick={() => setOpen(false)} className="btn btn-ghost shrink-0">
            Kapat
          </button>
        </div>
      </Modal>
    </section>
  );
}

function CalendarIcon() {
  return (
    <svg viewBox="0 0 20 20" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden>
      <rect x="3" y="4.5" width="14" height="12.5" rx="3" />
      <path d="M3 8.5h14M7 2.5v4M13 2.5v4" strokeLinecap="round" />
    </svg>
  );
}

/** “2 cüz · 1 hizb” gibi: tam parçalar ve hizbler ayrı sayılır. */
function takenLabel(pkg: HatimPackage, claims: Claim[]) {
  const whole = claims.filter((c) => !c.hizb).length;
  const hizb = claims.length - whole;
  return [whole && `${whole} ${pkg.unit.one}`, hizb && `${hizb} hizb`].filter(Boolean).join(" · ");
}

function MyJuz({ pkg, claims, onOpen }: { pkg: HatimPackage; claims: Claim[]; onOpen: (juz: number) => void }) {
  return (
    <div className="card p-5 sm:p-6">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-display text-[22px] font-semibold tracking-[-0.035em]">Sizin {pkg.unit.possPl}</h2>
        {claims.length > 0 && (
          <span className="text-sm font-semibold text-ink/45 tabular-nums">{takenLabel(pkg, claims)}</span>
        )}
      </div>
      {claims.length === 0 ? (
        <p className="mt-2 text-sm text-ink/55">
          Henüz bir {pkg.unit.one} almadınız. Panodan boş bir karoya dokunun ve “ben okuyacağım” deyin.
        </p>
      ) : (
        <div className="mt-4 flex flex-col gap-2">
          <AnimatePresence initial={false} mode="popLayout">
            {claims.map((c) => (
              <motion.button
                layout
                key={`${c.juz}-${c.hizb}`}
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{
                  opacity: 0,
                  scale: 0.9,
                  transition: { duration: 0.15 },
                }}
                transition={{ type: "spring", duration: 0.4, bounce: 0.25 }}
                onClick={() => onOpen(c.juz)}
                className="press flex items-center gap-3 rounded-[20px] bg-moss p-2 pr-4 text-left transition-colors duration-300"
              >
                <span className="grid size-11 place-items-center rounded-[14px] bg-ink font-display text-xl font-semibold text-white">
                  {c.juz}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14px] font-bold">
                    {pkg.part(c.juz).title}
                    {c.hizb > 0 && <span className="font-semibold text-ink/60"> · {c.hizb}. Hizb</span>}
                  </span>
                  <span className="block text-xs font-medium text-ink/60">Allah kabul etsin</span>
                </span>
                <CheckIcon />
              </motion.button>
            ))}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}

function Participants({ pkg, claims, meId }: { pkg: HatimPackage; claims: Claim[]; meId: string }) {
  const people = useMemo(() => {
    const map = new Map<string, { id: string; name: string; taken: number; claims: Claim[] }>();
    for (const c of claims) {
      const p = map.get(c.userId) ?? {
        id: c.userId,
        name: c.userName,
        taken: 0,
        claims: [],
      };
      p.taken += c.hizb ? 1 / HIZB_COUNT : 1;
      p.claims.push(c);
      map.set(c.userId, p);
    }
    return [...map.values()].sort((a, b) => b.taken - a.taken);
  }, [claims]);

  if (people.length === 0) return null;
  return (
    <div className="card p-5 sm:p-6">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-[22px] font-semibold tracking-[-0.035em]">Okuyanlar</h2>
        <div className="flex -space-x-2">
          {people.slice(0, 5).map((p) => (
            <Avatar key={p.id} id={p.id} name={p.name} size={28} />
          ))}
        </div>
      </div>
      <ul className="mt-4 space-y-3.5">
        {people.map((p) => (
          <li key={p.id} className="flex items-center gap-3">
            <Avatar id={p.id} name={p.name} size={36} ring={false} />
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-2">
                <span className="truncate text-sm font-bold">
                  {p.name}
                  {p.id === meId && <span className="ml-1.5 font-medium text-ink/40">(siz)</span>}
                </span>
                <span className="shrink-0 text-xs font-semibold text-ink/45 tabular-nums">
                  {takenLabel(pkg, p.claims)}
                </span>
              </div>
              <div className="mt-1.5 flex h-2 gap-[3px]">
                {p.claims.map((c, i) => (
                  <motion.span
                    key={i}
                    className={`h-full rounded-full bg-moss ${c.hizb ? "flex-[0.25]" : "flex-1"}`}
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: 1 }}
                    transition={{ duration: 0.4, delay: i * 0.04, ease }}
                    style={{ originX: 0 }}
                  />
                ))}
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ---------------- Eylemler ---------------- */

function ShareButton({ title }: { title: string }) {
  const [copied, setCopied] = useState(false);
  async function share() {
    const url = window.location.href;
    if (navigator.share && window.matchMedia("(pointer: coarse)").matches) {
      await navigator.share({ title, text: `"${title}" hatmine katılın`, url }).catch(() => {});
      return;
    }
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }
  return (
    <button onClick={share} className="btn btn-moss h-11 px-5 text-sm">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={copied ? "c" : "s"}
          initial={{ opacity: 0, filter: "blur(3px)", y: 4 }}
          animate={{ opacity: 1, filter: "blur(0px)", y: 0 }}
          exit={{ opacity: 0, filter: "blur(3px)", y: -4 }}
          transition={{ duration: 0.2, ease }}
          className="flex items-center gap-1.5"
        >
          {copied ? (
            <>
              <CheckIcon className="size-4" />
              Bağlantı kopyalandı
            </>
          ) : (
            <>
              <svg viewBox="0 0 20 20" className="size-4" fill="none" stroke="currentColor" strokeWidth="2">
                <path
                  d="M8.5 11.5a3.5 3.5 0 0 0 5 0l2.5-2.5a3.5 3.5 0 0 0-5-5l-1 1m1.5 3.5a3.5 3.5 0 0 0-5 0L4 11a3.5 3.5 0 0 0 5 5l1-1"
                  strokeLinecap="round"
                />
              </svg>
              Davet et
            </>
          )}
        </motion.span>
      </AnimatePresence>
    </button>
  );
}

function DeleteButton({ id, onDeleted, light }: { id: string; onDeleted: () => void; light?: boolean }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  return (
    <>
      <button
        onClick={() => setOpen(true)}
        aria-label="Hatmi sil"
        className={`btn h-11 w-11 px-0 ${light ? "bg-white/15 text-white hover:bg-clay" : "bg-ink/10 text-ink hover:bg-clay hover:text-white"}`}
      >
        <svg viewBox="0 0 20 20" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.9">
          <path d="M4 6h12M8 6V4.5h4V6m-6 0l.7 9.5h6.6L14 6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      <Modal open={open} onClose={() => !busy && setOpen(false)} labelledBy="del-title" className="sm:max-w-sm">
        <div className="p-6 sm:p-7">
          <h2 id="del-title" className="font-display text-[28px] font-semibold tracking-[-0.03em]">
            Hatim silinsin mi?
          </h2>
          <p className="mt-2 text-ink/55">Tüm okuma kayıtları da silinir. Bu işlem geri alınamaz.</p>
          <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button onClick={() => setOpen(false)} className="btn btn-ghost">
              Vazgeç
            </button>
            <button
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await api.deleteHatim(id);
                  toast.success("Hatim silindi");
                  onDeleted();
                } catch (e) {
                  toast.error((e as Error).message);
                  setBusy(false);
                }
              }}
              className="btn bg-clay text-white"
            >
              {busy ? <Spinner /> : "Sil"}
            </button>
          </div>
        </div>
      </Modal>
    </>
  );
}
