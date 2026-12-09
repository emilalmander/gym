import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Tables } from "@/lib/database.types";
import type { Equipment } from "@/content/ovningar";
import type { ExperienceKey, FocusKey } from "@/lib/focus";

export type Profile = Tables<"profiles">;

/** En Supabase-klient per request. */
export const getSupabase = cache(createClient);

/** Den inloggade användarens id, verifierat mot Supabase Auth. */
export const getUserId = cache(async (): Promise<string | null> => {
  const supabase = await getSupabase();
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data?.claims?.sub) return null;
  return data.claims.sub;
});

export const getProfile = cache(async (): Promise<Profile | null> => {
  const userId = await getUserId();
  if (!userId) return null;
  const supabase = await getSupabase();
  const { data } = await supabase.from("profiles").select("*").eq("id", userId).maybeSingle();
  return data;
});

/** Kräver inloggning. Använd i alla Server Actions. */
export async function requireUser() {
  const userId = await getUserId();
  if (!userId) redirect("/logga-in");
  const supabase = await getSupabase();
  return { supabase, userId };
}

/** Kräver inloggning och genomförd introduktion. Använd i appens sidor. */
export async function requireProfile() {
  const { supabase, userId } = await requireUser();
  const profile = await getProfile();
  if (!profile) redirect("/logga-in");
  if (!profile.onboarded_at && profile.role !== "coach") redirect("/kom-igang");
  return { supabase, userId, profile };
}

/** Det passförslagen behöver veta om spelaren. */
export function trainingProfile(p: Profile) {
  return {
    experience: p.experience as ExperienceKey,
    equipment: p.equipment as Equipment,
    mainFocus: (p.main_focus as FocusKey | null) ?? null,
    complements: (p.complement_focuses ?? []) as FocusKey[],
    position: p.position,
  };
}
