import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireProfile, trainingProfile } from "@/lib/auth";
import {
  countDoneWorkouts,
  getActiveWorkout,
  getCalendar,
  getRecentRpe,
  getWellness,
  getWorkoutsOn,
  toMdInput,
} from "@/lib/data/training";
import { addDays, todayISO, weekStartISO } from "@/lib/dates";
import { planDays } from "@/lib/md";
import { TodayView } from "./today-view";

export const metadata: Metadata = { title: "Idag" };

const ISO = /^\d{4}-\d{2}-\d{2}$/;

export default async function TodayPage({ searchParams }: PageProps<"/idag">) {
  const { profile } = await requireProfile();
  if (profile.role === "coach") redirect("/tranare");
  const { dag } = await searchParams;
  const today = todayISO();
  const date = typeof dag === "string" && ISO.test(dag) ? dag : today;
  const monday = weekStartISO(date);

  const [{ matches, field }, wellness, done, onDate, active, recentRpe] = await Promise.all([
    getCalendar(monday, addDays(monday, 6)),
    getWellness(date),
    countDoneWorkouts(),
    getWorkoutsOn(date),
    getActiveWorkout(),
    getRecentRpe(date),
  ]);
  const input = toMdInput(matches, field);
  const week = planDays(monday, 7, input.matches, input.field);
  const day = week.find((d) => d.date === date)!;
  const yesterday = addDays(date, -1);
  const matchesYesterday = matches.filter((m) => m.match_date === yesterday);
  const plannedGym = field.find((f) => f.session_date === date && f.kind === "gym");

  return (
    <TodayView
      today={today}
      day={day}
      week={week}
      profile={trainingProfile(profile)}
      wellness={wellness}
      completedWorkouts={done}
      recentRpe={recentRpe}
      doneToday={onDate.filter((w) => w.status === "done").length}
      activeWorkoutId={active?.id ?? null}
      afterMatch={
        matchesYesterday.length
          ? { ids: matchesYesterday.map((m) => m.id), playedLittle: matchesYesterday.every((m) => m.played_little) }
          : null
      }
      plannedGymId={plannedGym?.id ?? null}
    />
  );
}
