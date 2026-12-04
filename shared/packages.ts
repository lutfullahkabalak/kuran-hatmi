import { formatRange, juzPages } from "./quran";

// Hatim paketleri: her paket kaç parçaya bölündüğünü ve parçaların adını tanımlar.
// Parça numarası veritabanında `juz_claims.juz` sütununda tutulur (1..count, en fazla 200).

/** Hazır paketler. */
export type PresetKind = "kuran" | "cevsen" | "hizb" | "nariye";
/** `ozel`: bölümlerini hatmi açan kişinin yazdığı hatim (bölüm adları `hatims.parts` içinde). */
export type HatimKind = PresetKind | "ozel";

export type Part = {
  /** Karodaki büyük yazı, ör. "1." ya da "1–5" */
  num: string;
  /** Büyük yazının yanındaki küçük kelime, ör. "Cüz", "Sayfa" (büyük harfle) */
  numUnit: string;
  /** Listelerde ve bildirimlerde kullanılan ad, ör. "1. cüz", "Sekine", "1. parça" */
  title: string;
  /** Ayrıntı penceresindeki açıklama satırı */
  detail?: string;
  /** true ise büyük alanda numara yerine yalnızca ad yazılır (Cevşen bölümleri) */
  named?: boolean;
  /** Adın Osmanlıca yazılışı (Cevşen bölümleri); ayrıntı penceresinde adın yanında gösterilir */
  ottoman?: string;
};

export type Unit = {
  one: string; // cüz
  cap: string; // Cüz
  plural: string; // Cüzler
  acc: string; // cüzü
  gen: string; // cüzün
  poss: string; // cüzünüz
  possPl: string; // cüzleriniz
};

export type HatimPackage = {
  kind: HatimKind;
  name: string;
  summary: string;
  count: number;
  unit: Unit;
  part: (n: number) => Part;
};

/** Hayrat Neşriyat Büyük Cevşen içindekiler yazımına göre bölümler. */
export const CEVSEN_SECTIONS = [
  "Sûreler",
  "Cevşenü’l-Kebîr",
  "Evrad-ı Kudsiyye",
  "Delâilü’n-Nûr",
  "Sekine",
  "Münâcâtü’l-Kur’ân",
  "Tahmîdiye",
  "Hulâsatü’l-Hulâsa",
  "Kasîde-i Celcelûtiye",
  "Münâcâtlar",
] as const;

/**
 * Cevşen bölüm adlarının Osmanlıca yazılışı (CEVSEN_SECTIONS ile aynı sırada).
 * Kaynak: osmanlica-ceviri.abapnews.tr; sitenin “doğrulanmış kök yok” dediği Arapça
 * tamlamalar klasik yazımla düzeltildi (bkz. docs/knowledge).
 */
export const CEVSEN_OTTOMAN = [
  // Yuvarlak he: ه ile لر arasında ZWNJ (U+200C), yoksa he lâma bitişip orta biçim alır.
  "سوره\u200cلر",
  "جوشن الكبیر",
  "اوراد قدسیه",
  "دلائل النور",
  "سكینه",
  "مناجات القرآن",
  "تحمیدیه",
  "خلاصة الخلاصه",
  "قصیدهٔ جلجلوتیه",
  "مناجاتلر",
] as const;

/** Hizbü’l-Kur’ân: 148 sayfa, 5’er sayfalık parçalar, son parça 8 sayfa (28 × 5 + 8). */
const HIZB_PAGES = 148;
const HIZB_COUNT = 29;
function hizbPages(n: number) {
  const from = 5 * (n - 1) + 1;
  return { from, to: n === HIZB_COUNT ? HIZB_PAGES : from + 4 };
}

/** Salât-ı Nâriye: 4444 adet, 111’erlik bölümler, son bölüm 115 (39 × 111 + 115; sahip kararı). */
const NARIYE_TOTAL = 4444;
const NARIYE_PER = 111;
const NARIYE_COUNT = 40;
function nariyeRange(n: number) {
  const from = NARIYE_PER * (n - 1) + 1;
  return { from, to: n === NARIYE_COUNT ? NARIYE_TOTAL : from + NARIYE_PER - 1 };
}

