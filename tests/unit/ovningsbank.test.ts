import { describe, expect, it } from "vitest";
import { EXERCISES, PREVENTION_BLOCKS, alternativesFor, getExercise } from "@/content/ovningar";

describe("övningsbanken", () => {
  it("har unika slugs i rätt format", () => {
    const slugs = EXERCISES.map((e) => e.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const s of slugs) expect(s).toMatch(/^[a-z0-9-]{1,80}$/);
  });

  it("varje övning har instruktion, vanliga fel och varför", () => {
    for (const e of EXERCISES) {
      expect(e.name.length, e.slug).toBeGreaterThan(2);
      expect(e.instruction.length, e.slug).toBeGreaterThan(20);
      expect(e.mistakes.length, e.slug).toBeGreaterThan(0);
      expect(e.why.length, e.slug).toBeGreaterThan(20);
    }
  });

  it("varje block pekar på befintliga övningar och har källor", () => {
    expect(PREVENTION_BLOCKS.map((b) => b.key)).toEqual(["axel", "kna", "baksida", "ljumske", "fotled"]);
    for (const b of PREVENTION_BLOCKS) {
      expect(b.sources.length, b.key).toBeGreaterThan(0);
      for (const i of b.items) expect(getExercise(i.slug), `${b.key}: ${i.slug}`).toBeDefined();
    }
  });

  it("varje rörelsemönster går att träna med bara kroppsvikt på nybörjarnivå, utom kast, snabba lyft och cykel", () => {
    const patterns = new Set(EXERCISES.map((e) => e.pattern));
    for (const p of patterns) {
      const ok = EXERCISES.some((e) => e.pattern === p && e.needs === "kroppsvikt" && e.level === 1);
      if (["snabblyft", "kast"].includes(p)) continue;
      expect(ok, p).toBe(true);
    }
  });

  it("alternativ har samma mönster och respekterar utrustning och nivå", () => {
    const alt = alternativesFor("knaboj-skivstang", "kroppsvikt", 1);
    expect(alt.map((e) => e.slug)).toEqual(["knaboj-kroppsvikt"]);
    expect(alternativesFor("knaboj-skivstang", "gym", 3).map((e) => e.slug)).toContain("frontknaboj");
    expect(alternativesFor("finns-inte", "gym", 3)).toEqual([]);
  });
});
