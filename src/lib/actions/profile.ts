"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { EXPERIENCE, FOCUS_KEYS, MAX_COMPLEMENTS, POSITIONS } from "@/lib/focus";
import { dbErrorMessage, fieldErrors, type ActionState } from "@/lib/validation";

const focusKey = z.enum(FOCUS_KEYS);

const profileSchema = z
  .object({
    display_name: z.string().trim().min(1, "Skriv ditt namn eller smeknamn.").max(60, "Max 60 tecken."),
    birth_year: z
      .union([z.literal(""), z.coerce.number().int().min(1940).max(new Date().getFullYear() - 8)])
      .transform((v) => (v === "" ? null : v)),
    position: z.enum(POSITIONS.map((p) => p.code) as [string, ...string[]], { error: "Välj din position." }),
    experience: z.enum(EXPERIENCE.map((e) => e.key) as [string, ...string[]], { error: "Välj hur van du är." }),
    equipment: z.enum(["gym", "hemma", "kroppsvikt"], { error: "Välj var du tränar." }),
    main_focus: focusKey.optional().or(z.literal("")).transform((v) => v || null),
    complement_focuses: z.array(focusKey).max(MAX_COMPLEMENTS, `Högst ${MAX_COMPLEMENTS} kompletterande fokus.`),
  })
  .refine((v) => !v.main_focus || !v.complement_focuses.includes(v.main_focus), {
    path: ["complement_focuses"],
    message: "Huvudfokus kan inte också vara kompletterande.",
  });

function parseProfile(formData: FormData) {
  return profileSchema.safeParse({
    display_name: formData.get("display_name") ?? "",
    birth_year: formData.get("birth_year") ?? "",
    position: formData.get("position") ?? undefined,
    experience: formData.get("experience") ?? undefined,
    equipment: formData.get("equipment") ?? undefined,
    main_focus: formData.get("main_focus") ?? "",
    complement_focuses: formData.getAll("complement_focuses"),
  });
}

/** Kom igång och ändra profil använder samma formulär. */
export async function saveProfile(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const { supabase, userId } = await requireUser();
  const parsed = parseProfile(formData);
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };
  const onboarding = formData.get("onboarding") === "1";

  const { error } = await supabase
    .from("profiles")
    .update({ ...parsed.data, ...(onboarding ? { onboarded_at: new Date().toISOString() } : {}) })
    .eq("id", userId);
  if (error) return { error: dbErrorMessage(error) };

  revalidatePath("/", "layout");
  if (onboarding) redirect("/kalender?ny=1");
  return { ok: true, message: "Sparat." };
}

export async function deleteAccount() {
  const { supabase } = await requireUser();
  const { error } = await supabase.rpc("delete_my_account");
  if (error) throw new Error("Kontot kunde inte raderas.");
  await supabase.auth.signOut();
  redirect("/?raderad=1");
}
