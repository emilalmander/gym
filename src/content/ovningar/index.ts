import { EXPLOSIVT } from "./explosivt";
import { PREVENTION_BLOCKS, SKADEFOREBYGGANDE, type PreventionKey } from "./skadeforebyggande";
import { STYRKA } from "./styrka";
import { STYRKA_MD1 } from "./styrka-md1";
import { EQUIPMENT_RANK, type Category, type Equipment, type Exercise, type Level, type Pattern } from "./types";

export * from "./types";
export { PREVENTION_BLOCKS, type PreventionKey, type PreventionBlock, type BlockItem } from "./skadeforebyggande";

/** Hela övningsbanken. */
export const EXERCISES: Exercise[] = [...STYRKA, ...STYRKA_MD1, ...EXPLOSIVT, ...SKADEFOREBYGGANDE];

const BY_SLUG = new Map(EXERCISES.map((e) => [e.slug, e]));

export function getExercise(slug: string): Exercise | undefined {
  return BY_SLUG.get(slug);
}

/** Lägger till eller ersätter en övning (egna övningar). */
export function registerExercise(e: Exercise): void {
  const existing = BY_SLUG.get(e.slug);
  if (existing) Object.assign(existing, e);
  else {
    EXERCISES.push(e);
    BY_SLUG.set(e.slug, e);
  }
}

export function canDo(e: Exercise, equipment: Equipment, maxLevel: Level): boolean {
  return EQUIPMENT_RANK[e.needs] <= EQUIPMENT_RANK[equipment] && e.level <= maxLevel;
}

export const CATEGORY_ORDER: Category[] = [
  "underkropp",
  "overkropp",
  "bal",
  "explosivt",
  "rorlighet",
  "kondition",
  "skadeforebyggande",
];

/** Övningar som kan ersätta en annan: samma rörelsemönster, möjliga med spelarens utrustning och nivå. */
export function alternativesFor(slug: string, equipment: Equipment, maxLevel: Level): Exercise[] {
  const current = getExercise(slug);
  if (!current) return [];
  return EXERCISES.filter((e) => e.slug !== slug && e.pattern === current.pattern && canDo(e, equipment, maxLevel));
}

export function getBlock(key: PreventionKey) {
  return PREVENTION_BLOCKS.find((b) => b.key === key)!;
}

/** Enkel sökning på namn och kategori. */
export function searchExercises(query: string, list: Exercise[] = EXERCISES): Exercise[] {
  const q = query.trim().toLowerCase();
  if (!q) return list;
  return list.filter((e) => `${e.name} ${e.category} ${e.why}`.toLowerCase().includes(q));
}

export type { Pattern };
export { EXERCISE_TABS, getTab, inTab, type ExerciseTab, type TabKey } from "./flikar";
