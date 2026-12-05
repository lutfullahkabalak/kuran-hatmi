import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router";
import { motion } from "motion/react";
import { toast } from "sonner";
import { type HatimSummary, MAX_ROUNDS, type OrgMembership } from "../../shared/quran";
import {
  CUSTOM_MAX_PARTS,
  CUSTOM_MIN_PARTS,
  CUSTOM_PART_MAX_LEN,
  PACKAGE_ORDER,
  PACKAGES,
  type HatimKind,
  type PresetKind,
  packageOf,
  parseCustomParts,
} from "../../shared/packages";
import { api } from "../lib/api";
import { useAuth } from "../lib/auth";
import { firstName, formatDate, greeting, relativeTime } from "../lib/format";
import { MiniMosaic } from "../components/Mosaic";
import { Modal } from "../components/Modal";
import { Spinner } from "../components/Loader";
import { DatePicker } from "../components/DatePicker";
import { StarMark } from "../components/Brand";
import { HayratWord } from "../components/HayratWord";
import {
  MAX_DAYS,
  MAX_END_DAYS,
  MIN_DAYS,
  dateInputValue,
  dayIndex,
  daysLabel,
  everyDays,
  formatSpan,
  isEnded,
  parseDateInput,
  relativeRoundName,
} from "../../shared/rotation";

const ease = [0.23, 1, 0.32, 1] as const;

/** Kartlara sırayla verilen vurgu renkleri. */
const ACCENTS = [
  { bg: "bg-pine", text: "text-pine", soft: "bg-pine/10" },
  { bg: "bg-ochre", text: "text-ochre", soft: "bg-ochre/10" },
  { bg: "bg-moss-deep", text: "text-moss-deep", soft: "bg-moss-deep/10" },
  { bg: "bg-clay", text: "text-clay", soft: "bg-clay/10" },
];

export function HomePage() {
  const { user } = useAuth();
  const [hatims, setHatims] = useState<HatimSummary[] | null>(null);
  const [creating, setCreating] = useState(false);
  const [filter, setFilter] = useState<"all" | "mine" | "done">("all");

  useEffect(() => {
    api
      .hatims()
      .then((r) => setHatims(r.hatims))
      .catch((e) => {
        toast.error(e.message);
        setHatims([]);
      });
  }, []);

  const list =
    filter === "done"
      ? (hatims ?? []).filter((h) => h.completedAt !== null).sort((a, b) => b.completedAt! - a.completedAt!)
      : (hatims ?? []).filter((h) => filter === "all" || h.createdBy === user?.id);
  const totalRead = (hatims ?? []).reduce((n, h) => n + h.claimed, 0);

  return (
    <div className="pt-2">
      {/* Karşılama: renkli bento */}
      <section className="grid grid-cols-1 gap-3 lg:grid-cols-[1.7fr_1fr]">
        <div className="rise relative isolate overflow-hidden rounded-[36px] bg-pine px-6 pt-7 pb-7 text-white sm:px-10 sm:pt-10 sm:pb-10">
          <span
            aria-hidden
            className="pointer-events-none absolute top-[30%] -right-6 text-[130px] leading-none text-white/[0.08] sm:text-[200px]"
          >
            <HayratWord word="quran" height="0.9em" decorative />
          </span>
          <div className="relative flex h-full max-w-[34rem] flex-col items-start justify-between gap-6">
            <p className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1.5 text-[13px] font-semibold backdrop-blur">
              <span className="size-2 rounded-full bg-moss" />
              {greeting()}
              {user ? `, ${firstName(user.name)}` : ""}
            </p>
            <h1 className="sr-only">Hatimler</h1>
            <button onClick={() => setCreating(true)} className="btn btn-moss h-14 px-7 text-base">
              <PlusIcon />
              Yeni hatim başlat
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-1 lg:grid-rows-2">
          <StatTile value={hatims?.length ?? 0} label="Hatim" className="bg-sand" delay={80} />
          <StatTile value={totalRead} label="Alınan parça" className="bg-moss" delay={140} />
        </div>
      </section>


      {/* Liste */}
      <div className="mt-10 mb-5 flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
        <h2 className="font-display text-[34px] leading-none font-semibold tracking-[-0.03em]">Hatimler</h2>
        <div className="segment">
          {(
            [
              ["all", "Tümü"],
              ["mine", "Benimkiler"],
              ["done", "Tamamlananlar"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              onClick={() => setFilter(key)}
              className={`press relative h-9 rounded-full px-3 text-sm min-[360px]:px-4 font-semibold transition-colors duration-200 ${
                filter === key ? "text-white" : "text-ink/55 hover:text-ink"
              }`}
            >
              {filter === key && (
                <motion.span
                  layoutId="home-filter"
                  className="absolute inset-0 rounded-full bg-ink"
                  transition={{ type: "spring", duration: 0.4, bounce: 0.15 }}
                />
              )}
              <span className="relative">{label}</span>
            </button>
          ))}
        </div>
      </div>

      {hatims === null ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }, (_, i) => (
            <div key={i} className="card h-[210px] animate-pulse opacity-60" />
          ))}
        </div>
      ) : list.length === 0 && filter !== "all" && hatims.length > 0 ? (
        <p className="rounded-[28px] bg-white/60 p-10 text-center font-semibold text-ink/50">
          {filter === "done" ? "Henüz tamamlanan hatim yok." : "Henüz sizin açtığınız bir hatim yok."}
        </p>
      ) : list.length === 0 ? (
        <EmptyState onCreate={() => setCreating(true)} />
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((h, i) => (
            <HatimCard key={h.id} hatim={h} index={i} mine={h.createdBy === user?.id} />
          ))}
        </div>
      )}

      <CreateHatimModal open={creating} onClose={() => setCreating(false)} />
    </div>
  );
}

