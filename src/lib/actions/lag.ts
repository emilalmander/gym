"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getProfile, requireUser } from "@/lib/auth";
import { newInviteCode, normalizeInviteCode, INVITE_LENGTH } from "@/lib/lag";
import {
  dbErrorMessage,
  fieldErrors,
  formObject,
  optionalText,
  requiredText,
  type ActionState,
} from "@/lib/validation";

const checkbox = z
  .union([z.literal("on"), z.literal("true"), z.literal(""), z.null()])
  .optional()
  .transform((v) => v === "on" || v === "true");

async function requireCoach() {
  const ctx = await requireUser();
  const profile = await getProfile();
  if (profile?.role !== "coach") redirect("/idag");
  return ctx;
}

// =====================================================================
// Tränaren
// =====================================================================
const groupNameSchema = z.object({ name: requiredText(40, "Ge gruppen ett namn.") });

export async function createGroup(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const { supabase } = await requireCoach();
  const parsed = groupNameSchema.safeParse(formObject(formData));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };

  // En ny kod är nästan alltid ledig – försök några gånger om den inte är det.
  for (let attempt = 0; attempt < 4; attempt++) {
    const { data, error } = await supabase
      .from("groups")
      .insert({ name: parsed.data.name, invite_code: newInviteCode() })
      .select("id")
      .single();
    if (data) {
      revalidatePath("/", "layout");
      redirect(`/tranare/${data.id}?ny=1`);
    }
    if (error?.code !== "23505") return { error: dbErrorMessage(error) };
  }
  return { error: "Kunde inte skapa en kod. Försök igen." };
}

export async function renameGroup(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const { supabase, userId } = await requireCoach();
  const parsed = groupNameSchema.extend({ id: z.uuid() }).safeParse(formObject(formData));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };
  const { error } = await supabase
    .from("groups")
    .update({ name: parsed.data.name })
    .eq("id", parsed.data.id)
    .eq("coach_id", userId);
  if (error) return { error: dbErrorMessage(error) };
  revalidatePath("/", "layout");
  return { ok: true, message: "Namnet är ändrat." };
}

export async function regenerateInviteCode(formData: FormData) {
  const { supabase, userId } = await requireCoach();
  const id = z.uuid().parse(formData.get("id"));
  for (let attempt = 0; attempt < 4; attempt++) {
    const { error } = await supabase
      .from("groups")
      .update({ invite_code: newInviteCode() })
      .eq("id", id)
      .eq("coach_id", userId);
    if (error?.code !== "23505") break;
  }
  revalidatePath(`/tranare/${id}`);
}

export async function deleteGroup(formData: FormData) {
  const { supabase, userId } = await requireCoach();
  const id = z.uuid().parse(formData.get("id"));
  await supabase.from("groups").delete().eq("id", id).eq("coach_id", userId);
  revalidatePath("/", "layout");
  redirect("/tranare?raderad=1");
}

export async function removeMember(formData: FormData) {
  const { supabase } = await requireCoach();
  const group_id = z.uuid().parse(formData.get("group_id"));
  const user_id = z.uuid().parse(formData.get("user_id"));
  await supabase.from("group_members").delete().eq("group_id", group_id).eq("user_id", user_id);
  revalidatePath(`/tranare/${group_id}`);
}

// =====================================================================
// Spelaren
// =====================================================================
const sharingFields = {
  member_name: optionalText(40),
  share_sessions: checkbox,
  share_focus: checkbox,
};

const joinSchema = z.object({
  code: z
    .string()
    .transform(normalizeInviteCode)
    .refine((c) => c.length === INVITE_LENGTH, `Koden har ${INVITE_LENGTH} tecken, t.ex. ABCD-EF23.`),
  ...sharingFields,
});

export async function joinGroup(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const { supabase } = await requireUser();
  const parsed = joinSchema.safeParse(formObject(formData));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };
  const { code, member_name, share_sessions, share_focus } = parsed.data;

  const { data, error } = await supabase.rpc("join_group", {
    code,
    member_name: member_name ?? undefined,
    sessions: share_sessions,
    focus: share_focus,
  });
  if (error) {
    if (error.code === "P0002") return { fieldErrors: { code: "Ingen grupp har den koden. Kontrollera med tränaren." } };
    return { error: error.code === "P0001" ? error.message : dbErrorMessage(error) };
  }
  revalidatePath("/", "layout");
  redirect(`/profil/lag?med=${data}`);
}

const sharingSchema = z.object({ group_id: z.uuid(), ...sharingFields });

export async function updateSharing(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const { supabase, userId } = await requireUser();
  const parsed = sharingSchema.safeParse(formObject(formData));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };
  const { group_id, member_name, ...shares } = parsed.data;
  const { error } = await supabase
    .from("group_members")
    .update({ ...shares, ...(member_name ? { display_name: member_name } : {}) })
    .eq("group_id", group_id)
    .eq("user_id", userId);
  if (error) return { error: dbErrorMessage(error) };
  revalidatePath("/profil/lag");
  return { ok: true, message: "Sparat. Tränaren ser nu bara det du valt." };
}

export async function leaveGroup(formData: FormData) {
  const { supabase, userId } = await requireUser();
  const group_id = z.uuid().parse(formData.get("group_id"));
  await supabase.from("group_members").delete().eq("group_id", group_id).eq("user_id", userId);
  revalidatePath("/", "layout");
  redirect("/profil/lag?lamnat=1");
}
