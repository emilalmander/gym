"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { dbErrorMessage, fieldErrors, formObject, isoDate, requiredText, type ActionState } from "@/lib/validation";

function refresh() {
  revalidatePath("/kalender");
  revalidatePath("/idag");
  revalidatePath("/hem");
}

const matchSchema = z.object({ match_date: isoDate, opponent: requiredText(80, "Vilket lag möter ni?") });

export async function addMatch(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const { supabase } = await requireUser();
  const parsed = matchSchema.safeParse(formObject(formData));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };
  const { error } = await supabase.from("matches").insert(parsed.data);
  if (error) return { error: dbErrorMessage(error) };
  refresh();
  return { ok: true, message: "Matchen är tillagd." };
}

const fieldSchema = z.object({
  session_date: isoDate,
  kind: z.enum(["team", "gym"]).default("team"),
  intensity: z.enum(["light", "normal", "hard"]).default("normal"),
});

export async function addFieldSession(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const { supabase } = await requireUser();
  const parsed = fieldSchema.safeParse(formObject(formData));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };
  const { error } = await supabase.from("field_sessions").insert(parsed.data);
  if (error) return { error: dbErrorMessage(error) };
  refresh();
  return { ok: true, message: parsed.data.kind === "gym" ? "Gympasset är inlagt." : "Planträningen är tillagd." };
}

/** Lägg till samma planträning flera veckor framåt (t.ex. varje tisdag). */
export async function addWeeklyFieldSessions(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const { supabase } = await requireUser();
  const parsed = fieldSchema.extend({ weeks: z.coerce.number().int().min(1).max(20) }).safeParse(formObject(formData));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };
  const { weeks, session_date, ...rest } = parsed.data;
  const rows = Array.from({ length: weeks }, (_, i) => {
    const d = new Date(`${session_date}T12:00:00Z`);
    d.setUTCDate(d.getUTCDate() + i * 7);
    return { ...rest, session_date: d.toISOString().slice(0, 10) };
  });
  const { error } = await supabase.from("field_sessions").insert(rows);
  if (error) return { error: dbErrorMessage(error) };
  refresh();
  return { ok: true, message: `${weeks} planträningar är tillagda.` };
}

export async function deleteMatch(formData: FormData) {
  const { supabase, userId } = await requireUser();
  const id = z.uuid().parse(formData.get("id"));
  await supabase.from("matches").delete().eq("id", id).eq("user_id", userId);
  refresh();
}

export async function deleteFieldSession(formData: FormData) {
  const { supabase, userId } = await requireUser();
  const id = z.uuid().parse(formData.get("id"));
  await supabase.from("field_sessions").delete().eq("id", id).eq("user_id", userId);
  refresh();
}

/** Spelade lite eller inte alls: dagen efter blir ett extra tungt pass. */
export async function setPlayedLittle(formData: FormData) {
  const { supabase, userId } = await requireUser();
  // En dubbelmatch samma dag ändras tillsammans.
  const ids = z.array(z.uuid()).min(1).max(5).parse(formData.getAll("id"));
  const value = formData.get("value") === "1";
  await supabase.from("matches").update({ played_little: value }).in("id", ids).eq("user_id", userId);
  refresh();
}
