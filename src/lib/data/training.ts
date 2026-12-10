import "server-only";
import { requireUser } from "@/lib/auth";
import type { Tables } from "@/lib/database.types";
import { addDays, todayISO, weekStartISO } from "@/lib/dates";
import type { FieldInput, MatchInput } from "@/lib/md";
import type { Wellness } from "@/lib/suggest";

export type Match = Tables<"matches">;
export type FieldSession = Tables<"field_sessions">;
export type Workout = Tables<"workouts">;
export type WorkoutExercise = Tables<"workout_exercises">;
export type WorkoutSet = Tables<"workout_sets">;

/**
 * Matcher och träningar i ett fönster runt de dagar som visas. MD-logiken
 * behöver se förra och nästa match, så fönstret är brett (± 6 veckor).
 */
export async function getCalendar(from: string, to: string) {
  const { supabase } = await requireUser();
  const lo = addDays(from, -42);
  const hi = addDays(to, 42);
  const [{ data: matches }, { data: field }] = await Promise.all([
    supabase.from("matches").select("*").gte("match_date", lo).lte("match_date", hi).order("match_date"),
    supabase.from("field_sessions").select("*").gte("session_date", lo).lte("session_date", hi).order("session_date"),
  ]);
  return { matches: matches ?? [], field: field ?? [] };
}

export function toMdInput(matches: Match[], field: FieldSession[]): { matches: MatchInput[]; field: FieldInput[] } {
  return {
    matches: matches.map((m) => ({ date: m.match_date, opponent: m.opponent, playedLittle: m.played_little })),
    field: field.map((f) => ({
      date: f.session_date,
      kind: f.kind as "team" | "gym",
      intensity: f.intensity as FieldInput["intensity"],
    })),
  };
}

export async function getWellness(date: string): Promise<Wellness | null> {
  const { supabase } = await requireUser();
  const { data } = await supabase.from("wellness_checks").select("sleep, soreness, energy").eq("check_date", date).maybeSingle();
  return data;
}

export async function getActiveWorkout(): Promise<Pick<Workout, "id" | "md_label" | "workout_date" | "started_at"> | null> {
  const { supabase } = await requireUser();
  const { data } = await supabase.from("workouts").select("id, md_label, workout_date, started_at").eq("status", "active").maybeSingle();
  return data;
}

export async function countDoneWorkouts(): Promise<number> {
  const { supabase } = await requireUser();
  const { count } = await supabase.from("workouts").select("id", { count: "exact", head: true }).eq("status", "done");
  return count ?? 0;
}

/** Gympass som redan gjorts (eller pågår) ett visst datum. */
export async function getWorkoutsOn(date: string) {
  const { supabase } = await requireUser();
  const { data } = await supabase.from("workouts").select("id, status, md_label").eq("workout_date", date);
  return data ?? [];
}

export type FullWorkout = Workout & { exercises: (WorkoutExercise & { sets: WorkoutSet[] })[] };

export async function getWorkout(id: string): Promise<FullWorkout | null> {
  const { supabase } = await requireUser();
  const { data } = await supabase
    .from("workouts")
    .select("*, exercises:workout_exercises(*, sets:workout_sets(*))")
    .eq("id", id)
    .maybeSingle();
  if (!data) return null;
  const exercises = [...(data.exercises ?? [])]
    .sort((a, b) => a.position - b.position)
    .map((e) => ({ ...e, sets: [...(e.sets ?? [])].sort((a, b) => a.set_index - b.set_index) }));
  return { ...data, exercises };
}

/** Senaste loggade vikt och reps per övning – visas som stöd i loggningen. */
export async function getLastSets(slugs: string[], excludeWorkoutId: string): Promise<Record<string, { weight_kg: number | null; reps: number | null }>> {
  if (slugs.length === 0) return {};
  const { supabase } = await requireUser();
  const { data } = await supabase
    .from("workout_exercises")
    .select("exercise_slug, workout_id, created_at, sets:workout_sets(weight_kg, reps, set_index)")
    .in("exercise_slug", slugs)
    .neq("workout_id", excludeWorkoutId)
    .order("created_at", { ascending: false })
    .limit(60);
  const out: Record<string, { weight_kg: number | null; reps: number | null }> = {};
  for (const row of data ?? []) {
    if (out[row.exercise_slug] || !row.sets?.length) continue;
    const top = [...row.sets].sort((a, b) => (Number(b.weight_kg ?? 0) - Number(a.weight_kg ?? 0)) || b.set_index - a.set_index)[0];
    out[row.exercise_slug] = { weight_kg: top.weight_kg === null ? null : Number(top.weight_kg), reps: top.reps };
  }
  return out;
}

