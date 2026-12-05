import { useState, type FormEvent } from "react";
import { Navigate, useLocation, useNavigate } from "react-router";
import { AnimatePresence, motion } from "motion/react";
import type { User } from "../../shared/quran";
import { api } from "../lib/api";
import { useAuth } from "../lib/auth";
import { Logo } from "../components/Brand";
import { HayratWord } from "../components/HayratWord";
import { FullPageLoader, Spinner } from "../components/Loader";

/** phone: numara → gerekirse ad ya da şifre; email: eski e-posta hesapları */
type Mode = "phone" | "email";
type Step = "phone" | "name" | "password";
const ease = [0.23, 1, 0.32, 1] as const;

/** Kurum entegrasyonundan (/api/sso) dönen hata kodları; docs/entegrasyon.md. */
const SSO_ERRORS: Record<string, string> = {
  gecersiz: "Kurumdan gelen giriş bağlantısı geçersiz.",
  imza: "Kurumdan gelen giriş bağlantısı doğrulanamadı.",
  kurum: "Bu kurumla giriş şu anda kullanılamıyor.",
  "suresi-dolmus": "Giriş bağlantısının süresi dolmuş. Lütfen kurumunuzun uygulamasından yeniden deneyin.",
  kullanilmis: "Bu giriş bağlantısı daha önce kullanılmış. Lütfen kurumunuzun uygulamasından yeniden deneyin.",
  telefon: "Kurumunuzdaki hesabınızda geçerli bir telefon numarası yok.",
  ad: "Kurumunuzdaki hesabınızda ad bilgisi eksik.",
};