function StatTile({
  value,
  label,
  className,
  delay,
}: {
  value: number;
  label: string;
  className: string;
  delay: number;
}) {
  return (
    <div
      className={`rise relative flex flex-col justify-between overflow-hidden rounded-[28px] p-4 sm:p-6 ${className}`}
      style={{ animationDelay: `${delay}ms` }}
    >
      <div className="font-display text-[40px] leading-none font-semibold tracking-[-0.03em] tabular-nums sm:text-[56px]">
        {value}
      </div>
      <div className="mt-3 text-[12px] font-semibold opacity-70 sm:text-[14px]">{label}</div>
    </div>
  );
}

function HatimCard({ hatim, index, mine }: { hatim: HatimSummary; index: number; mine: boolean }) {
  const pkg = packageOf(hatim.kind, hatim.parts);
  const done = hatim.completedAt !== null;
  // Dönüşlü hatimde kart bu dönemin doluluğunu gösterir.
  const total = hatim.cycleDays ? pkg.count : pkg.count * hatim.rounds;
  const pct = Math.round((hatim.claimed / total) * 100);
  const a = ACCENTS[index % ACCENTS.length];
  return (
    <motion.div
      initial={{ opacity: 0, y: 24, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.6, delay: Math.min(index, 8) * 0.06, ease }}
    >
      <Link
        to={`/hatim/${hatim.id}`}
        className="card group press flex h-full flex-col overflow-hidden p-5 transition-[transform,box-shadow] duration-300 [@media(hover:hover)]:hover:-translate-y-1 [@media(hover:hover)]:hover:shadow-[inset_0_0_0_1px_rgb(22_19_29/0.08),0_30px_50px_-28px_rgb(22_19_29/0.45)]"
      >
        <span className={`absolute inset-x-0 top-0 h-1.5 ${done ? "bg-moss" : a.bg}`} />
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex min-w-0 items-center gap-1.5">
              {done ? (
                <span className="truncate rounded-full bg-moss px-2.5 py-1 text-[11px] font-bold">Tamamlandı · {formatDate(hatim.completedAt!)}</span>
              ) : (
                mine && <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${a.soft} ${a.text}`}>Sizin</span>
              )}
              {(hatim.group ?? hatim.org) && (
                <span
                  className="truncate rounded-full bg-slate/25 px-2.5 py-1 text-[11px] font-bold text-ink/70"
                  title={hatim.group ? `${hatim.org!.name} · ${hatim.group.name}` : hatim.org!.name}
                >
                  {hatim.group?.name ?? hatim.org!.name}
                </span>
              )}
              {!done && hatim.endsAt && (
                <span
                  className={`truncate rounded-full px-2.5 py-1 text-[11px] font-bold ${
                    isEnded(hatim.endsAt) ? "bg-clay/15 text-clay" : "bg-ink/5 text-ink/60"
                  }`}
                >
                  {isEnded(hatim.endsAt) ? "Süresi doldu" : `Son gün · ${shortDate(hatim.endsAt)}`}
                </span>
              )}
            </div>
            <h3 className="mt-2 line-clamp-2 font-display text-[22px] leading-[1.05] font-bold tracking-[-0.03em]">
              {hatim.title}
            </h3>
            <p className="mt-1.5 truncate text-[13px] text-ink/45">
              {pkg.name}
              {hatim.cycleDays
                ? ` · Dönüşlü, ${daysLabel(hatim.cycleDays)}lük`
                : hatim.rounds > 1 && ` · ${hatim.rounds} hatim`}{" "}
              · {mine ? "Siz" : hatim.creatorName} ·{" "}
              {relativeTime(hatim.createdAt)}
            </p>
          </div>
          <div
            className={`shrink-0 font-display text-[40px] leading-[0.85] font-semibold tracking-[-0.03em] tabular-nums ${done ? "text-moss-deep" : a.text}`}
          >
            {pct}
            <span className="text-[0.5em]">%</span>
          </div>
        </div>
        <div className="mt-auto pt-6">
          <MiniMosaic count={total} claimed={hatim.claimed} />
          <div className="mt-3 flex items-center justify-between text-[13px] text-ink/55 tabular-nums">
            <span className="flex items-center gap-1.5">
              <i className="size-2.5 rounded-[3px] bg-moss-deep" />
              {hatim.claimed}/{total} {hatim.cycleDays ? "dolu" : "alındı"}
            </span>
            <span className="grid size-8 place-items-center rounded-full bg-ink/5 transition-all duration-300 group-hover:rotate-[-45deg] group-hover:bg-ink group-hover:text-white">
              <svg viewBox="0 0 20 20" className="size-4" fill="none" stroke="currentColor" strokeWidth="2.2">
                <path d="M4 10h11M11 5l5 5-5 5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
          </div>
        </div>
      </Link>
    </motion.div>
  );
}

/** "31 Aralık"; başka yıldaysa "31 Aralık 2027". */
function shortDate(ts: number) {
  const sameYear = new Date(ts).getFullYear() === new Date().getFullYear();
  return new Date(ts).toLocaleDateString("tr-TR", {
    timeZone: "Europe/Istanbul",
    day: "numeric",
    month: "long",
    ...(sameYear ? {} : { year: "numeric" }),
  });
}

function EmptyState({ onCreate }: { onCreate: () => void }) {
  return (
    <div className="card rise flex flex-col items-center overflow-hidden px-6 py-16 text-center">
      <div className="grid grid-cols-3 gap-1.5">
        {["bg-moss", "bg-moss", "bg-sand", "bg-stone", "bg-stone", "bg-stone", "bg-ink/[0.06]", "bg-ink/[0.06]", "bg-ink/[0.06]"].map(
          (c, i) => (
            <motion.span
              key={i}
              className={`size-7 rounded-[8px] ${c}`}
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.5, delay: 0.1 + i * 0.04, ease }}
            />
          ),
        )}
      </div>
      <h3 className="mt-6 font-display text-[30px] font-semibold tracking-[-0.03em]">Henüz hatim yok</h3>
      <p className="mt-2 max-w-xs text-ink/55">İlk hatmi siz açın, bağlantıyı sevdiklerinizle paylaşın.</p>
      <button onClick={onCreate} className="btn btn-primary mt-7">
        Hatim başlat
      </button>
    </div>
  );
}

function CreateHatimModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const navigate = useNavigate();
  const [kind, setKind] = useState<HatimKind>("kuran");
  const [title, setTitle] = useState<string>(PACKAGES.kuran.name);
  const [titleTouched, setTitleTouched] = useState(false);
  const [partsText, setPartsText] = useState("");
  const [fillCount, setFillCount] = useState("");
  const [description, setDescription] = useState("");
  const [rounds, setRounds] = useState(1);
  const [rotating, setRotating] = useState(false);
  // Gün sayıları yazılırken boş/yarım kalabilsin diye metin olarak tutulur.
  const [cycleText, setCycleText] = useState("7");
  const [shiftText, setShiftText] = useState("7");
  const [shiftTouched, setShiftTouched] = useState(false);
  const [endsOn, setEndsOn] = useState("");
  const [busy, setBusy] = useState(false);
  const [orgs, setOrgs] = useState<OrgMembership[]>([]);
  const [shareIndex, setShareIndex] = useState(0);
  const close = useCallback(() => !busy && onClose(), [busy, onClose]);

  // Kurum entegrasyonuyla gelen kullanıcı hatmi kurumuna ya da grubuna paylaşabilir (yetkisi olanlara).
  useEffect(() => {
    if (open) api.orgs().then((r) => setOrgs(r.orgs)).catch(() => setOrgs([]));
  }, [open]);
  const shareOptions = useMemo(() => shareOptionsOf(orgs), [orgs]);
  const share = shareOptions[shareIndex]?.share;

  const custom = kind === "ozel";
  const parts = useMemo(() => parseCustomParts(partsText), [partsText]);
  const tooLong = parts.find((p) => p.length > CUSTOM_PART_MAX_LEN);
  const partsError = !custom
    ? null
    : parts.length > CUSTOM_MAX_PARTS
      ? `En fazla ${CUSTOM_MAX_PARTS} bölüm olabilir.`
      : tooLong
        ? `“${tooLong.slice(0, 24)}…” çok uzun (en fazla ${CUSTOM_PART_MAX_LEN} karakter).`
        : null;
  const partsOk = !custom || (parts.length >= CUSTOM_MIN_PARTS && !partsError);
  const cycleDays = parseDays(cycleText);
  const shiftDays = parseDays(shiftText);
  const rotationError = !rotating
    ? null
    : cycleDays === null || shiftDays === null
      ? `Gün sayısı ${MIN_DAYS}–${MAX_DAYS} arasında olmalı.`
      : shiftDays < cycleDays
        ? "Sıradakine geçiş, okuma süresinden kısa olamaz."
        : null;

  const today = dayIndex(Date.now());
  const endDay = endsOn ? parseDateInput(endsOn) : null;
  const endError = !endsOn
    ? null
    : endDay === null
      ? "Geçerli bir tarih seçin."
      : endDay < today
        ? "Bitiş tarihi bugünden önce olamaz."
        : endDay > today + MAX_END_DAYS
          ? "Bitiş tarihi en fazla 5 yıl sonrası olabilir."
          : null;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!partsOk || rotationError || endError) return;
    setBusy(true);
    try {
      const { id } = await api.createHatim(
        kind,
        title,
        description,
        custom ? parts : undefined,
        rotating ? 1 : rounds,
        rotating ? { cycleDays: cycleDays!, shiftDays: shiftDays! } : undefined,
        endsOn,
        share ?? undefined,
      );
      toast.success("Hatim açıldı. Hayırlı olsun.");
      navigate(`/hatim/${id}`);
    } catch (err) {
      toast.error((err as Error).message);
      setBusy(false);
    }
  }

  function choose(k: HatimKind) {
    setKind(k);
    if (!titleTouched) setTitle(k === "ozel" ? "" : PACKAGES[k].name);
  }

  function fillNumbered() {
    const n = Math.min(CUSTOM_MAX_PARTS, Math.max(0, Math.floor(Number(fillCount))));
    if (!n) return;
    setPartsText(Array.from({ length: n }, (_, i) => `${i + 1}. bölüm`).join("\n"));
  }

  const summary = custom ? (parts.length ? `${parts.length} bölüm` : "Özel hatim") : PACKAGES[kind].summary;
  const options: { k: HatimKind; name: string; summary: string; preview: string }[] = [
    ...PACKAGE_ORDER.map((k) => ({ k, name: PACKAGES[k].name, summary: PACKAGES[k].summary, preview: packagePreview(k) })),
    { k: "ozel", name: "Özel hatim", summary: "Bölümleri siz yazın", preview: "Hatmin adını ve bölümlerini kendiniz belirleyin." },
  ];

  return (
    <Modal open={open} onClose={close} labelledBy="create-title">
      <form onSubmit={onSubmit} className="relative overflow-hidden">
        <div className="relative overflow-hidden bg-pine px-6 pt-7 pb-6 text-white sm:px-8">
          <StarMark className="absolute -top-10 -right-8 size-40 text-white/[0.06]" />
          <p className="text-[12px] font-semibold tracking-[0.14em] text-white/70 uppercase">{summary}</p>
          <h2 id="create-title" className="mt-2 font-display text-[34px] leading-none font-semibold tracking-[-0.03em]">
            Yeni hatim
          </h2>
        </div>
        <div className="p-6 sm:p-8">
          <fieldset>
            <legend className="mb-2 block text-[13px] font-semibold text-ink/60">Hatim paketi</legend>
            <div className="flex flex-col gap-2">
              {options.map((o) => {
                const on = o.k === kind;
                return (
                  <label
                    key={o.k}
                    className={`press flex cursor-pointer items-start gap-3 rounded-2xl p-3.5 transition-[background-color,box-shadow] duration-200 ${
                      on ? "bg-pine/[0.06] shadow-[inset_0_0_0_2px_var(--color-pine)]" : "bg-white shadow-[inset_0_0_0_1.5px_rgb(29_26_28/0.1)]"
                    }`}
                  >
                    <input
                      type="radio"
                      name="kind"
                      value={o.k}
                      checked={on}
                      onChange={() => choose(o.k)}
                      className="sr-only"
                    />
                    <span
                      aria-hidden
                      className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded-full transition-colors ${
                        on ? "bg-pine" : "shadow-[inset_0_0_0_1.5px_rgb(29_26_28/0.25)]"
                      }`}
                    >
                      {on && <span className="size-2 rounded-full bg-white" />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-baseline justify-between gap-x-2">
                        <span className="text-[15px] font-bold">{o.name}</span>
                        <span className="text-[12px] font-semibold text-ink/45 tabular-nums">{o.summary}</span>
                      </span>
                      <span className="mt-1 block text-[12.5px] leading-snug text-ink/55">{o.preview}</span>
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>
          <label className="mt-5 block">
            <span className="mb-1.5 block text-[13px] font-semibold text-ink/60">Hatim adı</span>
            <input
              className="field"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                setTitleTouched(true);
              }}
              placeholder={custom ? "Örn. Yâsîn hatmi" : undefined}
              maxLength={80}
              required
            />
          </label>
          {custom && (
            <div className="mt-4">
              <label htmlFor="custom-parts" className="mb-1.5 flex items-baseline justify-between gap-2">
                <span className="text-[13px] font-semibold text-ink/60">
                  Bölümler <span className="font-normal text-ink/35">(her satıra bir bölüm)</span>
                </span>
                <span className="text-[12px] font-semibold text-ink/45 tabular-nums">{parts.length} bölüm</span>
              </label>
              <textarea
                id="custom-parts"
                className="field font-medium"
                rows={6}
                value={partsText}
                onChange={(e) => setPartsText(e.target.value)}
                placeholder={"1. bölüm\n2. bölüm\n3. bölüm"}
              />
              <div className="mt-2 flex flex-wrap items-center gap-2 text-[13px] text-ink/55">
                <span>ya da</span>
                <input
                  type="number"
                  inputMode="numeric"
                  min={CUSTOM_MIN_PARTS}
                  max={CUSTOM_MAX_PARTS}
                  value={fillCount}
                  onChange={(e) => setFillCount(e.target.value)}
                  aria-label="Bölüm sayısı"
                  placeholder="41"
                  className="field h-9! w-20 rounded-xl! px-3 text-center"
                />
                <button type="button" onClick={fillNumbered} className="btn btn-soft h-9 px-3.5 text-[13px]">
                  bölümü sırayla doldur
                </button>
              </div>
              {partsError && <p className="mt-2 text-[13px] font-semibold text-clay">{partsError}</p>}
            </div>
          )}
          <div className="mt-5">
            <span className="mb-1.5 block text-[13px] font-semibold text-ink/60">Okuma düzeni</span>
            <Choice
              name="mode"
              value={rotating ? "donuslu" : "tek"}
              onChange={(v) => setRotating(v === "donuslu")}
              options={[
                { value: "tek", label: "Belli sayıda" },
                { value: "donuslu", label: "Dönüşlü" },
              ]}
            />
          </div>
          {rotating ? (
            <RotationFields
              kind={kind}
              parts={custom ? parts : null}
              cycleText={cycleText}
              shiftText={shiftText}
              error={rotationError}
              onCycle={(t) => {
                setCycleText(t);
                // Geçiş aralığına dokunulmadıysa okuma süresiyle aynı kalır.
                if (!shiftTouched) setShiftText(t);
              }}
              onShift={(t) => {
                setShiftText(t);
                setShiftTouched(true);
              }}
            />
          ) : (
          <div className="mt-3 flex items-center justify-between gap-3 rounded-2xl bg-paper p-3 pl-4">
            <div className="min-w-0">
              <div className="text-[14px] font-semibold">Kaç hatim okunacak?</div>
              <div className="text-[12px] text-ink/50">Her hatim ayrı ayrı dağıtılır.</div>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={() => setRounds((r) => Math.max(1, r - 1))}
                disabled={rounds <= 1}
                aria-label="Bir azalt"
                className="press grid size-10 place-items-center rounded-full bg-white text-lg font-semibold disabled:opacity-30"
              >
                −
              </button>
              <input
                type="number"
                inputMode="numeric"
                min={1}
                max={MAX_ROUNDS}
                value={rounds}
                onChange={(e) => setRounds(Math.min(MAX_ROUNDS, Math.max(1, Math.floor(Number(e.target.value) || 1))))}
                aria-label="Hatim sayısı"
                className="h-10 w-14 rounded-xl bg-transparent text-center font-display text-[20px] font-semibold tabular-nums outline-none focus-visible:bg-white"
              />
              <button
                type="button"
                onClick={() => setRounds((r) => Math.min(MAX_ROUNDS, r + 1))}
                disabled={rounds >= MAX_ROUNDS}
                aria-label="Bir artır"
                className="press grid size-10 place-items-center rounded-full bg-white text-lg font-semibold disabled:opacity-30"
              >
                +
              </button>
            </div>
          </div>
          )}
          <EndDateField
            value={endsOn}
            onChange={setEndsOn}
            today={today}
            error={endError}
            rotating={rotating}
          />
          {shareOptions.length > 1 && (
            <label className="mt-4 block">
              <span className="mb-1.5 block text-[13px] font-semibold text-ink/60">Kimlerle paylaşılsın?</span>
              <select
                className="field"
                value={shareIndex}
                onChange={(e) => setShareIndex(Number(e.target.value))}
              >
                {shareOptions.map((o, i) => (
                  <option key={i} value={i}>
                    {o.label}
                  </option>
                ))}
              </select>
              <span className="mt-1.5 block text-[12px] text-ink/50">
                {share
                  ? "Seçilen kişiler hatmi ana sayfalarında görür; bağlantıyla paylaşmak da mümkün."
                  : "Hatmi yalnızca bağlantısını gönderdiğiniz kişiler görür."}
              </span>
            </label>
          )}
          <label className="mt-4 block">
            <span className="mb-1.5 block text-[13px] font-semibold text-ink/60">
              Niyet <span className="font-normal text-ink/35">(isteğe bağlı)</span>
            </span>
            <textarea
              className="field"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Niyet ya da kısa bir not"
              maxLength={280}
            />
          </label>
          <div className="mt-7 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button type="button" onClick={close} className="btn btn-ghost">
              Vazgeç
            </button>
            <button type="submit" disabled={busy || title.trim().length < 2 || !partsOk || !!rotationError || !!endError} className="btn btn-primary px-7">
              {busy ? <Spinner /> : "Hatmi başlat"}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
}

/** Hatim açarken paylaşım seçenekleri: yalnızca bağlantı, kurumun tamamı (kurum yöneticisi), yetkili gruplar. */
function shareOptionsOf(orgs: OrgMembership[]) {
  const options: { label: string; share: { org: string; group: string | null } | null }[] = [
    { label: "Yalnızca bağlantıyla", share: null },
  ];
  for (const org of orgs) {
    if (org.manager) options.push({ label: `${org.name} · Herkes`, share: { org: org.id, group: null } });
    for (const g of org.groups)
      if (g.manager || org.manager) options.push({ label: `${org.name} · ${g.name}`, share: { org: org.id, group: g.id } });
  }
  return options;
}

/** İsteğe bağlı bitiş tarihi: bu günden sonra parça alınamaz; dönüşlü hatim bu günde sona erer. */
function EndDateField({
  value,
  onChange,
  today,
  error,
  rotating,
}: {
  value: string;
  onChange: (v: string) => void;
  today: number;
  error: string | null;
  rotating: boolean;
}) {
  return (
    <div className="mt-4">
      <label htmlFor="ends-on" className="mb-1.5 flex items-baseline justify-between gap-2">
        <span className="text-[13px] font-semibold text-ink/60">
          Bitiş tarihi <span className="font-normal text-ink/35">(isteğe bağlı)</span>
        </span>
        {value && (
          <button
            type="button"
            onClick={() => onChange("")}
            className="text-[12px] font-semibold text-ink/45 underline-offset-2 hover:text-ink hover:underline"
          >
            Kaldır
          </button>
        )}
      </label>
      <DatePicker
        id="ends-on"
        value={value ? parseDateInput(value) : null}
        onChange={(day) => onChange(day === null ? "" : dateInputValue(day))}
        min={today}
        max={today + MAX_END_DAYS}
        today={today}
        placeholder="Süresiz"
        shortcuts={[
          { label: "1 hafta", days: 6 },
          { label: "1 ay", days: 29 },
          { label: "3 ay", days: 89 },
          { label: "1 yıl", days: 364 },
        ]}
      />
      <p className={`mt-1.5 text-[12.5px] ${error ? "font-semibold text-clay" : "text-ink/50"}`}>
        {error ??
          (rotating
            ? "Dönüşlü hatim bu günü içeren dönemle sona erer. Boş bırakılırsa süresiz devam eder."
            : "Bu günden sonra parça alınamaz.")}
      </p>
    </div>
  );
}

/** Radyo grubu olarak çalışan bölmeli seçici. */
function Choice<T extends string>({
  name,
  value,
  onChange,
  options,
}: {
  name: string;
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string; disabled?: boolean }[];
}) {
  return (
    <div role="radiogroup" className="grid auto-cols-fr grid-flow-col gap-1 rounded-2xl bg-paper p-1">
      {options.map((o) => {
        const on = o.value === value;
        return (
          <label
            key={o.value}
            className={`press relative grid h-10 cursor-pointer place-items-center rounded-xl px-2 text-center text-[14px] font-semibold transition-colors duration-200 has-disabled:cursor-not-allowed has-disabled:opacity-35 has-focus-visible:outline-2 has-focus-visible:outline-pine ${
              on ? "text-white" : "text-ink/60 hover:text-ink"
            }`}
          >
            <input
              type="radio"
              name={name}
              value={o.value}
              checked={on}
              disabled={o.disabled}
              onChange={() => onChange(o.value)}
              className="sr-only"
            />
            {on && (
              <motion.span
                layoutId={`choice-${name}`}
                className="absolute inset-0 rounded-xl bg-pine"
                transition={{ type: "spring", duration: 0.35, bounce: 0.15 }}
              />
            )}
            <span className="relative">{o.label}</span>
          </label>
        );
      })}
    </div>
  );
}

