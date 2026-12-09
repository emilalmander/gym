import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { MdBadge } from "@/components/md-badge";
import { Card, PageHeader, buttonClass } from "@/components/ui";
import { ConfirmButton } from "@/components/confirm-button";
import { getExercise } from "@/content/ovningar";
import { deleteWorkout } from "@/lib/actions/workout";
import { requireProfile, trainingProfile } from "@/lib/auth";
import { getLastSets, getWorkout } from "@/lib/data/training";
import { formatDate } from "@/lib/dates";
import { DAY_TYPES, type DayType } from "@/lib/md";
import { WorkoutLogger } from "./workout-logger";

export const metadata: Metadata = { title: "Passet" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function WorkoutPage({ params }: PageProps<"/pass/[id]">) {
  const { profile } = await requireProfile();
  if (profile.role === "coach") redirect("/tranare");
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const workout = await getWorkout(id);
  if (!workout) notFound();
  const type = workout.day_type as DayType;

  if (workout.status === "done") {
    return (
      <>
        <PageHeader back={{ href: "/utveckling", label: "Utveckling" }} crumb="Pass" title={DAY_TYPES[type].name} subtitle={formatDate(workout.workout_date, { weekday: "long", day: "numeric", month: "long" })} />
        <div className="mb-4 flex items-center gap-2">
          <MdBadge label={workout.md_label} type={type} />
          {workout.session_rpe && <span className="text-sm text-muted">Ansträngning {workout.session_rpe} av 10</span>}
        </div>
        <div className="grid gap-2">
          {workout.exercises.map((e) => {
            const ex = getExercise(e.exercise_slug);
            return (
              <Card key={e.id} className="!py-4">
                <p className="font-semibold">{ex?.name ?? e.exercise_slug}</p>
                {e.sets.length === 0 ? (
                  <p className="text-sm text-faint">Inga set loggade</p>
                ) : (
                  <p className="text-sm text-muted">
                    {e.sets
                      .map((s) => [s.weight_kg !== null ? `${Number(s.weight_kg)} kg` : null, s.reps !== null ? `${s.reps}` : null].filter(Boolean).join(" × ") || "✓")
                      .join(" · ")}
                  </p>
                )}
              </Card>
            );
          })}
        </div>
        {workout.note && (
          <Card className="mt-4">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-faint">Anteckning</p>
            <p className="mt-1 whitespace-pre-wrap text-[15px]">{workout.note}</p>
          </Card>
        )}
        <form action={deleteWorkout} className="mt-8">
          <input type="hidden" name="id" value={workout.id} />
          <ConfirmButton message="Radera passet och alla set?" className={buttonClass("ghost", "sm", "text-danger")}>
            Radera passet
          </ConfirmButton>
        </form>
      </>
    );
  }

  const last = await getLastSets(
    workout.exercises.map((e) => e.exercise_slug),
    workout.id,
  );

  return (
    <WorkoutLogger
      workout={{ id: workout.id, md_label: workout.md_label, day_type: type, workout_date: workout.workout_date }}
      exercises={workout.exercises.map((e) => ({
        id: e.id,
        slug: e.exercise_slug,
        source: e.source,
        target_sets: e.target_sets,
        target_reps: e.target_reps,
        target_rir: e.target_rir,
        sets: e.sets.map((s) => ({ id: s.id, set_index: s.set_index, weight_kg: s.weight_kg === null ? null : Number(s.weight_kg), reps: s.reps, rir: s.rir })),
      }))}
      last={last}
      profile={trainingProfile(profile)}
    />
  );
}
