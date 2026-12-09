import "server-only";
import { requireUser } from "@/lib/auth";
import type { Tables } from "@/lib/database.types";
import type { OverviewRow } from "@/lib/lag";

export type Group = Tables<"groups">;
export type Membership = Tables<"group_members">;

// =====================================================================
// Tränaren
// =====================================================================
export type GroupSummary = Group & { members: number };

/** Tränarens grupper med antal spelare. */
export async function getCoachGroups(): Promise<GroupSummary[]> {
  const { supabase, userId } = await requireUser();
  const [{ data: groups }, { data: members }] = await Promise.all([
    supabase.from("groups").select("*").eq("coach_id", userId).order("created_at"),
    supabase.from("group_members").select("group_id"),
  ]);
  return (groups ?? []).map((g) => ({ ...g, members: (members ?? []).filter((m) => m.group_id === g.id).length }));
}

export async function getCoachGroup(id: string): Promise<Group | null> {
  const { supabase, userId } = await requireUser();
  const { data } = await supabase.from("groups").select("*").eq("id", id).eq("coach_id", userId).maybeSingle();
  return data;
}

/** Det spelarna i gruppen valt att dela (tom lista om man inte är gruppens tränare). */
export async function getGroupOverview(id: string): Promise<OverviewRow[]> {
  const { supabase } = await requireUser();
  const { data } = await supabase.rpc("group_overview", { gid: id });
  return (data ?? []) as unknown as OverviewRow[];
}

// =====================================================================
// Spelaren
// =====================================================================
export type MyMembership = Membership & { group_name: string };

export async function getMyMemberships(): Promise<MyMembership[]> {
  const { supabase, userId } = await requireUser();
  const { data } = await supabase.from("group_members").select("*, group:groups(name)").eq("user_id", userId).order("joined_at");
  return (data ?? []).map(({ group, ...m }) => ({
    ...m,
    group_name: (group as { name: string } | null)?.name ?? "Grupp",
  }));
}