function parseDays(text: string) {
  const n = Number(text);
  return Number.isInteger(n) && n >= MIN_DAYS && n <= MAX_DAYS ? n : null;
}

/** Gün sayısı girişi: − / + düğmeleri ve serbestçe yazılabilen alan. */
function DaysInput({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const n = Number(value) || 0;
  const step = (d: number) => onChange(String(Math.min(MAX_DAYS, Math.max(MIN_DAYS, n + d))));
  return (
    <div className="flex shrink-0 items-center gap-1">
      <button
        type="button"
        onClick={() => step(-1)}
        disabled={n <= MIN_DAYS}
        aria-label={`${label}: bir gün azalt`}
        className="press grid size-10 place-items-center rounded-full bg-white text-lg font-semibold disabled:opacity-30"
      >
        −
      </button>
      <label className="flex h-10 items-baseline gap-1 rounded-xl px-1 focus-within:bg-white">
        <input
          type="text"
          inputMode="numeric"
          value={value}
          onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, 3))}
          aria-label={`${label} (gün)`}
          className="h-10 w-11 bg-transparent text-right font-display text-[20px] font-semibold tabular-nums outline-none"
        />
        <span className="text-[13px] font-semibold text-ink/50">gün</span>
      </label>
      <button
        type="button"
        onClick={() => step(1)}
        disabled={n >= MAX_DAYS}
        aria-label={`${label}: bir gün artır`}
        className="press grid size-10 place-items-center rounded-full bg-white text-lg font-semibold disabled:opacity-30"
      >
        +
      </button>
    </div>
  );
}

