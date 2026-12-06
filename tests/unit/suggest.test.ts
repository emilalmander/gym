import { describe, expect, it } from "vitest";
import { getExercise } from "@/content/ovningar";
import { describePrescription, suggestSession, volumeFactorFor, type SuggestInput } from "@/lib/suggest";

const base: SuggestInput = { type: "main", experience: "intermediate", equipment: "gym", completedWorkouts: 20 };
const slugs = (i: SuggestInput) => suggestSession(i).items.map((p) => p.slug);
const exercises = (i: SuggestInput) => suggestSession(i).items.map((p) => getExercise(p.slug)!);

describe("passförslag", () => {
  it("huvudpass för en van spelare med gym: tung knäböj och nordic hamstring", () => {
    const s = suggestSession(base);
    expect(slugs(base)).toContain("knaboj-skivstang");
    expect(slugs(base)).toContain("nordic-hamstring");
    expect(s.items.find((p) => p.slug === "knaboj-skivstang")).toMatchObject({ sets: 4, rir: 2 });
  });

  it("nybörjare får bara kroppsvikt de första passen och fler reps kvar", () => {
    const input: SuggestInput = { ...base, experience: "beginner", completedWorkouts: 0 };
    for (const e of exercises(input)) {
      expect(e.needs, e.slug).toBe("kroppsvikt");
      expect(e.level, e.slug).toBe(1);
    }
    const s = suggestSession(input);
    expect(s.items.filter((p) => p.rir !== null).every((p) => p.rir! >= 4)).toBe(true);
    expect(s.notes.join(" ")).toContain("Teknik först");
  });

  it("nybörjare med fler pass får använda utrustning men bara nivå 1", () => {
    const list = exercises({ ...base, experience: "beginner", completedWorkouts: 10 });
    expect(list.some((e) => e.needs !== "kroppsvikt")).toBe(true);
    expect(list.every((e) => e.level === 1)).toBe(true);
  });

  it("hemma och bara kroppsvikt ger övningar som går att göra", () => {
    for (const equipment of ["hemma", "kroppsvikt"] as const) {
      for (const e of exercises({ ...base, equipment })) {
        expect(e.needs === "gym", `${equipment}: ${e.slug}`).toBe(false);
      }
    }
  });

  it("tuff planträning: ingen tung underkropp", () => {
    const list = exercises({ ...base, avoidHeavyLowerBody: true });
    expect(list.some((e) => e.heavyLowerBody)).toBe(false);
    expect(suggestSession({ ...base, avoidHeavyLowerBody: true }).notes.join(" ")).toContain("planträning");
  });

  it("MD-1 är kort och utan tunga lyft", () => {
    const s = suggestSession({ ...base, type: "activation" });
    expect(s.minutes).toBeLessThanOrEqual(25);
    expect(s.items.every((p) => p.sets <= 2)).toBe(true);
    expect(exercises({ ...base, type: "activation" }).some((e) => e.heavyLowerBody)).toBe(false);
  });

  it("MD+1 är återhämtning, men kompensationspass för den som spelat lite", () => {
    const rec = exercises({ ...base, type: "recovery" });
    expect(rec.every((e) => e.category === "rorlighet" || e.category === "kondition")).toBe(true);
    const comp = suggestSession({ ...base, type: "recovery", playedLittle: true });
    expect(comp.items.some((p) => getExercise(p.slug)!.category === "overkropp")).toBe(true);
    expect(comp.notes.join(" ")).toContain("Kompensationspass");
  });

  it("MD-2 innehåller hopp och kast", () => {
    const list = exercises({ ...base, type: "power" });
    expect(list.some((e) => e.pattern === "hopp")).toBe(true);
    expect(list.some((e) => e.pattern === "kast")).toBe(true);
  });

  it("fokus lägger till övningar och block", () => {
    const s = suggestSession({ ...base, type: "reload", mainFocus: "explosivitet", complements: ["axelstabilitet"] });
    expect(s.items.some((p) => p.source === "fokus")).toBe(true);
    expect(s.items.some((p) => p.source === "axel")).toBe(true);
  });

  it("spelaren kan lägga till block, och inga övningar dubbleras", () => {
    const s = suggestSession({ ...base, extraBlocks: ["fotled", "ljumske", "baksida"] });
    const all = s.items.map((p) => p.slug);
    expect(new Set(all).size).toBe(all.length);
    expect(s.items.some((p) => p.source === "fotled")).toBe(true);
  });

  it("målvakter får ljumskblocket på styrkepass", () => {
    expect(suggestSession({ ...base, type: "reload", position: "MV" }).items.some((p) => p.source === "ljumske")).toBe(true);
  });

  it("dåligt mående sänker volymen, mycket dåligt gör passet lättare", () => {
    expect(volumeFactorFor(null)).toBe(1);
    expect(volumeFactorFor({ sleep: 4, soreness: 2, energy: 4 })).toBe(1);
    expect(volumeFactorFor({ sleep: 2, soreness: 2, energy: 4 })).toBe(0.75);
    const tired = suggestSession({ ...base, wellness: { sleep: 1, soreness: 5, energy: 2 } });
    expect(tired.type).toBe("reload");
    expect(tired.volumeFactor).toBe(0.5);
    const normal = suggestSession(base);
    const sets = (s: typeof tired) => s.items.reduce((n, p) => n + p.sets, 0);
    expect(sets(tired)).toBeLessThan(sets(normal));
  });

  it("matchdag föreslår bara uppvärmning", () => {
    const s = suggestSession({ ...base, type: "match" });
    expect(s.items.length).toBeGreaterThan(0);
    expect(s.minutes).toBeLessThanOrEqual(20);
  });

  it("beskriver ordinationen kort", () => {
    expect(describePrescription({ slug: "x", sets: 3, reps: "6–8", rir: 2, source: "bas" })).toBe("3 × 6–8 · 2 reps kvar");
    expect(describePrescription({ slug: "x", sets: 2, reps: "30 s", rir: null, source: "bas" }, true)).toBe("2 × 30 s per sida");
  });
});

describe("rätt övning på rätt plats", () => {
  it("MD+1 börjar med lätt cykel eller promenad, aldrig intervaller", () => {
    expect(slugs({ ...base, type: "recovery" })[0]).toBe("latt-cykel");
    expect(slugs({ ...base, type: "recovery", equipment: "kroppsvikt" })[0]).toBe("promenad-jogg");
  });

  it("passen börjar med en rörlighetsövning som uppvärmning", () => {
    for (const type of ["main", "reload", "power", "activation"] as const) {
      expect(slugs({ ...base, type })[0], type).toBe("varldens-basta-stretch");
    }
  });

  it("enheten stämmer: minuter för minutövningar, sekunder för hållövningar", () => {
    for (const type of ["main", "reload", "power", "activation", "recovery", "development", "match"] as const) {
      for (const p of suggestSession({ ...base, type }).items) {
        const e = getExercise(p.slug)!;
        if (e.unit === "min") expect(p.reps, p.slug).toMatch(/min$/);
        if (e.unit === "sek") expect(p.reps, p.slug).toMatch(/ s$|× 5 s$/);
        if (e.unit === "reps") expect(p.reps, p.slug).not.toMatch(/min$|^\\d+ s$/);
      }
    }
  });
});