export const PACKAGES: Record<PresetKind, HatimPackage> = {
  kuran: {
    kind: "kuran",
    name: "Kur’ân Hatmi",
    summary: "30 cüz · 604 sayfa",
    count: 30,
    unit: { one: "cüz", cap: "Cüz", plural: "Cüzler", acc: "cüzü", gen: "cüzün", poss: "cüzünüz", possPl: "cüzleriniz" },
    part: (n) => {
      const p = juzPages(n);
      return { num: `${n}.`, numUnit: "Cüz", title: `${n}. Cüz`, detail: `s. ${formatRange(p)} · ${p.to - p.from + 1} sayfa` };
    },
  },
  cevsen: {
    kind: "cevsen",
    name: "Cevşen Hatmi",
    summary: `${CEVSEN_SECTIONS.length} bölüm · Büyük Cevşen`,
    count: CEVSEN_SECTIONS.length,
    unit: {
      one: "bölüm",
      cap: "Bölüm",
      plural: "Bölümler",
      acc: "bölümü",
      gen: "bölümün",
      poss: "bölümünüz",
      possPl: "bölümleriniz",
    },
    part: (n) => ({
      num: `${n}.`,
      numUnit: "Bölüm",
      title: CEVSEN_SECTIONS[n - 1],
      named: true,
      ottoman: CEVSEN_OTTOMAN[n - 1],
    }),
  },
  hizb: {
    kind: "hizb",
    name: "Hizbü’l-Kur’ân Hatmi",
    summary: `${HIZB_COUNT} parça · ${HIZB_PAGES} sayfa`,
    count: HIZB_COUNT,
    unit: {
      one: "parça",
      cap: "Parça",
      plural: "Parçalar",
      acc: "parçayı",
      gen: "parçanın",
      poss: "parçanız",
      possPl: "parçalarınız",
    },
    part: (n) => {
      const p = hizbPages(n);
      return {
        num: formatRange(p),
        numUnit: "Sayfa",
        title: `${formatRange(p)}. sayfalar`,
        detail: `${p.to - p.from + 1} sayfa`,
      };
    },
  },
  nariye: {
    kind: "nariye",
    name: "Nâriye Hatmi",
    summary: `${NARIYE_COUNT} bölüm · ${NARIYE_TOTAL.toLocaleString("tr-TR")} Salât-ı Nâriye`,
    count: NARIYE_COUNT,
    unit: {
      one: "bölüm",
      cap: "Bölüm",
      plural: "Bölümler",
      acc: "bölümü",
      gen: "bölümün",
      poss: "bölümünüz",
      possPl: "bölümleriniz",
    },
    part: (n) => {
      const r = nariyeRange(n);
      const adet = r.to - r.from + 1;
      return {
        num: `${n}.`,
        numUnit: "Bölüm",
        title: `${n}. Bölüm`,
        detail: `${adet} adet · ${r.from.toLocaleString("tr-TR")}–${r.to.toLocaleString("tr-TR")}`,
      };
    },
  },
};

export const PACKAGE_ORDER: PresetKind[] = ["kuran", "cevsen", "hizb", "nariye"];

export function isHatimKind(v: unknown): v is HatimKind {
  return v === "kuran" || v === "cevsen" || v === "hizb" || v === "nariye" || v === "ozel";
}

/** Özel hatim sınırları (sunucu ve form aynı değerleri kullanır). */
export const CUSTOM_MIN_PARTS = 2;
export const CUSTOM_MAX_PARTS = 200;
export const CUSTOM_PART_MAX_LEN = 60;

/** Serbest metinden bölüm listesi: her satır bir bölüm, boş satırlar atlanır. */
export function parseCustomParts(text: string): string[] {
  return text
    .split("\n")
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter(Boolean);
}

export function customPackage(parts: readonly string[]): HatimPackage {
  return {
    kind: "ozel",
    name: "Özel hatim",
    summary: `${parts.length} bölüm`,
    count: parts.length,
    unit: {
      one: "bölüm",
      cap: "Bölüm",
      plural: "Bölümler",
      acc: "bölümü",
      gen: "bölümün",
      poss: "bölümünüz",
      possPl: "bölümleriniz",
    },
    part: (n) => ({ num: `${n}.`, numUnit: "Bölüm", title: parts[n - 1] ?? `${n}. Bölüm`, named: true }),
  };
}

export function packageOf(kind: string | null | undefined, parts?: readonly string[] | null): HatimPackage {
  if (kind === "ozel" && parts?.length) return customPackage(parts);
  return kind === "cevsen" || kind === "hizb" || kind === "nariye" ? PACKAGES[kind] : PACKAGES.kuran;
}
