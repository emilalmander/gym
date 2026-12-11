import { describe, expect, it } from "vitest";
import { getExercise } from "@/content/ovningar";
import { progressionHint, quickPick, seededRandom, varySession } from "@/lib/variation";

const items = [
  { slug: "marklyft", sets: 3, reps: "6", rir: 2, source: "bas" },
  { slug: "latsdrag", sets: 3, reps: "8", rir: 2, source: "bas" },
  { slug: "militarpress-hantlar", sets: 3, reps: "8", rir: 2, source: "bas" },
];

describe("slumpade pass", () => {
  it("samma frö ger samma pass, nytt frö kan ge ett annat", () => {
    const a = varySession(items, { seed: "v50", amount: 1, equipment: "gym", maxLevel: 3 });
    const b = varySession(items, { seed: "v50", amount: 1, equipment: "gym", maxLevel: 3 });
    expect(a).toEqual(b);
    expect(a.map((i) => i.slug)).not.toEqual(items.map((i) => i.slug));
  });

  it("byter bara mot samma rörelsemönster, behåller dosen och ger inga dubbletter", () => {
    const out = varySession(items, { seed: "x", amount: 1, equipment: "gym", maxLevel: 3 });
    out.forEach((o, i) => {
      expect(getExercise(o.slug)!.pattern).toBe(getExercise(items[i].slug)!.pattern);
      expect(o.sets).toBe(items[i].sets);
    });
    expect(new Set(out.map((o) => o.slug)).size).toBe(out.length);
  });

  it("andel 0 ändrar ingenting", () => {
    expect(varySession(items, { seed: "x", amount: 0, equipment: "gym", maxLevel: 3 })).toBe(items);
  });

  it("quick pick väljer en annan övning med samma rörelse", () => {
    const pick = quickPick("marklyft", ["marklyft"], "gym", 3, seededRandom("q"))!;
    expect(pick.slug).not.toBe("marklyft");
    expect(pick.pattern).toBe(getExercise("marklyft")!.pattern);
  });
});

describe("progression", () => {
  const squat = getExercise("knaboj-skivstang")!;
  it("alla set lätta → öka vikten", () => {
    const hint = progressionHint(
      [1, 2, 3].map(() => ({ weight: 60, reps: 6, rir: 3 })),
      { sets: 3, reps: "4–6", rir: 2 },
      squat,
    );
    expect(hint).toMatchObject({ kind: "weight", from: 60, to: 62.5 });
  });

  it("något set tungt eller för få reps → inget förslag", () => {
    expect(progressionHint([{ weight: 60, reps: 6, rir: 3 }, { weight: 60, reps: 6, rir: 1 }, { weight: 60, reps: 6, rir: 3 }], { sets: 3, reps: "4–6", rir: 2 }, squat)).toBeNull();
    expect(progressionHint([1, 2, 3].map(() => ({ weight: 60, reps: 5, rir: 3 })), { sets: 3, reps: "4–6", rir: 2 }, squat)).toBeNull();
  });

  it("utan vikt → ett set till", () => {
    const push = getExercise("armhavningar")!;
    expect(progressionHint([1, 2, 3].map(() => ({ weight: null, reps: 12, rir: null })), { sets: 3, reps: "8–12", rir: null }, push)?.kind).toBe("set");
  });
});
