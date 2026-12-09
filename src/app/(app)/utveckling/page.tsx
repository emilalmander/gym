import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { MdBadge } from "@/components/md-badge";
import { ShowMore } from "@/components/show-more";
import { ButtonLink, Card, EmptyState, FormMessage, PageHeader, SectionTitle, cx } from "@/components/ui";
import { getExercise } from "@/content/ovningar";
import { requireProfile } from "@/lib/auth";
import { getProgress, type ExercisePoint } from "@/lib/data/training";
import { formatDate, isoWeekNumber } from "@/lib/dates";
import { DAY_TYPES, mdSortKey, type DayType } from "@/lib/md";

export const metadata: Metadata = { title: "Utveckling" };

export default async function ProgressPage({ searchParams }: PageProps<"/utveckling">) {
  const { profile } = await requireProfile();
  if (profile.role === "coach") redirect("/tranare");
  const sp = await searchParams;
  const { history, series, perWeek, perMd } = await getProgress(12);

  const exercises = Object.entries(series)
    .filter(([, pts]) => pts.length >= 1)
    .sort((a, b) => b[1].length - a[1].length);
  const chosen = typeof sp.ovning === "string" && series[sp.ovning] ? sp.ovning : exercises[0]?.[0];
  const mdRows = Object.entries(perMd).sort((a, b) => mdSortKey(a[0]) - mdSortKey(b[0]));
  const maxMd = Math.max(1, ...mdRows.map(([, n]) => n));

  return (
    <>
      <PageHeader title="Utveckling" />
      {sp.klart && (
        <div className="mb-5">
          <FormMessage success="Bra jobbat! Passet är sparat." />
        </div>
      )}

      {history.length === 0 ? (
        <EmptyState title="Inga pass än" text="När du loggat ditt första pass syns det här." action={<ButtonLink href="/idag">Till dagens pass</ButtonLink>} />
      ) : (
        <>
          <SectionTitle>Pass per vecka</SectionTitle>
          <Card>
            <WeekBars data={perWeek} />
          </Card>

          {chosen && (
            <>
              <SectionTitle>Tyngsta set</SectionTitle>
              <Card>
                <p className="font-semibold">{getExercise(chosen)?.name ?? chosen}</p>
                <ExerciseChart points={series[chosen]} />
                {exercises.length > 1 && (
                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {exercises.slice(0, 8).map(([slug]) => (
                      <Link
                        key={slug}
                        href={`/utveckling?ovning=${slug}`}
                        aria-current={slug === chosen ? "true" : undefined}
                        className={cx(
                          "rounded-full border px-3 py-1.5 text-sm",
                          slug === chosen ? "border-red/60 bg-red-soft" : "border-line bg-surface-2/40 text-muted",
                        )}
                      >
                        {getExercise(slug)?.name ?? slug}
                      </Link>
                    ))}
                  </div>
                )}
              </Card>
            </>
          )}

          {mdRows.length > 0 && (
            <>
              <SectionTitle>Per MD-dag</SectionTitle>
              <Card className="grid gap-2">
                {mdRows.map(([label, n]) => {
                  const type = (history.find((h) => h.md_label === label)?.day_type ?? "extra") as DayType;
                  return (
                    <div key={label} className="flex items-center gap-3">
                      <MdBadge label={label} type={type} className="w-[58px]" />
                      <div className="h-3 flex-1 overflow-hidden rounded-full bg-white/5">
                        <div className="h-full rounded-full bg-red/80" style={{ width: `${(n / maxMd) * 100}%` }} />
                      </div>
                      <span className="w-6 text-right text-sm font-semibold">{n}</span>
                    </div>
                  );
                })}
                <p className="mt-1 text-xs text-faint">Senaste 12 veckorna.</p>
              </Card>
            </>
          )}

          <SectionTitle>Historik</SectionTitle>
          <ShowMore className="grid gap-2">
            {history.map((h) => (
              <Link key={h.id} href={`/pass/${h.id}`} className="glass flex items-center gap-3 rounded-[18px] border px-4 py-3 transition hover:!border-line-strong">
                <MdBadge label={h.md_label} type={h.day_type as DayType} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{DAY_TYPES[h.day_type as DayType]?.name ?? "Pass"}</p>
                  <p className="text-sm text-muted">
                    {formatDate(h.workout_date, { weekday: "short", day: "numeric", month: "short" })} · {h.sets} set
                    {h.session_rpe ? ` · ${h.session_rpe}/10` : ""}
                  </p>
                </div>
              </Link>
            ))}
          </ShowMore>
        </>
      )}
    </>
  );
}

