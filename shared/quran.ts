import type { HatimKind } from "./packages";

// Hayrat Neşriyat mushafı (604 sayfa, kuran.hayrat.com.tr): her cüz 20 sayfa, sayfa 1'den başlar
// (1. cüz 1–20, 2. cüz 21–40 …). Kalan sayfalar son cüze girer: 30. cüz 581–604.

export const JUZ_COUNT = 30;

export type PageRange = { from: number; to: number };

export function juzPages(juz: number): PageRange {
  const from = 20 * (juz - 1) + 1;
  return { from, to: juz === JUZ_COUNT ? 604 : from + 19 };
}

/** Kur’ân Hatmi’nde her cüz 4 hizbe bölünerek de alınabilir. */
export const HIZB_COUNT = 4;

/** Cüzün hizb sayfaları: 5’er sayfa; son cüzün son hizbi 596–604. */
export function hizbPages(juz: number, hizb: number): PageRange {
  const j = juzPages(juz);
  const from = j.from + 5 * (hizb - 1);
  return { from, to: hizb === HIZB_COUNT ? j.to : from + 4 };
}

export function formatRange(r: PageRange) {
  return `${r.from}–${r.to}`;
}

/** Her cüzün başladığı sure. */
export const JUZ_START_SURAH = [
  "Fâtiha",
  "Bakara",
  "Bakara",
  "Âl-i İmrân",
  "Nisâ",
  "Nisâ",
  "Mâide",
  "En'âm",
  "A'râf",
  "Enfâl",
  "Tevbe",
  "Hûd",
  "Yûsuf",
  "Hicr",
  "İsrâ",
  "Kehf",
  "Enbiyâ",
  "Mü'minûn",
  "Furkân",
  "Neml",
  "Ankebût",
  "Ahzâb",
  "Yâsîn",
  "Zümer",
  "Fussilet",
  "Ahkâf",
  "Zâriyât",
  "Mücâdele",
  "Mülk",
  "Nebe",
] as const;

/** Bir hatim en fazla bu kadar kez okunabilir. */
export const MAX_ROUNDS = 100;

export type Claim = {
  /** Kaçıncı hatim (1’den başlar). */
  round: number;
  juz: number;
  /** 0 = parçanın tamamı; 1–4 = cüzün o hizbi (yalnızca Kur’ân Hatmi). */
  hizb: number;
  userId: string;
  userName: string;
  claimedAt: number;
  completedAt: number | null;
};

export type User = {
  id: string;
  name: string;
  /** E.164, ör. +905321234567; eski e-posta hesaplarında boş olabilir */
  phone: string | null;
  /** Yalnızca eski e-posta hesaplarında */
  email: string | null;
  hasPassword: boolean;
};

export type HatimSummary = {
  id: string;
  kind: HatimKind;
  /** Yalnızca özel hatimde: bölüm adları sırayla. */
  parts: string[] | null;
  title: string;
  description: string | null;
  createdBy: string;
  creatorName: string;
  createdAt: number;
  /** Kaç hatim okunacak (en az 1). Dönüşlü hatimde: bu dönem + 1 (sıradaki dönem önizlemesi). */
  rounds: number;
  /** Dönüşlü hatim: okuma süresi (gün; her dönem bir hatim); normal hatimde null. */
  cycleDays: number | null;
  /** Dönüşlü hatim: kişilerin sıradaki parçaya geçme aralığı (gün). */
  shiftDays: number | null;
  /** Dönüşlü hatim: ilk dönemin başladığı gün (Türkiye saatiyle 00:00, ms). */
  startsAt: number | null;
  /** İsteğe bağlı bitiş günü (Türkiye saatiyle 00:00, dahil); bu günden sonra parça alınamaz. */
  endsAt: number | null;
  /** Dönüşlü hatim: içinde bulunulan dönem; normal hatimde null. */
  currentRound: number | null;
  /** Gösterilen ilk hatim numarası (dönüşlüde eski dönemler listelenmez); normalde 1. */
  firstRound: number;
  /** Tüm hatimlerde tamamen alınmış parça sayısı (dönüşlüde: bu dönemde dolu parça). */
  claimed: number;
  completed: number;
  participants: number;
  /** Tüm hatimlerin tüm parçaları alındıysa son parçanın alındığı an (ms); değilse null. */
  completedAt: number | null;
  /** Hatmin paylaşıldığı kurum (kurum entegrasyonu); yalnızca bağlantıyla paylaşılan hatimde null. */
  org: { id: string; name: string } | null;
  /** Hatmin paylaşıldığı kurum grubu; kurum geneline açık hatimde null. */
  group: { id: string; name: string } | null;
};

/** Kullanıcının bağlı olduğu kurum ve grupları (kurum entegrasyonuyla gelen girişten). */
export type OrgMembership = {
  id: string;
  name: string;
  /** Kurum geneline hatim açabilir. */
  manager: boolean;
  groups: { id: string; name: string; manager: boolean }[];
};

export type ReadingPart = Pick<Claim, "round" | "juz" | "hizb">;
export type ReadingMark = ReadingPart & { read: boolean };

export function readingKey({ round, juz, hizb }: ReadingPart) {
  return `${round}-${juz}-${hizb}`;
}

export type HatimDetail = HatimSummary & { claims: Claim[]; readingMarks: ReadingMark[] };
