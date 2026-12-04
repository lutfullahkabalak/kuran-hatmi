import { StarMark } from "./Brand";

export function Spinner({ className = "size-5" }: { className?: string }) {
  return (
    <svg className={`${className} animate-spin [animation-duration:650ms]`} viewBox="0 0 24 24" fill="none">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.2" strokeWidth="3" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export function FullPageLoader() {
  return (
    <div className="grid min-h-dvh place-items-center text-pine">
      <div className="relative grid place-items-center">
        <span className="absolute size-24 rounded-full bg-pine/20 blur-2xl" />
        <StarMark className="size-12 animate-spin [animation-duration:3s]" />
      </div>
    </div>
  );
}
