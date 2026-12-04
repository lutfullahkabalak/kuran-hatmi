import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { formatPhone } from "../../shared/phone";
import { api } from "../lib/api";
import { useAuth } from "../lib/auth";
import { Spinner } from "./Loader";
import { Modal } from "./Modal";

/** Hesap ayarları: isteğe bağlı şifre ve (eski e-posta hesapları için) telefon numarası. */
export function AccountModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Modal open={open} onClose={onClose} labelledBy="account-title">
      {open && <Content onClose={onClose} />}
    </Modal>
  );
}

function Content({ onClose }: { onClose: () => void }) {
  const { user, setUser } = useAuth();
  const [current, setCurrent] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState<null | "password" | "remove" | "phone">(null);
  if (!user) return null;

  async function run(kind: "password" | "remove" | "phone", fn: () => Promise<{ user: typeof user }>, ok: string) {
    setBusy(kind);
    try {
      const r = await fn();
      setUser(r.user);
      setCurrent("");
      setPassword("");
      setPhone("");
      toast.success(ok);
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusy(null);
    }
  }

  function onPassword(e: FormEvent) {
    e.preventDefault();
    run("password", () => api.setPassword({ password, current: user!.hasPassword ? current : undefined }), user!.hasPassword ? "Şifreniz değiştirildi." : "Şifreniz kondu. Artık bu numarayla şifreyle girilecek.");
  }

  return (
    <div className="p-6 sm:p-8">
      <h2 id="account-title" className="font-display text-[28px] leading-none font-semibold tracking-[-0.03em]">
        Hesabım
      </h2>
      <p className="mt-2 text-[14px] text-ink/55">
        {user.name}
        {user.phone ? ` · ${formatPhone(user.phone)}` : user.email ? ` · ${user.email}` : ""}
      </p>

      {!user.phone && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            run("phone", () => api.linkPhone(phone), "Telefon numaranız eklendi.");
          }}
          className="mt-6 rounded-2xl bg-paper p-4"
        >
          <h3 className="text-[15px] font-bold">Telefon numarası ekleyin</h3>
          <p className="mt-1 text-[13px] text-ink/55">Bundan sonra e-posta yerine numaranızla girebilirsiniz.</p>
          <div className="mt-3 flex gap-2">
            <input
              className="field"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="05xx xxx xx xx"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              required
            />
            <button type="submit" disabled={busy !== null} className="btn btn-primary h-12 shrink-0">
              {busy === "phone" ? <Spinner /> : "Ekle"}
            </button>
          </div>
        </form>
      )}

      <form onSubmit={onPassword} className="mt-6 rounded-2xl bg-paper p-4">
        <h3 className="text-[15px] font-bold">{user.hasPassword ? "Şifreyi değiştir" : "Şifre koy"}</h3>
        <p className="mt-1 text-[13px] text-ink/55">
          {user.hasPassword
            ? "Hesabınız şifreli; girişte numaranızla birlikte şifre istenir."
            : "Şu an numaranızı bilen herkes hesabınıza girebilir. Şifre koyarsanız girişte şifre de istenir ve diğer cihazlardaki oturumlar kapanır."}
        </p>
        <div className="mt-3 flex flex-col gap-2">
          {user.hasPassword && (
            <input
              className="field"
              type="password"
              autoComplete="current-password"
              placeholder="Mevcut şifre"
              value={current}
              onChange={(e) => setCurrent(e.target.value)}
              required
            />
          )}
          <input
            className="field"
            type="password"
            autoComplete="new-password"
            placeholder="Yeni şifre (en az 6 karakter)"
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          <button type="submit" disabled={busy !== null} className="btn btn-primary h-12 w-full">
            {busy === "password" ? <Spinner /> : user.hasPassword ? "Şifreyi değiştir" : "Şifreyi kaydet"}
          </button>
        </div>
        {user.hasPassword && user.phone && (
          <button
            type="button"
            disabled={busy !== null || !current}
            onClick={() => run("remove", () => api.setPassword({ current, remove: true }), "Şifre kaldırıldı.")}
            className="mt-2 w-full rounded-xl py-2 text-center text-[13px] font-semibold text-ink/50 transition-colors hover:text-clay disabled:opacity-40"
          >
            {busy === "remove" ? <Spinner /> : "Şifreyi kaldır (mevcut şifreyi yazın)"}
          </button>
        )}
      </form>

      <button type="button" onClick={onClose} className="btn btn-ghost mt-5 w-full">
        Kapat
      </button>
    </div>
  );
}
