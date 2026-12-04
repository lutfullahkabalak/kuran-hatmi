import { useState, useRef, useEffect } from "react";
import { Link, Outlet, useNavigate } from "react-router";
import { AnimatePresence, motion } from "motion/react";
import { useAuth } from "../lib/auth";
import { Avatar, Logo } from "./Brand";
import { firstName } from "../lib/format";
import { formatPhone } from "../../shared/phone";
import { AccountModal } from "./AccountModal";
import { InstallApp } from "./InstallApp";

export function Layout() {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-40 pt-[env(safe-area-inset-top)]">
        <div className="absolute inset-0 bg-paper/70 backdrop-blur-xl [mask-image:linear-gradient(to_bottom,black_65%,transparent)]" />
        <div className="relative mx-auto flex h-[76px] max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link to="/" className="press rounded-2xl">
            <Logo />
          </Link>
          <UserMenu />
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-10 sm:px-6">
        <Outlet />
      </main>
      <footer>
        <InstallApp />
      </footer>
    </div>
  );
}

function UserMenu() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [account, setAccount] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!user) return null;
  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        className="btn btn-soft h-11 gap-2.5 py-1 pr-4 pl-1.5 text-sm"
        aria-expanded={open}
      >
        <Avatar id={user.id} name={user.name} size={32} ring={false} />
        <span className="max-w-[9rem] truncate">{firstName(user.name)}</span>
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: -6, filter: "blur(4px)" }}
            animate={{ opacity: 1, scale: 1, y: 0, filter: "blur(0px)" }}
            exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.12 } }}
            transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
            style={{ transformOrigin: "top right" }}
            className="card absolute right-0 z-30 mt-2 w-64 rounded-3xl! p-1.5"
          >
            <div className="flex items-center gap-3 px-3 py-3">
              <Avatar id={user.id} name={user.name} size={38} ring={false} />
              <div className="min-w-0">
                <div className="truncate text-sm font-semibold">{user.name}</div>
                <div className="truncate text-xs text-ink/45">
                  {user.phone ? formatPhone(user.phone) : user.email}
                </div>
              </div>
            </div>
            <div className="mx-2 h-px bg-ink/8" />
            <button
              onClick={() => {
                setOpen(false);
                setAccount(true);
              }}
              className="mt-1 flex w-full items-center justify-between rounded-2xl px-3 py-2.5 text-left text-sm font-medium transition-colors hover:bg-ink/5"
            >
              {user.hasPassword ? "Hesap ve şifre" : "Şifre koy"}
              {!user.phone && <span className="rounded-full bg-sand px-2 py-0.5 text-[11px] font-bold">Telefon ekle</span>}
            </button>
            <button
              onClick={async () => {
                await logout();
                navigate("/giris");
              }}
              className="mt-1 w-full rounded-2xl px-3 py-2.5 text-left text-sm font-medium text-clay transition-colors hover:bg-clay/10"
            >
              Çıkış yap
            </button>
          </motion.div>
        )}
      </AnimatePresence>
      <AccountModal open={account} onClose={() => setAccount(false)} />
    </div>
  );
}
