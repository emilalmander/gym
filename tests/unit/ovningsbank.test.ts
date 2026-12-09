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

  it("varje rörelsemönster går att träna med bara kroppsvikt på nybörjarnivå, utom kast, snabba lyft och komplexa övningar", () => {
    const patterns = new Set(EXERCISES.map((e) => e.pattern));
    for (const p of patterns) {
      const ok = EXERCISES.some((e) => e.pattern === p && e.needs === "kroppsvikt" && e.level === 1);
      if (["snabblyft", "kast", "komplex"].includes(p)) continue;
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

describe("flikar per passtyp", () => {
  it("varje övning finns i minst en flik och alla inkluderade övningar finns", async () => {
    const { EXERCISES, EXERCISE_TABS, inTab, getExercise } = await import("@/content/ovningar");
    for (const e of EXERCISES) expect(EXERCISE_TABS.some((t) => inTab(t, e)), e.slug).toBe(true);
    for (const t of EXERCISE_TABS) for (const s of [...(t.include ?? []), ...(t.exclude ?? [])]) expect(getExercise(s), s).toBeDefined();
  });

  it("passens förvalda övningar ligger under rätt flik", async () => {
    const { EXERCISE_TABS, inTab, getExercise } = await import("@/content/ovningar");
    const tab = (k: string) => EXERCISE_TABS.find((t) => t.key === k)!;
    expect(inTab(tab("styrka"), getExercise("knaboj-skivstang")!)).toBe(true);
    expect(inTab(tab("power"), getExercise("speed-clean")!)).toBe(true);
    expect(inTab(tab("explosivt"), getExercise("trapbar-hopp")!)).toBe(true);
    expect(inTab(tab("explosivt"), getExercise("mb-rotationskast")!)).toBe(true);
    expect(inTab(tab("priming"), getExercise("bandassisterade-hopp")!)).toBe(true);
  });

  it("skolans MD+1-lista finns under Styrka, i fyra grupper", async () => {
    const { EXERCISE_TABS, inTab, getExercise, EXERCISES } = await import("@/content/ovningar");
    const styrka = EXERCISE_TABS.find((t) => t.key === "styrka")!;
    expect(styrka.groups!.map((g) => g.name)).toEqual(["Ben", "Press", "Drag", "Komplex"]);
    const school = ["knaboj-skivstang", "bulgarisk-utfallsboj", "utfall-bakat", "marklyft", "rumansk-marklyft-skivstang", "landmine-squat", "vadpress", "enbens-rdl",
      "banpress", "militarpress-hantlar", "hantelpress-lutande", "landmine-press", "flyes", "armhavningar", "axellyft-hantlar", "pullover", "french-press", "triceps-push-down",
      "hantelrodd", "latsdrag", "chins", "kabelrodd", "skivstangsrodd", "gorilla-row", "landmine-row", "facepull", "salrodd", "omvanda-flyes",
      "staende-kabelrodd", "farmers-walk", "renegade-row", "turkish-get-up", "thrusters", "landmine-thrusters", "dra-slade", "dra-slade-sidled", "kb-high-pull-squat"];
    for (const s of school) {
      const e = getExercise(s);
      expect(e, s).toBeDefined();
      expect(inTab(styrka, e!), s).toBe(true);
      expect(styrka.groups!.filter((g) => g.patterns.includes(e!.pattern)), s).toHaveLength(1);
    }
    expect(EXERCISES.filter((e) => inTab(styrka, e)).length).toBeGreaterThanOrEqual(school.length);
  });

});
