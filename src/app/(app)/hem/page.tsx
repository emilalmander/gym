import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { MdBadge, TYPE_COLOR } from "@/components/md-badge";
import { WeekStrip } from "@/components/week-strip";
import { ButtonLink, Card, buttonClass } from "@/components/ui";
import { requireProfile, trainingProfile } from "@/lib/auth";
import { countDoneThisWeek, countDoneWorkouts, getActiveSummary, getCalendar, getRecentRpe, getWellness, getWorkoutsOn, toMdInput } from "@/lib/data/training";
import { addDays, daysBetween, formatDate, greeting, todayISO, weekStartISO } from "@/lib/dates";
import { DAY_TYPES, dayPurpose, planDays } from "@/lib/md";
import { suggestSession } from "@/lib/suggest";
import { getMyTemplates, getSharedTemplates } from "@/lib/data/templates";
import { ActiveCard } from "./active-card";
import { StartButton } from "./start-button";

export const metadata: Metadata = { title: "Hem" };

export default async function HomePage() {
  const { profile } = await requireProfile();
  if (profile.role === "coach") redirect("/tranare");
  const today = todayISO();
  const monday = weekStartISO(today);

  const [{ matches, field }, active, done, doneWeek, wellness, recentRpe, onToday, mine, shared] = await Promise.all([
    getCalendar(monday, addDays(monday, 6)),
    getActiveSummary(),
    countDoneWorkouts(),
    countDoneThisWeek(monday),
    getWellness(today),
    getRecentRpe(today),
    getWorkoutsOn(today),
    getMyTemplates(),
    getSharedTemplates(),
  ]);
  const input = toMdInput(matches, field);
  const week = planDays(monday, 7, input.matches, input.field);
  const day = week.find((d) => d.date === today)!;
  const nextMatch = matches.find((m) => m.match_date >= today);
  const plannedThisWeek = week.filter((d) => d.session).length;
  const doneToday = onToday.some((w) => w.status === "done");

  const suggestion = suggestSession({
    type: day.type,
    ...trainingProfile(profile),
    avoidHeavyLowerBody: day.avoidHeavyLowerBody,
    wellness,
    completedWorkouts: done,
    field: day.field,
    compressed: day.compressed,
    recentRpe,
  });
  const canStart = day.session && suggestion.items.length > 0;
  const payload = JSON.stringify({
    workout_date: today,
    md_label: day.label || "–",
    day_type: day.type,
    items: suggestion.items.map(({ slug, sets, reps, rir, source }) => ({ slug, sets, reps, rir, source })),
  });
  const name = profile.display_name.split(" ")[0];

  return (
    <>
      <p className="text-sm font-semibold uppercase tracking-[0.14em] text-faint">{formatDate(today, { weekday: "long", day: "numeric", month: "long" })}</p>
      <h1 className="mt-1 font-display text-[36px] font-bold uppercase leading-[0.95] tracking-tight">
        {greeting()}
        {name ? `, ${name}` : ""}
      </h1>

      {active ? (
        <ActiveCard active={active} />
      ) : (
        <Card className="mt-6">
          <div className="flex flex-wrap items-center gap-2">
            <MdBadge label={day.label} type={day.type} big />
            {DAY_TYPES[day.type].minutes && <span className="text-sm text-muted">{DAY_TYPES[day.type].minutes}</span>}
          </div>
          <p className="mt-3 font-display text-2xl font-bold uppercase" style={{ color: day.type === "rest" ? undefined : TYPE_COLOR[day.type] }}>
            {DAY_TYPES[day.type].name}
          </p>
          <p className="mt-1 text-[15px] text-muted">{dayPurpose(day)}</p>
          {doneToday && <p className="mt-3 text-sm font-semibold text-ok">✓ Dagens pass är klart.</p>}
          <div className="mt-5 grid gap-2">
            {canStart && !doneToday && <StartButton payload={payload} />}
            <Link href="/idag" className={buttonClass(canStart && !doneToday ? "secondary" : "primary", "lg")}>
              {canStart ? "Se och anpassa passet" : "Visa dagen"}
            </Link>
          </div>
        </Card>
      )}

      <section className="mt-8">
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="font-display text-lg font-bold uppercase tracking-wide">Veckan</h2>
          <span className="text-sm text-muted">
            {doneWeek} av {plannedThisWeek} pass klara
          </span>
        </div>
        <WeekStrip week={week} selected={today} today={today} />
      </section>

      <Link href={shared.length > 0 && mine.length === 0 ? "/mina-pass?visa=tranare" : "/mina-pass"} className="glass mt-4 flex items-center justify-between gap-3 rounded-[var(--radius-card)] border px-5 py-4 transition hover:bg-surface-2/40">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-faint">Mina pass</p>
          <p className="truncate font-semibold">
            {mine.length === 0 && shared.length === 0
              ? "Bygg och spara egna pass"
              : [mine.length > 0 && (mine.length === 1 ? "1 sparat pass" : `${mine.length} sparade pass`), shared.length > 0 && `${shared.length} från tränaren`].filter(Boolean).join(" · ")}
          </p>
        </div>
        <span className={buttonClass("secondary", "sm")}>Öppna</span>
      </Link>

      <Card className="mt-4 flex items-center justify-between gap-3 !py-4">
        {nextMatch ? (
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-faint">Nästa match</p>
            <p className="truncate font-semibold">
              {nextMatch.opponent} · {nextMatch.match_date === today ? "idag" : `om ${daysBetween(today, nextMatch.match_date)} d`}
            </p>
          </div>
        ) : (
          <p className="text-sm text-muted">Ingen match inlagd. Passen planeras efter dina matcher.</p>
        )}
        <ButtonLink href="/kalender" variant="secondary" size="sm">
          Kalender
        </ButtonLink>
      </Card>
    </>
  );
}