/** Dönüşlü hatim ayarları: okuma süresi ve sıradaki parçaya geçme aralığı, gün olarak. */
function RotationFields({
  kind,
  parts,
  cycleText,
  shiftText,
  error,
  onCycle,
  onShift,
}: {
  kind: HatimKind;
  parts: string[] | null;
  cycleText: string;
  shiftText: string;
  error: string | null;
  onCycle: (v: string) => void;
  onShift: (v: string) => void;
}) {
  const pkg = packageOf(kind, parts);
  const cycle = parseDays(cycleText);
  const shift = parseDays(shiftText);
  const sample = pkg.count >= 2 && cycle && shift && !error ? [pkg.part(1).title, pkg.part(2).title] : null;
  return (
    <div className="mt-3 space-y-2 rounded-2xl bg-paper p-3">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 pl-1">
        <div className="min-w-0">
          <div className="text-[14px] font-semibold">Hatim kaç günde okunsun?</div>
          <div className="text-[12px] text-ink/50">Okuma süresi: her dönemde bir hatim tamamlanır.</div>
        </div>
        <DaysInput label="Okuma süresi" value={cycleText} onChange={onCycle} />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 pl-1">
        <div className="min-w-0">
          <div className="text-[14px] font-semibold">Kaç günde bir sıradakine geçilsin?</div>
          <div className="text-[12px] text-ink/50">
            Herkes bir sonraki {pkg.unit.acc} okur; sonuncudan sonra başa döner.
          </div>
        </div>
        <DaysInput label="Sıradakine geçiş" value={shiftText} onChange={onShift} />
      </div>
      {error ? (
        <p className="px-1 text-[13px] font-semibold text-clay">{error}</p>
      ) : (
        sample && (
          <p className="rounded-xl bg-white px-3.5 py-3 text-[12.5px] leading-snug text-ink/60">
            <span className="font-semibold text-ink/75">Örnek:</span>{" "}
            {relativeRoundName(cycle!, 0)} ({formatSpan({ cycleDays: cycle!, shiftDays: shift!, startsAt: Date.now() }, 1)}){" "}
            {sample[0]} →{" "}
            {shift === cycle
              ? relativeRoundName(cycle!, 1)!.toLocaleLowerCase("tr")
              : `${shift} gün sonra`}{" "}
            {sample[1]}
            <span className="mt-1 block">
              Okuma süresi {daysLabel(cycle!)} · {everyDays(shift!).toLocaleLowerCase("tr")} sıradakine geçiş
            </span>
          </p>
        )
      )}
    </div>
  );
}

function packagePreview(kind: PresetKind) {
  const p = PACKAGES[kind];
  if (kind === "cevsen") return Array.from({ length: p.count }, (_, i) => p.part(i + 1).title).join(", ");
  if (kind === "nariye") return `Her bölüm 111 adet, son bölüm 115 adet`;
  const label = (n: number) => (kind === "hizb" ? `s. ${p.part(n).num}` : p.part(n).title);
  return `${label(1)}, ${label(2)} … ${label(p.count)}`;
}

function PlusIcon() {
  return (
    <svg viewBox="0 0 20 20" className="size-4" fill="none" stroke="currentColor" strokeWidth="2.6">
      <path d="M10 4v12M4 10h12" strokeLinecap="round" />
    </svg>
  );
}
