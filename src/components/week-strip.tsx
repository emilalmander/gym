import Link from "next/link";
import type { MdDay } from "@/lib/md";
import { MdBadge } from "./md-badge";
import { cx } from "./ui";

const WD = ["Mån", "Tis", "Ons", "Tor", "Fre", "Lör", "Sön"];

/** Veckans sju dagar med MD-etikett. Prick = planträning (fylld = tuff). */
export function WeekStrip({ week, selected, today }: { week: MdDay[]; selected?: string; today: string }) {
  return (
    <nav aria-label="Veckan" className="grid grid-cols-7 gap-1.5">
      {week.map((d, i) => (
        <Link
          key={d.date}
          href={d.date === today ? "/idag" : `/idag?dag=${d.date}`}
          aria-current={d.date === selected ? "date" : undefined}
          className={cx(
            "flex flex-col items-center gap-1 rounded-2xl border py-2 transition",
            d.date === selected ? "border-red/60 bg-red-soft" : "border-line bg-surface/50 hover:border-line-strong",
          )}
        >
          <span className="text-[11px] font-semibold uppercase text-faint">{WD[i]}</span>
          <span className={cx("text-base font-bold", d.date === today && "text-red")}>{Number(d.date.slice(8))}</span>
          <MdBadge label={d.label} type={d.type} className="!min-w-0 !px-1 !text-[11px]" />
          <span aria-hidden className={cx("h-1 w-1 rounded-full", d.field ? (d.field === "hard" ? "bg-text" : "bg-faint") : "bg-transparent")} />
        </Link>
      ))}
    </nav>
  );
}