// ------------------------------------------------------------------ Utveckling
export type HistoryItem = Pick<Workout, "id" | "workout_date" | "md_label" | "day_type" | "session_rpe" | "note"> & {
  exercises: number;
  sets: number;
};

export type ExercisePoint = { date: string; best: number; reps: number | null };

export async function getProgress(weeks = 12) {
  const { supabase } = await requireUser();
  const since = addDays(weekStartISO(todayISO()), -7 * (weeks - 1));
  const [{ data: workouts }, { data: exercises }] = await Promise.all([
    supabase
      .from("workouts")
      .select("id, workout_date, md_label, day_type, session_rpe, note, exercises:workout_exercises(id, sets:workout_sets(id))")
      .eq("status", "done")
      .order("workout_date", { ascending: false })
      .order("started_at", { ascending: false })
      .limit(200),
    supabase
      .from("workout_exercises")
      .select("exercise_slug, workout:workouts!inner(workout_date, status), sets:workout_sets(weight_kg, reps)")
      .eq("workout.status", "done")
      .gte("workout.workout_date", since)
      .limit(1000),
  ]);

  const history: HistoryItem[] = (workouts ?? []).map(({ exercises: ex, ...w }) => ({
    ...w,
    exercises: ex?.length ?? 0,
    sets: (ex ?? []).reduce((n, e) => n + (e.sets?.length ?? 0), 0),
  }));

  // Bästa vikt per pass och övning.
  const series: Record<string, ExercisePoint[]> = {};
  for (const e of exercises ?? []) {
    const date = (e.workout as unknown as { workout_date: string }).workout_date;
    const loaded = (e.sets ?? []).filter((s) => s.weight_kg !== null && Number(s.weight_kg) > 0);
    if (!loaded.length) continue;
    const top = loaded.reduce((a, b) => (Number(b.weight_kg) > Number(a.weight_kg) ? b : a));
    const list = (series[e.exercise_slug] ??= []);
    const existing = list.find((p) => p.date === date);
    if (existing) {
      if (Number(top.weight_kg) > existing.best) Object.assign(existing, { best: Number(top.weight_kg), reps: top.reps });
    } else list.push({ date, best: Number(top.weight_kg), reps: top.reps });
  }
  for (const list of Object.values(series)) list.sort((a, b) => a.date.localeCompare(b.date));

  // Pass per vecka (senaste `weeks` veckorna) och per MD-dag.
  const perWeek = Array.from({ length: weeks }, (_, i) => {
    const start = addDays(since, i * 7);
    return { week: start, count: history.filter((h) => h.workout_date >= start && h.workout_date < addDays(start, 7)).length };
  });
  const perMd: Record<string, number> = {};
  for (const h of history.filter((h) => h.workout_date >= since)) perMd[h.md_label] = (perMd[h.md_label] ?? 0) + 1;

  return { history, series, perWeek, perMd };
}

/** Högsta ansträngningen (1–10) i gjorda pass de två dagarna före `date`. */
export async function getRecentRpe(date: string): Promise<number | null> {
  const { supabase } = await requireUser();
  const { data } = await supabase
    .from("workouts")
    .select("session_rpe")
    .eq("status", "done")
    .gte("workout_date", addDays(date, -2))
    .lt("workout_date", date)
    .not("session_rpe", "is", null);
  const values = (data ?? []).map((w) => w.session_rpe ?? 0);
  return values.length ? Math.max(...values) : null;
}

export type ActiveSummary = {
  id: string;
  md_label: string;
  day_type: string;
  started_at: string;
  exercises: number;
  targetSets: number;
  doneSets: number;
};

/** Pågående pass med hur långt man kommit (för hemsidan). */
export async function getActiveSummary(): Promise<ActiveSummary | null> {
  const { supabase } = await requireUser();
  const { data } = await supabase
    .from("workouts")
    .select("id, md_label, day_type, started_at, exercises:workout_exercises(target_sets, sets:workout_sets(id))")
    .eq("status", "active")
    .maybeSingle();
  if (!data) return null;
  const ex = data.exercises ?? [];
  return {
    id: data.id,
    md_label: data.md_label,
    day_type: data.day_type,
    started_at: data.started_at,
    exercises: ex.length,
    targetSets: ex.reduce((n, e) => n + e.target_sets, 0),
    doneSets: ex.reduce((n, e) => n + (e.sets?.length ?? 0), 0),
  };
}

/** Antal gjorda pass den här veckan (måndag–söndag). */
export async function countDoneThisWeek(monday: string): Promise<number> {
  const { supabase } = await requireUser();
  const { count } = await supabase
    .from("workouts")
    .select("id", { count: "exact", head: true })
    .eq("status", "done")
    .gte("workout_date", monday)
    .lte("workout_date", addDays(monday, 6));
  return count ?? 0;
}
