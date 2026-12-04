import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { StarMark } from "./Brand";
import { HayratWord } from "./HayratWord";
import type { HatimPackage } from "../../shared/packages";

type Burst = { id: number; x: number; y: number; color: "sand" | "moss" };
let listeners: ((b: Burst) => void)[] = [];
let seq = 0;

/** Ekranın verilen noktasından ışık tanecikleri saçar. */
export function burst(x: number, y: number, color: Burst["color"] = "sand") {
  const b = { id: ++seq, x, y, color };
  listeners.forEach((l) => l(b));
}

export function burstFrom(el: Element | null, color: Burst["color"] = "sand") {
  if (!el) return burst(window.innerWidth / 2, window.innerHeight / 2, color);
  const r = el.getBoundingClientRect();
  burst(r.left + r.width / 2, r.top + r.height / 2, color);
}

export function BurstLayer() {
  const [bursts, setBursts] = useState<Burst[]>([]);
  const reduce = useReducedMotion();
  useEffect(() => {
    const l = (b: Burst) => {
      setBursts((all) => [...all, b]);
      setTimeout(() => setBursts((all) => all.filter((x) => x.id !== b.id)), 1400);
    };
    listeners.push(l);
    return () => {
      listeners = listeners.filter((x) => x !== l);
    };
  }, []);
  if (reduce) return null;
  return createPortal(
    <div aria-hidden className="pointer-events-none fixed inset-0 z-[70]">
      {bursts.map((b) => (
        <Particles key={b.id} burst={b} />
      ))}
    </div>,
    document.body,
  );
}

const CONFETTI = ["#961e48", "#f8ee9e", "#9ef7c9", "#9cb09e"];

function Particles({ burst: b }: { burst: Burst }) {
  const [parts] = useState(() =>
    Array.from({ length: 14 }, (_, i) => {
      const angle = (i / 14) * Math.PI * 2 + Math.random() * 0.4;
      const dist = 50 + Math.random() * 60;
      return {
        dx: Math.cos(angle) * dist,
        dy: Math.sin(angle) * dist,
        size: 7 + Math.random() * 8,
        shape: i % 3,
        rot: Math.random() * 360,
        delay: Math.random() * 0.08,
        color: CONFETTI[i % CONFETTI.length],
      };
    }),
  );
  const ring = b.color === "sand" ? "#f8ee9e" : "#9ef7c9";
  return (
    <>
      <motion.span
        className="absolute rounded-full"
        style={{ left: b.x - 40, top: b.y - 40, width: 80, height: 80, background: ring }}
        initial={{ scale: 0.2, opacity: 0.5 }}
        animate={{ scale: 2, opacity: 0 }}
        transition={{ duration: 0.7, ease: [0.23, 1, 0.32, 1] }}
      />
      {parts.map((p, i) => (
        <motion.span
          key={i}
          className="absolute"
          style={{ left: b.x, top: b.y, color: p.color }}
          initial={{ x: 0, y: 0, scale: 0.4, opacity: 1, rotate: 0 }}
          animate={{
            x: p.dx,
            y: [0, p.dy * 0.9, p.dy + 60],
            scale: [0.4, 1, 0.7],
            opacity: [1, 1, 0],
            rotate: p.rot,
          }}
          transition={{ duration: 1.15, delay: p.delay, ease: [0.23, 1, 0.32, 1] }}
        >
          {p.shape === 0 ? (
            <StarMark className="size-4 -translate-1/2" />
          ) : (
            <span
              className={`block -translate-1/2 ${p.shape === 1 ? "rounded-full" : "rounded-[3px]"}`}
              style={{ width: p.size, height: p.shape === 1 ? p.size : p.size * 0.55, background: p.color }}
            />
          )}
        </motion.span>
      ))}
    </>
  );
}

/** Hatim bittiğinde tam ekran kutlama. */
export function HatimComplete({
  open,
  title,
  pkg,
  onClose,
}: {
  open: boolean;
  title: string;
  pkg: HatimPackage;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="Hatim tamamlandı"
          className="fixed inset-0 z-[60] grid place-items-center overflow-hidden bg-pine px-6 text-white"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.3 } }}
          onClick={onClose}
        >
          {Array.from({ length: 30 }, (_, i) => {
            const a = (i / 30) * Math.PI * 2;
            const r = 38 + (i % 3) * 6;
            return (
              <motion.span
                key={i}
                aria-hidden
                className="absolute size-[3vmin] rounded-[0.5vmin]"
                style={{ background: i % 2 ? "rgb(248 238 158 / 0.25)" : "rgb(158 247 201 / 0.2)" }}
                initial={{ x: 0, y: 0, scale: 0, rotate: 0 }}
                animate={{ x: `${Math.cos(a) * r}vmin`, y: `${Math.sin(a) * r}vmin`, scale: 1, rotate: 45 }}
                transition={{ duration: 1.6, ease: [0.23, 1, 0.32, 1], delay: 0.1 + i * 0.03 }}
              />
            );
          })}
          <div className="relative text-center">
            <motion.p
              className="text-[60px] leading-none text-sand sm:text-[96px]"
              initial={{ opacity: 0, y: 20, filter: "blur(12px)" }}
              animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
              transition={{ duration: 1.2, delay: 0.3, ease: [0.23, 1, 0.32, 1] }}
            >
              <HayratWord word="sadak" height="1em" />
            </motion.p>
            <motion.h2
              className="mt-8 font-display text-[52px] leading-[0.9] font-semibold tracking-[-0.03em] sm:text-[88px]"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.9, delay: 0.8, ease: [0.23, 1, 0.32, 1] }}
            >
              Hatim tamamlandı
            </motion.h2>
            <motion.p
              className="mx-auto mt-5 max-w-sm text-white/80"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.8, delay: 1.2 }}
            >
              “{title}” — {pkg.count} {pkg.unit.gen} tamamı okundu. Allah kabul etsin, emeği geçen herkesten razı olsun.
            </motion.p>
            <motion.button
              className="btn btn-moss pointer-events-auto mt-8 h-13 px-8 text-base"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 1.6 }}
              onClick={onClose}
            >
              Âmin
            </motion.button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
