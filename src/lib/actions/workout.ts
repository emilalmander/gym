"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getExercise, PREVENTION_BLOCKS, type PreventionKey } from "@/content/ovningar";
import { getProfile, requireUser } from "@/lib/auth";
import { maxLevelFor, type ExperienceKey } from "@/lib/focus";
import { blockPrescriptions } from "@/lib/suggest";
import { dbErrorMessage, isoDate, optionalText, type ActionState } from "@/lib/validation";
import type { Equipment } from "@/content/ovningar";

const DAY_TYPES = ["match", "recovery", "compensation", "heavy", "power", "extra", "explosive", "priming", "rest"] as const;
const SOURCES = ["bas", "fokus", "axel", "kna", "baksida", "ljumske", "fotled", "egen"] as const;
const slug = z.string().regex(/^[a-z0-9-]{1,80}$/).refine((s) => Boolean(getExercise(s)), "Okänd övning.");

// ------------------------------------------------------------------ Mående
const scale = z.coerce.number().int().min(1).max(5);
const wellnessSchema = z.object({ check_date: isoDate, sleep: scale, soreness: scale, energy: scale });

/** Mående före passet. Frivilligt, privat, en rad per dag. */
export async function saveWellness(input: { check_date: string; sleep: number; soreness: number; energy: number }): Promise<ActionState> {
  const { supabase } = await requireUser();
  const parsed = wellnessSchema.safeParse(input);
  if (!parsed.success) return { error: "Ogiltiga värden." };
  const { error } = await supabase.from("wellness_checks").upsert(parsed.data);
  if (error) return { error: dbErrorMessage(error) };
  return { ok: true };
}

export async function clearWellness(checkDate: string): Promise<ActionState> {
  const { supabase, userId } = await requireUser();
  const date = isoDate.parse(checkDate);
  await supabase.from("wellness_checks").delete().eq("user_id", userId).eq("check_date", date);
  return { ok: true };
}

// ------------------------------------------------------------------ Starta pass
const startSchema = z.object({
  workout_date: isoDate,
  md_label: z.string().regex(/^(MD|MD[+-][0-9]{1,2}|UTV|Vila|Extra|–)$/),
  day_type: z.enum(DAY_TYPES),
  items: z
    .array(
      z.object({
        slug,
        sets: z.number().int().min(1).max(10),
        reps: z.string().min(1).max(20),
        rir: z.number().int().min(0).max(5).nullable(),
        source: z.enum(SOURCES),
      }),
    )
    .min(1, "Passet behöver minst en övning.")
    .max(30),
});

export async function startWorkout(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const { supabase } = await requireUser();
  let payload: unknown;
  try {
    payload = JSON.parse(String(formData.get("payload") ?? ""));
  } catch {
    return { error: "Passet kunde inte startas. Ladda om sidan." };
  }
  const parsed = startSchema.safeParse(payload);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Passet kunde inte startas." };
  const { items, ...workout } = parsed.data;

  // Bara ett pågående pass åt gången – fortsätt i det som redan pågår.
  const { data: active } = await supabase.from("workouts").select("id").eq("status", "active").maybeSingle();
  if (active) redirect(`/pass/${active.id}`);

  const { data: created, error } = await supabase.from("workouts").insert(workout).select("id").single();
  if (error || !created) return { error: dbErrorMessage(error) };

  const { error: exError } = await supabase.from("workout_exercises").insert(
    items.map((p, i) => ({
      workout_id: created.id,
      exercise_slug: p.slug,
      position: i,
      source: p.source,
      target_sets: p.sets,
      target_reps: p.reps,
      target_rir: p.rir,
    })),
  );
  if (exError) {
    await supabase.from("workouts").delete().eq("id", created.id);
    return { error: dbErrorMessage(exError) };
  }
  revalidatePath("/", "layout");
  redirect(`/pass/${created.id}`);
}

// ------------------------------------------------------------------ Logga set
const setSchema = z.object({
  id: z.uuid(),
  workout_exercise_id: z.uuid(),
  set_index: z.number().int().min(1).max(20),
  weight_kg: z.number().min(0).max(500).nullable(),
  reps: z.number().int().min(0).max(999).nullable(),
  rir: z.number().int().min(0).max(5).nullable(),
});

export type SetInput = z.infer<typeof setSchema>;

/**
 * Sparar set. Klienten skapar id:t och skickar om set som inte gått fram
 * (t.ex. utan nät), så samma set kan komma flera gånger utan dubbletter.
 */