function WeekBars({ data }: { data: { week: string; count: number }[] }) {
  const max = Math.max(3, ...data.map((d) => d.count));
  const W = 320;
  const H = 120;
  const bw = W / data.length;
  return (
    <svg viewBox={`0 0 ${W} ${H + 18}`} className="w-full" role="img" aria-label={`Pass per vecka: ${data.map((d) => d.count).join(", ")}`}>
      {data.map((d, i) => {
        const h = (d.count / max) * H;
        const last = i === data.length - 1;
        return (
          <g key={d.week}>
            <rect x={i * bw + 3} y={H - h} width={bw - 6} height={Math.max(h, 1.5)} rx={4} fill={last ? "#ff3346" : "rgb(255 51 70 / 0.45)"} />
            {d.count > 0 && (
              <text x={i * bw + bw / 2} y={H - h - 4} textAnchor="middle" fontSize="10" fill="#c3aeb1">
                {d.count}
              </text>
            )}
            {(i % 2 === data.length % 2 || last) && (
              <text x={i * bw + bw / 2} y={H + 13} textAnchor="middle" fontSize="9" fill="#8b7175">
                v{isoWeekNumber(d.week)}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}

function ExerciseChart({ points }: { points: ExercisePoint[] }) {
  if (points.length < 2) {
    return <p className="mt-2 text-sm text-muted">{points[0] ? `${String(points[0].best).replace(".", ",")} kg den ${formatDate(points[0].date)}. Kurvan syns efter två pass.` : ""}</p>;
  }
  const W = 320;
  const H = 130;
  const P = 22;
  const vals = points.map((p) => p.best);
  const lo = Math.floor(Math.min(...vals) * 0.95);
  const hi = Math.ceil(Math.max(...vals) * 1.03);
  const x = (i: number) => P + (i / (points.length - 1)) * (W - 2 * P);
  const y = (v: number) => H - P - ((v - lo) / Math.max(1, hi - lo)) * (H - 2 * P);
  const d = points.map((p, i) => `${i ? "L" : "M"}${x(i)},${y(p.best)}`).join(" ");
  const first = points[0];
  const last = points[points.length - 1];
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="mt-2 w-full" role="img" aria-label={`Från ${first.best} kg till ${last.best} kg`}>
      <path d={d} fill="none" stroke="#ff3346" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
      {points.map((p, i) => (
        <circle key={p.date} cx={x(i)} cy={y(p.best)} r={3.5} fill="#ff3346" />
      ))}
      <text x={x(0)} y={y(first.best) - 9} textAnchor="start" fontSize="11" fill="#c3aeb1">
        {String(first.best).replace(".", ",")} kg
      </text>
      <text x={x(points.length - 1)} y={y(last.best) - 9} textAnchor="end" fontSize="12" fontWeight="700" fill="#f7f1f2">
        {String(last.best).replace(".", ",")} kg
      </text>
      <text x={P} y={H - 4} fontSize="9" fill="#8b7175">
        {formatDate(first.date)}
      </text>
      <text x={W - P} y={H - 4} textAnchor="end" fontSize="9" fill="#8b7175">
        {formatDate(last.date)}
      </text>
    </svg>
  );
}
