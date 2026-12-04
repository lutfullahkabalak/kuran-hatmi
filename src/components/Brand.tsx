import { initials, userHue } from "../lib/format";

/** Sekiz köşeli yıldız: dolu, yuvarlak köşeli. */
export function StarMark({ className = "size-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden>
      <g fill="currentColor">
        <rect x="9" y="9" width="22" height="22" rx="3.5" />
        <rect
          x="9"
          y="9"
          width="22"
          height="22"
          rx="3.5"
          transform="rotate(45 20 20)"
        />
      </g>
    </svg>
  );
}

export function Logo({ light = false }: { light?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <span
        className={`relative grid size-10 place-items-center rounded-[14px] ${
          light ? "bg-white/10 text-sand" : "bg-pine text-sand"
        }`}
      >
        <StarMark className="size-6" />
        <span className={`absolute size-2 rounded-full ${light ? "bg-pine" : "bg-pine"}`} />
      </span>
      <span
        className={`font-display text-[24px] font-semibold tracking-[-0.03em] ${light ? "text-white" : "text-ink"}`}
      >
        Hatim
      </span>
    </span>
  );
}

export function Avatar({
  id,
  name,
  size = 28,
  ring = true,
}: {
  id: string;
  name: string;
  size?: number;
  ring?: boolean;
}) {
  const hue = userHue(id);
  return (
    <span
      title={name}
      className={`inline-grid shrink-0 place-items-center rounded-full font-bold text-ink ${ring ? "ring-2 ring-white" : ""}`}
      style={{
        width: size,
        height: size,
        fontSize: size * 0.38,
        background: `oklch(0.86 0.045 ${hue})`,
      }}
    >
      {initials(name)}
    </span>
  );
}

/** Sabit ortam: yalnızca ince kâğıt taneciği. */
export function Ambient() {
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
    >
      <div
        className="absolute inset-0 opacity-[0.35] mix-blend-multiply"
        style={{
          backgroundImage:
            "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 0.5 0 0 0 0 0.5 0 0 0 0 0.5 0 0 0 0.08 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")",
        }}
      />
    </div>
  );
}

