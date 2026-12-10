"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getExercise } from "@/content/ovningar";
import { requireUser } from "@/lib/auth";
import { TEMPLATE_CATEGORIES } from "@/lib/templates";
import { dbErrorMessage } from "@/lib/validation";

const itemSchema = z.object({
  slug: z.string().regex(/^[a-z0-9-]{1,80}$/).refine((s) => Boolean(getExercise(s)), "Okänd övning."),
  sets: z.number().int().min(1, "Minst 1 set.").max(10, "Högst 10 set."),
  reps: z.string().trim().min(1, "Fyll i reps.").max(20, "Reps: högst 20 tecken."),
  rir: z.number().int().min(0).max(5).nullable(),
});

const templateSchema = z.object({
  id: z.uuid().nullable(),
  name: z.string().trim().min(1, "Ge passet ett namn.").max(60, "Namnet får vara högst 60 tecken."),
  category: z.enum(TEMPLATE_CATEGORIES.map((c) => c.key) as [string, ...string[]]),
  note: z
    .string()
    .trim()
    .max(500, "Anteckningen får vara högst 500 tecken.")
    .transform((v) => (v ? v : null)),
  items: z.array(itemSchema).min(1, "Lägg till minst en övning.").max(30, "Högst 30 övningar."),
});

export type TemplateInput = z.input<typeof templateSchema>;

/** Skapar eller uppdaterar ett eget pass. */
export async function saveTemplate(input: TemplateInput): Promise<{ ok: boolean; id?: string; error?: string }> {
  const { supabase, userId } = await requireUser();
  const parsed = templateSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Passet kunde inte sparas." };
  const { id, ...row } = parsed.data;
  const query = id
    ? supabase.from("session_templates").update(row).eq("id", id).eq("user_id", userId).select("id").single()
    : supabase.from("session_templates").insert(row).select("id").single();
  const { data, error } = await query;
  if (error || !data) return { ok: false, error: dbErrorMessage(error) };
  revalidatePath("/mina-pass", "layout");
  return { ok: true, id: data.id };
}

export async function deleteTemplate(formData: FormData): Promise<void> {
  const { supabase, userId } = await requireUser();
  const id = z.uuid().parse(formData.get("id"));
  await supabase.from("session_templates").delete().eq("id", id).eq("user_id", userId);
  revalidatePath("/mina-pass", "layout");
  redirect("/mina-pass");
}

const shareSchema = z.object({
  template_id: z.uuid(),
  group_id: z.uuid(),
  /** null = hela gruppen, tom lista = sluta dela i gruppen. */
  members: z.array(z.uuid()).max(100).nullable(),
});

/**
 * Tränaren väljer vilka i en grupp som får passet. Ersätter tidigare val
 * för den gruppen. Databasen kontrollerar att det är tränarens grupp och
 * att spelarna är medlemmar.
 */
export async function setTemplateShares(input: z.input<typeof shareSchema>): Promise<{ ok: boolean; error?: string }> {
  const { supabase, userId } = await requireUser();
  const parsed = shareSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Ogiltigt val." };
  const { template_id, group_id, members } = parsed.data;
  const { error: delError } = await supabase.from("template_shares").delete().eq("template_id", template_id).eq("group_id", group_id).eq("user_id", userId);
  if (delError) return { ok: false, error: dbErrorMessage(delError) };
  const rows: { template_id: string; group_id: string; member_id: string | null }[] = members === null ? [{ template_id, group_id, member_id: null }] : members.map((m) => ({ template_id, group_id, member_id: m }));
  if (rows.length > 0) {
    const { error } = await supabase.from("template_shares").insert(rows);
    if (error) return { ok: false, error: dbErrorMessage(error) };
  }
  revalidatePath("/mina-pass", "layout");
  return { ok: true };
}
