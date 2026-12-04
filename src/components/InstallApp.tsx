import { useState, useSyncExternalStore, type ReactNode } from "react";
import { Modal } from "./Modal";
import { StarMark } from "./Brand";

type Platform = "ios" | "android" | "desktop";

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

// Chrome/Edge/Android, yüklemeye uygun sayfada bu olayı bir kez, erken atar:
// bileşen açılmadan önce yakalamak için modül düzeyinde dinlenir.
let deferred: InstallPromptEvent | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferred = e as InstallPromptEvent;
    emit();
  });
  window.addEventListener("appinstalled", () => {
    deferred = null;
    emit();
  });
}
function useInstallPrompt() {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => deferred,
    () => null,
  );
}

function detectPlatform(): Platform {
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return "ios";
  if (/Android/.test(ua)) return "android";
  return "desktop";
}

function isStandalone() {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

/** Sayfanın en altındaki “Uygulamayı indir” butonu ve ana ekrana ekleme tarifi. */
export function InstallApp() {
  const [open, setOpen] = useState(false);
  // Ana ekrandan açılmışsa zaten yüklü: buton gösterilmez.
  if (typeof window !== "undefined" && isStandalone()) return null;
  return (
    <>
      <div className="flex justify-center pt-4 pb-[max(env(safe-area-inset-bottom),1.5rem)]">
        <button onClick={() => setOpen(true)} className="btn btn-soft h-12 gap-2.5 pr-5 pl-2">
          <span className="grid size-8 place-items-center rounded-[10px] bg-pine text-sand">
            <StarMark className="size-5" />
          </span>
          Uygulamayı indir
        </button>
      </div>
      <Modal open={open} onClose={() => setOpen(false)} labelledBy="install-title">
        {open && <Content onClose={() => setOpen(false)} />}
      </Modal>
    </>
  );
}

const TABS: { id: Platform; label: string }[] = [
  { id: "ios", label: "iPhone" },
  { id: "android", label: "Android" },
  { id: "desktop", label: "Bilgisayar" },
];

function Content({ onClose }: { onClose: () => void }) {
  const [platform, setPlatform] = useState<Platform>(detectPlatform);
  const prompt = useInstallPrompt();

  async function install() {
    if (!prompt) return;
    await prompt.prompt();
    const { outcome } = await prompt.userChoice;
    deferred = null;
    emit();
    if (outcome === "accepted") onClose();
  }

  return (
    <div className="p-6 sm:p-8">
      <div className="flex items-center gap-4">
        <span className="relative grid size-16 shrink-0 place-items-center rounded-[20px] bg-pine text-sand">
          <StarMark className="size-10" />
          <span className="absolute size-3 rounded-full bg-pine" />
        </span>
        <div>
          <h2 id="install-title" className="font-display text-[26px] leading-tight font-semibold tracking-[-0.03em]">
            Ana ekrana ekleyin
          </h2>
          <p className="mt-1 text-[14px] text-ink/55">Hatim, telefonunuzda uygulama gibi açılsın.</p>
        </div>
      </div>

      {prompt && (
        <button onClick={install} className="btn btn-primary mt-6 h-12 w-full">
          Hemen yükle
        </button>
      )}

      <div role="tablist" className="mt-6 grid grid-cols-3 gap-1 rounded-full bg-paper p-1">
        {TABS.map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={platform === t.id}
            onClick={() => setPlatform(t.id)}
            className={`h-10 rounded-full text-[14px] font-semibold transition-colors ${
              platform === t.id ? "bg-white text-ink shadow-[0_1px_3px_rgb(22_19_29/0.12)]" : "text-ink/50"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <ol className="mt-5 space-y-3">
        {platform === "ios" && (
          <>
            <Step n={1}>
              Bu sayfayı <b>Safari</b>’de açın.
            </Step>
            <Step n={2}>
              Alttaki <b>Paylaş</b> düğmesine dokunun <ShareIcon />
            </Step>
            <Step n={3}>
              Listeyi kaydırıp <b>Ana Ekrana Ekle</b>’yi seçin <PlusSquareIcon />
            </Step>
            <Step n={4}>
              Sağ üstteki <b>Ekle</b>’ye dokunun.
            </Step>
          </>
        )}
        {platform === "android" && (
          <>
            <Step n={1}>
              Bu sayfayı <b>Chrome</b>’da açın.
            </Step>
            <Step n={2}>
              Sağ üstteki <b>⋮</b> menüsüne dokunun.
            </Step>
            <Step n={3}>
              <b>Ana ekrana ekle</b> ya da <b>Uygulamayı yükle</b>’yi seçin.
            </Step>
            <Step n={4}>
              <b>Yükle</b>’ye dokunun.
            </Step>
          </>
        )}
        {platform === "desktop" && (
          <>
            <Step n={1}>
              Bu sayfayı <b>Chrome</b> ya da <b>Edge</b>’de açın.
            </Step>
            <Step n={2}>
              Adres çubuğunun sağındaki <b>yükle</b> simgesine tıklayın <InstallIcon />
            </Step>
            <Step n={3}>
              <b>Yükle</b>’ye tıklayın.
            </Step>
          </>
        )}
      </ol>

      <p className="mt-5 text-[13px] text-ink/50">
        Ana ekranda <b className="text-ink/70">Hatim</b> simgesi belirir; dokununca tarayıcı çubukları olmadan açılır.
      </p>

      <button onClick={onClose} className="btn btn-soft mt-6 h-12 w-full">
        Tamam
      </button>
    </div>
  );
}

function Step({ n, children }: { n: number; children: ReactNode }) {
  return (
    <li className="flex items-center gap-3 rounded-2xl bg-paper px-4 py-3.5 text-[15px] leading-snug">
      <span className="grid size-7 shrink-0 place-items-center rounded-full bg-pine text-[13px] font-bold text-white">
        {n}
      </span>
      <span>{children}</span>
    </li>
  );
}

const iconCls = "ml-1 inline-block size-5 align-[-4px] text-[#007aff]";

function ShareIcon() {
  return (
    <svg viewBox="0 0 24 24" className={iconCls} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M12 3v12M8 7l4-4 4 4" />
      <path d="M8 10H6.5A1.5 1.5 0 0 0 5 11.5v8A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5v-8a1.5 1.5 0 0 0-1.5-1.5H16" />
    </svg>
  );
}

function PlusSquareIcon() {
  return (
    <svg viewBox="0 0 24 24" className="ml-1 inline-block size-5 align-[-4px] text-ink/70" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
      <rect x="4" y="4" width="16" height="16" rx="4" />
      <path d="M12 8.5v7M8.5 12h7" />
    </svg>
  );
}

function InstallIcon() {
  return (
    <svg viewBox="0 0 24 24" className="ml-1 inline-block size-5 align-[-4px] text-ink/70" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <rect x="3" y="4" width="18" height="13" rx="2" />
      <path d="M12 7.5v6M9.5 11l2.5 2.5 2.5-2.5M8 20h8" />
    </svg>
  );
}
