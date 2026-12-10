/**
 * Sparade pass ("Mina pass"): kategorier och hjälpfunktioner som både
 * klient och server använder. Kategorierna följer passtyperna i MD-modellen,
 * plus "eget" för allt annat.
 */
import { EXERCISE_TABS, getExercise, type TabKey } from "@/content/ovningar";
import type { DayType } from "@/lib/md";

export type TemplateCategory = TabKey | "eget";

export type TemplateItem = { slug: string; sets: number; reps: string; rir: number | null };

export const TEMPLATE_CATEGORIES: { key: TemplateCategory; name: string; md?: string; dayType: DayType }[] = [
  ...EXERCISE_TABS.map((t) => ({ key: t.key as TemplateCategory, name: t.name, md: t.md, dayType: dayTypeFor(t.key) })),
  { key: "eget", name: "Eget", dayType: "extra" },
];

function dayTypeFor(key: TabKey): DayType {
  switch (key) {
    case "styrka":
      return "heavy";
    case "power":
      return "power";
    case "explosivt":
      return "explosive";
    case "priming":
      return "priming";
    default:
      return "extra";
  }
}

export function getCategory(key: string) {
  return TEMPLATE_CATEGORIES.find((c) => c.key === key) ?? TEMPLATE_CATEGORIES[TEMPLATE_CATEGORIES.length - 1];
}

/** Rimlig startdos när man lägger till en övning, efter passets kategori. */
export function defaultItem(slug: string, category: TemplateCategory): TemplateItem {
  const e = getExercise(slug);
  if (e?.unit === "sek") return { slug, sets: 3, reps: "30 sek", rir: null };
  if (e?.unit === "min") return { slug, sets: 1, reps: "5 min", rir: null };
  switch (category) {
    case "styrka":
      return { slug, sets: 3, reps: "6–12", rir: e?.loadable ? 2 : null };
    case "power":
      return { slug, sets: 3, reps: "3–5", rir: null };
    case "explosivt":
      return { slug, sets: 3, reps: "3–5", rir: null };
    case "priming":
      return { slug, sets: 2, reps: "3", rir: null };
    case "skadeforebyggande":
    case "rorlighet":
      return { slug, sets: 2, reps: "10", rir: null };
    default:
      return { slug, sets: 3, reps: "10", rir: e?.loadable ? 2 : null };
  }
}

/** Övningar som inte längre finns i banken tas bort tyst, så gamla pass går att starta. */
export function cleanItems(items: unknown): TemplateItem[] {
  if (!Array.isArray(items)) return [];
  return items.filter((i): i is TemplateItem => Boolean(i && typeof i === "object" && getExercise((i as TemplateItem).slug)));
}
