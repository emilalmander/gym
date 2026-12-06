/** Fokusområden i gymmet: ett huvudfokus och högst tre kompletterande. */
import type { Pattern } from "@/content/ovningar/types";
import type { PreventionKey } from "@/content/ovningar/skadeforebyggande";

export const FOCUS_KEYS = [
  "explosivitet",
  "underkropp",
  "overkropp",
  "axelstabilitet",
  "rorlighet",
  "lopstyrka",
  "bal",
  "aterhamtning",
] as const;

export type FocusKey = (typeof FOCUS_KEYS)[number];

export const MAX_COMPLEMENTS = 3;

export const FOCUS: Record<FocusKey, { name: string; short: string; patterns: Pattern[]; block?: PreventionKey }> = {
  explosivitet: { name: "Explosivitet", short: "Hopp, kast och snabba lyft", patterns: ["hopp", "kast"] },
  underkropp: { name: "Styrka i underkroppen", short: "Ben och höft", patterns: ["enben"] },
  overkropp: { name: "Styrka i överkroppen", short: "Press och drag", patterns: ["press", "drag"] },
  axelstabilitet: { name: "Axelstabilitet", short: "Kastaxeln", patterns: [], block: "axel" },
  rorlighet: { name: "Rörlighet", short: "Höft, rygg och fotled", patterns: ["rorlighet"] },
  lopstyrka: { name: "Löpstyrka", short: "Baksida lår och vader", patterns: ["enben"], block: "baksida" },
  bal: { name: "Bålstabilitet", short: "Stabil mitt", patterns: ["bal"] },
  aterhamtning: { name: "Återhämtning", short: "Rörlighet och lugna pass", patterns: ["rorlighet"] },
};

export const POSITIONS = [
  { code: "V6", name: "Vänstersexa" },
  { code: "V9", name: "Vänsternia" },
  { code: "M9", name: "Mittnia" },
  { code: "H9", name: "Högernia" },
  { code: "H6", name: "Högersexa" },
  { code: "LS", name: "Linjespelare" },
  { code: "MV", name: "Målvakt" },
] as const;

export type PositionCode = (typeof POSITIONS)[number]["code"];

export const EXPERIENCE = [
  { key: "beginner", name: "Nybörjare", text: "Jag har knappt tränat på gym", level: 1 },
  { key: "intermediate", name: "Van", text: "Jag har tränat styrka en tid", level: 2 },
  { key: "experienced", name: "Mycket van", text: "Jag kan tekniken i de stora lyften", level: 3 },
] as const;

export type ExperienceKey = (typeof EXPERIENCE)[number]["key"];

export function maxLevelFor(exp: ExperienceKey): 1 | 2 | 3 {
  return EXPERIENCE.find((e) => e.key === exp)!.level;
}

/** Normaliserar fokusval: inget dubbelt, huvudfokus inte bland de kompletterande, högst tre. */
export function normalizeFocus(main: FocusKey | null, complements: FocusKey[]): { main: FocusKey | null; complements: FocusKey[] } {
  const unique = [...new Set(complements)].filter((c) => c !== main && FOCUS_KEYS.includes(c));
  return { main, complements: unique.slice(0, MAX_COMPLEMENTS) };
}