export function AuthPage() {
  const { user, ready, setUser } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mode, setMode] = useState<Mode>("phone");
  const [step, setStep] = useState<Step>("phone");
  const [phone, setPhone] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(() => {
    const code = new URLSearchParams(location.search).get("sso_hata");
    return code ? (SSO_ERRORS[code] ?? SSO_ERRORS.gecersiz) : null;
  });
  const [busy, setBusy] = useState(false);

  if (!ready) return <FullPageLoader />;
  if (user) return <Navigate to="/" replace />;

  function done(u: User) {
    setUser(u);
    const from = (location.state as { from?: string } | null)?.from;
    navigate(from && from !== "/giris" ? from : "/", { replace: true });
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      if (mode === "email") {
        done((await api.login(email, password)).user);
        return;
      }
      const res = await api.phoneLogin(phone, {
        name: step === "name" ? name : undefined,
        password: step === "password" ? password : undefined,
      });
      if (res.user) done(res.user);
      else if (res.need) setStep(res.need);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function switchMode(m: Mode) {
    setMode(m);
    setStep("phone");
    setPassword("");
    setError(null);
  }

  const heading =
    mode === "email" ? "E-posta ile giriş" : step === "name" ? "Hoş geldiniz" : step === "password" ? "Şifrenizi girin" : "Giriş";
  const submitLabel = mode === "email" || step === "password" ? "Giriş yap" : step === "name" ? "Devam et" : "Devam et";

  return (
    <div className="grid min-h-dvh grid-cols-1 content-start gap-3 p-3 lg:grid-cols-[1.2fr_1fr] lg:content-stretch">
      {/* Sahne */}
      <section className="relative isolate flex min-h-[150px] flex-col justify-between overflow-hidden rounded-[36px] bg-pine px-6 pt-6 pb-6 text-white lg:p-12">
        {/* Ana sayfadaki القرآن gibi soluk filigran */}
        <motion.span
          aria-hidden
          className="pointer-events-none absolute top-[56%] -right-3 -translate-y-1/2 text-[120px] leading-none text-white/[0.08] sm:text-[140px] lg:top-[38%] lg:-right-8 lg:text-[340px]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 1.2, delay: 0.2, ease }}
        >
          <HayratWord word="iqra" height="1em" decorative />
        </motion.span>
        <div className="rise relative z-10">
          <Logo light />
        </div>
        <h1 className="sr-only">Hatim — giriş</h1>

        <motion.div
          className="relative hidden h-12 gap-1.5 lg:flex"
          initial="hidden"
          animate="show"
          variants={{ show: { transition: { staggerChildren: 0.035, delayChildren: 1 } } }}
        >
          {Array.from({ length: 30 }, (_, i) => (
            <motion.span
              key={i}
              className={`flex-1 rounded-[8px] ${i < 12 ? "bg-moss" : i < 19 ? "bg-sand" : i < 23 ? "bg-white/70" : "bg-white/15"}`}
              variants={{ hidden: { opacity: 0, scaleY: 0 }, show: { opacity: 1, scaleY: 1 } }}
              transition={{ duration: 0.5, ease }}
            />
          ))}
        </motion.div>
      </section>

      {/* Form */}
      <section className="relative flex items-start justify-center px-1 pt-4 pb-10 lg:items-center lg:px-10 lg:pb-0">
        <motion.div
          className="card w-full max-w-[420px] p-6 sm:p-8"
          initial={{ opacity: 0, y: 30, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.8, delay: 0.3, ease }}
        >
          <p className="inline-flex items-center gap-2 rounded-full bg-stone px-3 py-1 text-[12px] font-semibold text-ink/70">Bismillah</p>
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.h2
              key={heading}
              className="mt-4 font-display text-[36px] leading-none font-semibold tracking-[-0.03em]"
              initial={{ opacity: 0, y: 8, filter: "blur(6px)" }}
              animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
              exit={{ opacity: 0, y: -8, filter: "blur(6px)" }}
              transition={{ duration: 0.3, ease }}
            >
              {heading}
            </motion.h2>
          </AnimatePresence>
          <p className="mt-3 text-[14px] text-ink/55">
            {mode === "email"
              ? "Daha önce e-posta ile açılmış hesabınız varsa buradan girin; ardından hesabınıza telefon ekleyebilirsiniz."
              : step === "name"
                ? "Bu numarayla ilk kez giriyorsunuz. Adınızı yazın, hesabınız açılsın."
                : step === "password"
                  ? "Bu hesaba şifre konmuş."
                  : "Telefon numaranızı yazın, şifre gerekmez."}
          </p>

          <form onSubmit={onSubmit} className="mt-6 flex flex-col gap-3.5">
            {mode === "phone" ? (
              <>
                <Field label="Telefon numarası">
                  <div className="relative">
                    <input
                      className="field disabled:text-ink/60"
                      type="tel"
                      inputMode="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      autoComplete="tel"
                      placeholder="05xx xxx xx xx"
                      disabled={step !== "phone"}
                      required
                    />
                    {step !== "phone" && (
                      <button
                        type="button"
                        onClick={() => switchMode("phone")}
                        className="absolute top-1/2 right-2 -translate-y-1/2 rounded-xl px-2.5 py-1.5 text-[13px] font-semibold text-pine hover:bg-pine/10"
                      >
                        Değiştir
                      </button>
                    )}
                  </div>
                </Field>
                <AnimatePresence initial={false}>
                  {step === "name" && (
                    <Reveal key="name">
                      <Field label="Ad Soyad">
                        <input
                          className="field"
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          autoComplete="name"
                          placeholder="Ahmet Yılmaz"
                          autoFocus
                          required
                        />
                      </Field>
                    </Reveal>
                  )}
                  {step === "password" && (
                    <Reveal key="password">
                      <Field label="Şifre">
                        <input
                          className="field"
                          type="password"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          autoComplete="current-password"
                          autoFocus
                          required
                        />
                      </Field>
                    </Reveal>
                  )}
                </AnimatePresence>
              </>
            ) : (
              <>
                <Field label="E-posta">
                  <input
                    className="field"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    autoComplete="email"
                    placeholder="ornek@eposta.com"
                    required
                  />
                </Field>
                <Field label="Şifre">
                  <input
                    className="field"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="current-password"
                    required
                  />
                </Field>
              </>
            )}

            <AnimatePresence>
              {error && (
                <motion.p
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="rounded-2xl bg-clay/10 px-4 py-3 text-sm font-semibold text-clay"
                  role="alert"
                >
                  {error}
                </motion.p>
              )}
            </AnimatePresence>

            <button type="submit" disabled={busy} className="btn btn-primary mt-3 h-13 w-full text-base">
              {busy ? <Spinner /> : submitLabel}
            </button>
          </form>

          <button
            type="button"
            onClick={() => switchMode(mode === "phone" ? "email" : "phone")}
            className="mt-5 w-full rounded-xl py-2 text-center text-[13px] font-semibold text-ink/50 transition-colors hover:text-ink"
          >
            {mode === "phone" ? "E-posta ile açılmış eski hesabım var" : "Telefon numarasıyla giriş yap"}
          </button>
        </motion.div>
      </section>
    </div>
  );
}

function Reveal({ children }: { children: React.ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: "auto" }}
      exit={{ opacity: 0, height: 0 }}
      transition={{ duration: 0.3, ease }}
      className="-m-1 overflow-hidden p-1"
    >
      {children}
    </motion.div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[13px] font-semibold text-ink/60">{label}</span>
      {children}
    </label>
  );
}
