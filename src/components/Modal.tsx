import { useEffect, useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useDragControls } from "motion/react";

export function useMediaQuery(query: string) {
  return useSyncExternalStore(
    (cb) => {
      const mql = window.matchMedia(query);
      mql.addEventListener("change", cb);
      return () => mql.removeEventListener("change", cb);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

type Props = {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  labelledBy?: string;
  className?: string;
};

/**
 * Masaüstünde ortada ölçeklenerek açılan diyalog, mobilde alttan kayan sayfa (sheet).
 */
export function Modal({ open, onClose, children, labelledBy, className = "" }: Props) {
  const isDesktop = useMediaQuery("(min-width: 640px)");
  // Sürükleme yalnızca tutamaktan başlar: tüm sayfaya drag="y" verilince Motion
  // `touch-action: pan-x` koyar ve mobilde içerik dikey kaydırılamaz.
  const dragControls = useDragControls();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6">
          <motion.div
            className="absolute inset-0 bg-ink/40 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.18 } }}
            transition={{ duration: 0.25, ease: "easeOut" }}
            onClick={onClose}
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby={labelledBy}
            className={`relative max-h-[92dvh] w-full overflow-y-auto overscroll-contain rounded-t-[32px] bg-white shadow-[0_40px_100px_-20px_rgb(22_19_29/0.5)] sm:max-w-lg sm:rounded-[32px] ${className}`}
            initial={isDesktop ? { opacity: 0, scale: 0.96, y: 8 } : { y: "100%" }}
            animate={isDesktop ? { opacity: 1, scale: 1, y: 0 } : { y: 0 }}
            exit={
              isDesktop
                ? { opacity: 0, scale: 0.98, transition: { duration: 0.15, ease: [0.23, 1, 0.32, 1] } }
                : { y: "100%", transition: { duration: 0.24, ease: [0.32, 0.72, 0, 1] } }
            }
            transition={
              isDesktop ? { duration: 0.28, ease: [0.23, 1, 0.32, 1] } : { duration: 0.42, ease: [0.32, 0.72, 0, 1] }
            }
            drag={isDesktop ? false : "y"}
            dragListener={false}
            dragControls={dragControls}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0.05, bottom: 0.6 }}
            onDragEnd={(_, info) => {
              if (info.offset.y > 120 || info.velocity.y > 500) onClose();
            }}
          >
            {!isDesktop && (
              <div
                className="sticky top-0 z-10 flex cursor-grab touch-none justify-center pt-2.5 pb-1"
                onPointerDown={(e) => dragControls.start(e)}
              >
                <span className="h-1.5 w-10 rounded-full bg-ink/15" />
              </div>
            )}
            <div className="pb-[max(env(safe-area-inset-bottom),0px)]">{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
