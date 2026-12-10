import "server-only";
import { requireUser } from "@/lib/auth";
import { cleanItems, type TemplateCategory, type TemplateItem } from "@/lib/templates";

export type Template = {
  id: string;
  name: string;
  category: TemplateCategory;
  note: string | null;
  items: TemplateItem[];
  updated_at: string;
};

export type SharedTemplate = Template & { group_name: string; personal: boolean };

export type TemplateShare = { id: string; group_id: string; member_id: string | null };

function toTemplate<T extends { items: unknown; category: string }>(row: T) {
  return { ...row, category: row.category as TemplateCategory, items: cleanItems(row.items) };
}

/** Egna sparade pass, senast ändrade först. */
export async function getMyTemplates(): Promise<Template[]> {
  const { supabase, userId } = await requireUser();
  const { data } = await supabase
    .from("session_templates")
    .select("id, name, category, note, items, updated_at")
    .eq("user_id", userId)
    .order("updated_at", { ascending: false });
  return (data ?? []).map(toTemplate);
}

export async function getMyTemplate(id: string): Promise<Template | null> {
  const { supabase, userId } = await requireUser();
  const { data } = await supabase.from("session_templates").select("id, name, category, note, items, updated_at").eq("id", id).eq("user_id", userId).maybeSingle();
  return data ? toTemplate(data) : null;
}

/** Pass som spelarens tränare delat till hela gruppen eller till spelaren. */
export async function getSharedTemplates(): Promise<SharedTemplate[]> {
  const { supabase } = await requireUser();
  const { data } = await supabase.rpc("shared_templates");
  return (data ?? []).map(toTemplate).sort((a, b) => b.updated_at.localeCompare(a.updated_at));
}

/** Tränarens delningar av ett eget pass. */
export async function getTemplateShares(templateId: string): Promise<TemplateShare[]> {
  const { supabase, userId } = await requireUser();
  const { data } = await supabase.from("template_shares").select("id, group_id, member_id").eq("template_id", templateId).eq("user_id", userId);
  return data ?? [];
}

/** Antal delningar per pass (för listan hos tränaren). */
export async function getShareCounts(): Promise<Record<string, number>> {
  const { supabase, userId } = await requireUser();
  const { data } = await supabase.from("template_shares").select("template_id").eq("user_id", userId);
  const out: Record<string, number> = {};
  for (const r of data ?? []) out[r.template_id] = (out[r.template_id] ?? 0) + 1;
  return out;
}
