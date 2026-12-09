import { cx } from "./ui";

/** GAMEPLAN GYM-logotyp: en skivstång med en pil uppåt. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={cx("h-7 w-7", className)}>
      <rect width="32" height="32" rx="9" fill="#ff3346" />
      <path d="M6 20h20" stroke="#14040a" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M9 16v8M23 16v8" stroke="#14040a" strokeWidth="3.2" strokeLinecap="round" />
      <path d="M16 15V6m0 0-3.2 3.2M16 6l3.2 3.2" fill="none" stroke="#14040a" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cx("inline-flex items-center gap-2", className)}>
      <LogoMark />
      <span className="font-display text-xl font-extrabold uppercase tracking-[0.08em]">
        Gameplan <span className="text-red">Gym</span>
      </span>
    </span>
  );
}
