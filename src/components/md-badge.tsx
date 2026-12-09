import type { DayType } from "@/lib/md";
import { cx } from "./ui";

/** Färg per typ av dag. Samma färger i kalendern, på Idag och i Utveckling. */
export const TYPE_COLOR: Record<DayType, string> = {
  match: "#ff3346",
  heavy: "#ff5a5f",
  compensation: "#ff9aa8",
  power: "#ff8a3d",
  extra: "#d9dde6",
  explosive: "#ffc247",
  priming: "#fff07a",
  recovery: "#5cc8ff",
  rest: "rgb(255 255 255 / 0.25)",
};

export function MdBadge({ label, type, big = false, className }: { label: string; type: DayType; big?: boolean; className?: string }) {
  const c = TYPE_COLOR[type];
  return (
    <span
      className={cx(
        "inline-flex shrink-0 items-center justify-center rounded-lg border font-display font-bold uppercase tracking-wide",
        big ? "h-10 min-w-[84px] px-3 text-2xl" : "h-6 min-w-[42px] px-1.5 text-[13px]",
        type === "rest" && "text-faint",
        className,
      )}
      style={{ borderColor: `color-mix(in srgb, ${c} 55%, transparent)`, background: `color-mix(in srgb, ${c} 16%, transparent)`, color: type === "rest" ? undefined : c }}
    >
      {label || "–"}
    </span>
  );
}

/** "Frivilligt" som liten etikett. */
export function Optional() {
  return <span className="ml-1.5 align-middle text-[11px] font-semibold uppercase tracking-[0.12em] text-faint">Frivilligt</span>;
}
