import Link from "next/link";
import { Elapsed } from "@/components/active-workout-bar";
import { MdBadge } from "@/components/md-badge";
import { Card, buttonClass } from "@/components/ui";
import type { ActiveSummary } from "@/lib/data/training";
import { DAY_TYPES, type DayType } from "@/lib/md";

/** Hemsidan när ett pass pågår. */
export function ActiveCard({ active }: { active: ActiveSummary }) {
  const pct = active.targetSets ? Math.min(100, Math.round((active.doneSets / active.targetSets) * 100)) : 0;
  return (
    <Card className="mt-6 !border-red/50">
      <div className="flex items-center gap-2">
        <span className="relative flex h-2.5 w-2.5">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red opacity-70 motion-reduce:hidden" />
          <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-red" />
        </span>
        <span className="text-sm font-semibold text-red">Pass pågår</span>
        <span className="ml-auto text-sm text-muted">
          <Elapsed since={active.started_at} />
        </span>
      </div>
      <div className="mt-3 flex items-center gap-2">
        <MdBadge label={active.md_label} type={active.day_type as DayType} />
        <p className="font-display text-2xl font-bold uppercase">{DAY_TYPES[active.day_type as DayType]?.name ?? "Pass"}</p>
      </div>
      <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-white/10" aria-hidden>
        <div className="h-full rounded-full bg-red" style={{ width: `${pct}%` }} />
      </div>
      <p className="mt-1.5 text-sm text-muted">
        {active.doneSets} av {active.targetSets} set · {active.exercises} övningar
      </p>
      <Link href={`/pass/${active.id}`} className={buttonClass("primary", "lg", "mt-4 w-full")}>
        Fortsätt passet
      </Link>
    </Card>
  );
}