export async function saveSets(sets: SetInput[]): Promise<{ ok: boolean; saved: string[]; error?: string }> {
  const { supabase } = await requireUser();
  const parsed = z.array(setSchema).max(100).safeParse(sets);
  if (!parsed.success) return { ok: false, saved: [], error: "Ogiltigt set." };
  if (parsed.data.length === 0) return { ok: true, saved: [] };
  const { error } = await supabase.from("workout_sets").upsert(parsed.data, { onConflict: "id" });
  if (error) return { ok: false, saved: [], error: dbErrorMessage(error) };
  return { ok: true, saved: parsed.data.map((s) => s.id) };
}

/** Ångra ett avbockat set. */
export async function deleteSet(id: string): Promise<{ ok: boolean }> {
  const { supabase, userId } = await requireUser();
  const { error } = await supabase.from("workout_sets").delete().eq("id", z.uuid().parse(id)).eq("user_id", userId);
  return { ok: !error };
}

// ------------------------------------------------------------------ Ändra passet
export async function swapExercise(formData: FormData) {
  const { supabase, userId } = await requireUser();
  const id = z.uuid().parse(formData.get("id"));
  const workoutId = z.uuid().parse(formData.get("workout_id"));
  const newSlug = slug.parse(formData.get("slug"));
  const { count } = await supabase.from("workout_sets").select("id", { count: "exact", head: true }).eq("workout_exercise_id", id);
  if ((count ?? 0) === 0) {
    await supabase.from("workout_exercises").update({ exercise_slug: newSlug }).eq("id", id).eq("user_id", userId);
  }
  revalidatePath(`/pass/${workoutId}`);
  redirect(`/pass/${workoutId}`);
}

export async function addBlockToWorkout(formData: FormData) {
  const { supabase } = await requireUser();
  const profile = await getProfile();
  const workoutId = z.uuid().parse(formData.get("workout_id"));
  const key = z.enum(PREVENTION_BLOCKS.map((b) => b.key) as [PreventionKey, ...PreventionKey[]]).parse(formData.get("block"));
  const { data: existing } = await supabase.from("workout_exercises").select("exercise_slug, position").eq("workout_id", workoutId);
  if (!existing) return;
  const have = new Set(existing.map((e) => e.exercise_slug));
  let position = Math.max(-1, ...existing.map((e) => e.position)) + 1;
  const items = blockPrescriptions(key, maxLevelFor((profile?.experience ?? "beginner") as ExperienceKey), (profile?.equipment ?? "kroppsvikt") as Equipment)
    .filter((p) => !have.has(p.slug))
    .map((p) => ({
      workout_id: workoutId,
      exercise_slug: p.slug,
      position: position++,
      source: key,
      target_sets: p.sets,
      target_reps: p.reps,
      target_rir: p.rir,
    }));
  if (items.length) await supabase.from("workout_exercises").insert(items);
  revalidatePath(`/pass/${workoutId}`);
}

// ------------------------------------------------------------------ Avsluta
const finishSchema = z.object({
  id: z.uuid(),
  session_rpe: z.union([z.literal(""), z.coerce.number().int().min(1).max(10)]).transform((v) => (v === "" ? null : v)),
  note: optionalText(1000),
});

export async function finishWorkout(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const { supabase, userId } = await requireUser();
  const parsed = finishSchema.safeParse({
    id: formData.get("id"),
    session_rpe: formData.get("session_rpe") ?? "",
    note: formData.get("note") ?? "",
  });
  if (!parsed.success) return { error: "Kunde inte avsluta passet." };
  const { id, ...rest } = parsed.data;
  const { error } = await supabase
    .from("workouts")
    .update({ ...rest, status: "done", finished_at: new Date().toISOString() })
    .eq("id", id)
    .eq("user_id", userId);
  if (error) return { error: dbErrorMessage(error) };
  revalidatePath("/", "layout");
  redirect("/utveckling?klart=1");
}

/** Avbryt ett pågående pass, eller radera ett pass i historiken. */
export async function deleteWorkout(formData: FormData) {
  const { supabase, userId } = await requireUser();
  const id = z.uuid().parse(formData.get("id"));
  await supabase.from("workouts").delete().eq("id", id).eq("user_id", userId);
  revalidatePath("/", "layout");
  redirect(formData.get("from") === "pass" ? "/idag" : "/utveckling");
}
