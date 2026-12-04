import { arabicNumber } from "../lib/format";

/**
 * Hayrat Neşriyat mushafından (Ahmed Hüsrev Altınbaşak hattı) kesilmiş kelimeler.
 * Görsel maske olarak kullanılır; rengi `currentColor`dan, boyu yazı boyutundan (em) alır.
 * Kaynak: kuran.hayrat.com.tr/Sayfalar — اقرأ s. 597 (Alak 1), القرآن s. 547 (Haşr 21),
 * صَدَقَ اللّٰهُ الْعَظِيمُ s. 605 (hatim duasının başı),
 * الْجُزْء = “الْجُ” s. 590 (Bürûc 17, الْجُنُودِ) + “زْء” s. 263 (Hicr 44, جُزْءٌ; tenvin çıkarıldı).
 */
const WORDS = {
  iqra: { src: "/hayrat/iqra.png", label: "اقرأ", ratio: 554 / 628 },
  quran: { src: "/hayrat/quran.png", label: "القرآن", ratio: 788 / 614 },
  sadak: { src: "/hayrat/sadak.png", label: "صدق الله العظيم", ratio: 1600 / 318 },
  eljuz: { src: "/hayrat/eljuz.png", label: "الجزء", ratio: 588 / 633 },
} as const;

export function HayratWord({
  word,
  height = "1em",
  decorative = false,
}: {
  word: keyof typeof WORDS;
  height?: string;
  decorative?: boolean;
}) {
  const w = WORDS[word];
  const mask = `url(${w.src}) center / contain no-repeat`;
  return (
    <span
      role={decorative ? undefined : "img"}
      aria-label={decorative ? undefined : w.label}
      aria-hidden={decorative || undefined}
      lang="ar"
      className="inline-block bg-current align-middle"
      style={{ height, aspectRatio: String(w.ratio), mask, WebkitMask: mask }}
    />
  );
}

/** Rozetin dış çizgisi: 8 yuvarlak dilimli çiçek (Hayrat mushafındaki âyet durağı biçimi). */
const ROSETTE_OUTER = (() => {
  const pts: string[] = [];
  for (let i = 0; i < 160; i++) {
    const t = (i / 160) * Math.PI * 2;
    const r = 14.6 + 3.4 * Math.pow(Math.abs(Math.cos(4 * t)), 0.55);
    pts.push(`${(r * Math.sin(t)).toFixed(2)},${(-r * Math.cos(t)).toFixed(2)}`);
  }
  return `M${pts.join("L")}Z`;
})();

/**
 * Hayrat mushafındaki âyet durağı rozetinin çizimi: dilimli halka dolu, içi boş, rakam ortada.
 * Rengi `currentColor`dan aldığı için her zeminde sayfanın yazı rengiyle uyumlu ve keskin görünür.
 */
export function AyahRosette({ n, className = "size-[38px]" }: { n: number; className?: string }) {
  const digits = arabicNumber(n);
  return (
    <svg viewBox="-20 -20 40 40" className={`inline-block shrink-0 ${className}`} aria-hidden>
      <path d={`${ROSETTE_OUTER} M0,-12.6 A12.6,12.6 0 1 0 0,12.6 A12.6,12.6 0 1 0 0,-12.6 Z`} fill="currentColor" fillRule="evenodd" />
      <circle r="11.2" fill="none" stroke="currentColor" strokeWidth="0.7" opacity="0.6" />
      <text
        x="0"
        y={digits.length > 1 ? 5.2 : 6}
        textAnchor="middle"
        fill="currentColor"
        style={{ fontFamily: "var(--font-arabic)", fontSize: digits.length > 1 ? 14.5 : 17, fontWeight: 700 }}
      >
        {digits}
      </text>
    </svg>
  );
}
