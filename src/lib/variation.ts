/**
 * Slumpade pass, "quick pick" och förslag på progression. Ren logik.
 *
 * Grunden är appens egna förslag. Spelaren kan välja hur mycket passen ska
 * ändras från vecka till vecka, slumpa ett helt nytt pass eller byta en
 * enskild övning mot en slumpad med samma rörelsemönster.
 */
import { alternativesFor, type Equipment, type Exercise, type Level } from "@/content/ovningar";

export type VariationKey = "none" | "little" | "more" | "all";

export const VARIATION: Record<VariationKey, { name: string; text: string; amount: number }> = {
  none: { name: "Samma", text: "Samma övningar varje vecka – lätt att se att du blir starkare.", amount: 0 },
  little: { name: "Lite", text: "Ungefär var fjärde övning byts varje vecka.", amount: 0.25 },
  more: { name: "Mer", text: "Ungefär hälften av övningarna byts varje vecka.", amount: 0.5 },
  all: { name: "Helt nytt", text: "Nya övningar varje vecka inom samma rörelser.", amount: 1 },
};

/** Deterministisk slump från en text (samma frö ger samma pass). */
export function seededRandom(seed: string): () => number {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Item = { slug: string; source?: string };

/** Byter en andel av övningarna mot andra med samma rörelsemönster. Dos och ordning behålls. */
export function varySession<T extends Item>(
  items: T[],
  opts: { seed: string; amount: number; equipment: Equipment; maxLevel: Level; keepSources?: string[] },
): T[] {
  if (opts.amount <= 0) return items;
  const rand = seededRandom(opts.seed);
  const used = new Set(items.map((i) => i.slug));
  return items.map((item) => {
    const roll = rand();
    if (opts.keepSources?.includes(item.source ?? "")) return item;
    if (roll >= opts.amount) return item;
    const alts = alternativesFor(item.slug, opts.equipment, opts.maxLevel).filter((a) => !used.has(a.slug));
    if (alts.length === 0) return item;
    const pick = alts[Math.floor(rand() * alts.length)];
    used.add(pick.slug);
    return { ...item, slug: pick.slug };
  });
}

/** En slumpad övning med samma rörelsemönster, som inte redan finns i passet. */
export function quickPick(slug: string, exclude: string[], equipment: Equipment, maxLevel: Level, rand: () => number = Math.random): Exercise | null {
  const alts = alternativesFor(slug, equipment, maxLevel).filter((a) => !exclude.includes(a.slug));
  return alts.length ? alts[Math.floor(rand() * alts.length)] : null;
}

export type LastSet = { weight: number | null; reps: number | null; rir: number | null };
export type ProgressionHint =
  | { kind: "weight"; from: number; to: number; text: string }
  | { kind: "set"; text: string }
  | { kind: "reps"; text: string };

/** Högsta talet i en reps-text: "6–12" → 12, "8" → 8. */
function topReps(reps: string): number | null {
  const nums = reps.match(/\d+/g)?.map(Number) ?? [];
  return nums.length ? Math.max(...nums) : null;
}

function step(weight: number): number {
  if (weight < 20) return 1;
  if (weight < 40) return 2;
  return 2.5;
}

/**
 * Förslag efter förra gången: klarade spelaren alla set med reps över målet
 * och reps kvar i tanken, är det dags att öka. Kvalitet först – inget förslag
 * om något set var tungt (0–1 reps kvar).
 */
export function progressionHint(last: LastSet[], target: { sets: number; reps: string; rir: number | null }, e: Exercise): ProgressionHint | null {
  if (last.length < target.sets || e.unit !== "reps") return null;
  const top = topReps(target.reps);
  if (top === null) return null;
  const allReps = last.every((s) => (s.reps ?? 0) >= top);
  const easy = last.every((s) => s.rir === null || s.rir >= Math.max(2, (target.rir ?? 1) + 1));
  if (!allReps || !easy) return null;
  const weights = last.map((s) => s.weight).filter((w): w is number => w !== null && w > 0);
  if (e.loadable && weights.length === last.length) {
    const from = Math.min(...weights);
    const to = Math.round((from + step(from)) * 4) / 4;
    return { kind: "weight", from, to, text: `Alla set gick lätt förra gången. Prova ${String(to).replace(".", ",")} kg.` };
  }
  if (target.sets < 5) return { kind: "set", text: "Alla set gick lätt förra gången. Lägg till ett set." };
  return { kind: "reps", text: "Alla set gick lätt förra gången. Gör ett par reps till per set." };
}
