import { describe, expect, it } from "vitest";
import { getExercise } from "@/content/ovningar";
import type { DayType } from "@/lib/md";
import { describePrescription, loadAdjustments, QUALITY_TIP, suggestSession, volumeFactorFor, type SuggestInput } from "@/lib/suggest";

const base: SuggestInput = { type: "heavy", experience: "intermediate", equipment: "gym", completedWorkouts: 20 };
const slugs = (i: SuggestInput) => suggestSession(i).items.map((p) => p.slug);
const exercises = (i: SuggestInput) => suggestSession(i).items.map((p) => getExercise(p.slug)!);
const ALL: DayType[] = ["match", "recovery", "compensation", "heavy", "power", "extra", "explosive", "priming", "rest"];

describe("passen i MD-modellen", () => {
  it("MD+1 tung styrka: tung knäböj, 30–45 min, press och drag som superset", () => {
    const s = suggestSession(base);
    expect(slugs(base)).toContain("knaboj-skivstang");
    expect(s.minutes).toBeGreaterThanOrEqual(30);
    expect(s.minutes).toBeLessThanOrEqual(45);
    expect(s.items.find((p) => p.slug === "knaboj-skivstang")).toMatchObject({ sets: 4, rir: 2, reps: "3–5" });
    expect(s.items.filter((p) => p.superset === "A")).toHaveLength(2);
    expect(s.tips.join(" ")).toContain("submaximalt");
  });

  it("MD+2 kraft och assistans: snabba lyft, hopp och skadeförebyggande, 20–25 min", () => {
    const s = suggestSession({ ...base, type: "power" });
    const list = exercises({ ...base, type: "power" });
    expect(list.some((e) => e.pattern === "snabblyft")).toBe(true);
    expect(list.some((e) => e.pattern === "hopp")).toBe(true);
    expect(s.items.some((p) => p.source === "baksida")).toBe(true);
    expect(s.minutes).toBeGreaterThanOrEqual(20);
    expect(s.minutes).toBeLessThanOrEqual(35);
  });

  it("MD-2 explosivt helkropp: laddade hopp och medicinboll, ca 15 min, inga tunga lyft", () => {
    const s = suggestSession({ ...base, type: "explosive" });
    expect(slugs({ ...base, type: "explosive" })).toEqual(expect.arrayContaining(["trapbar-hopp", "mb-rotationskast"]));
    expect(s.minutes).toBe(15);
    expect(exercises({ ...base, type: "explosive" }).some((e) => e.heavyLowerBody)).toBe(false);
  });

  it("MD-1 priming: 2–3 övningar, ca 10 min, mycket låg volym", () => {
    const s = suggestSession({ ...base, type: "priming" });
    expect(s.items.length).toBeGreaterThanOrEqual(2);
    expect(s.items.length).toBeLessThanOrEqual(3);
    expect(s.minutes).toBe(10);
    expect(slugs({ ...base, type: "priming" })).toEqual(["speed-clean", "boxhopp", "bandassisterade-hopp"]);
    expect(s.items.every((p) => p.sets <= 3 && Number(p.reps) <= 3)).toBe(true);
  });

  it("MD-1 hemma blir ändå 2–3 explosiva övningar", () => {
    const s = suggestSession({ ...base, type: "priming", equipment: "hemma" });
    expect(s.items.length).toBeGreaterThanOrEqual(2);
    expect(s.items.length).toBeLessThanOrEqual(3);
  });

  it("vilodagen efter match föreslår bara lugn återhämtning", () => {
    const list = exercises({ ...base, type: "recovery" });
    expect(list.every((e) => e.category === "rorlighet" || e.category === "kondition")).toBe(true);
    expect(slugs({ ...base, type: "recovery" })[0]).toBe("latt-cykel");
  });

  it("den som spelade lite får ett extra tungt pass", () => {
    expect(exercises({ ...base, type: "compensation" }).some((e) => e.heavyLowerBody)).toBe(true);
  });

  it("extrapass: skadeförebyggande och egna svagheter", () => {
    const s = suggestSession({ ...base, type: "extra", mainFocus: "overkropp", complements: ["axelstabilitet"] });
    expect(s.items.some((p) => p.source === "fokus")).toBe(true);
    expect(s.items.some((p) => p.source === "axel")).toBe(true);
    const plain = suggestSession({ ...base, type: "extra" });
    expect(plain.items.some((p) => p.source === "fotled")).toBe(true);
  });

  it("matchdagen: uppvärmning med hopp och landning, axel och fotled", () => {
    const list = exercises({ ...base, type: "match" });
    expect(list.map((e) => e.pattern)).toEqual(expect.arrayContaining(["axel", "fotled"]));
    expect(suggestSession({ ...base, type: "match" }).minutes).toBeLessThanOrEqual(20);
  });

  it("ingen dag utan pass får några övningar", () => {
    expect(suggestSession({ ...base, type: "rest", extraBlocks: ["axel"] }).items).toEqual([]);
  });
});

describe("anpassning till spelaren", () => {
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
      for (const type of ALL) {
        for (const e of exercises({ ...base, type, equipment })) {
          expect(e.needs === "gym", `${equipment} ${type}: ${e.slug}`).toBe(false);
          if (equipment === "kroppsvikt") expect(e.needs, `${type}: ${e.slug}`).toBe("kroppsvikt");
        }
      }
    }
  });

  it("tuff planträning: ingen tung underkropp", () => {
    const list = exercises({ ...base, avoidHeavyLowerBody: true });
    expect(list.some((e) => e.heavyLowerBody)).toBe(false);
    expect(suggestSession({ ...base, avoidHeavyLowerBody: true }).notes.join(" ")).toContain("planträning");
  });

  it("spelaren kan lägga till block, och inga övningar dubbleras", () => {
    for (const type of ALL) {
      const s = suggestSession({ ...base, type, extraBlocks: ["fotled", "ljumske", "baksida", "axel", "kna"] });
      const all = s.items.map((p) => p.slug);
      expect(new Set(all).size, type).toBe(all.length);
    }
    expect(suggestSession({ ...base, extraBlocks: ["fotled"] }).items.some((p) => p.source === "fotled")).toBe(true);
  });

  it("målvakter får ljumskblocket på MD+2", () => {
    expect(suggestSession({ ...base, type: "power", position: "MV" }).items.some((p) => p.source === "ljumske")).toBe(true);
  });

  it("dåligt mående sänker volymen och ger fler reps kvar", () => {
    expect(volumeFactorFor(null)).toBe(1);
    expect(volumeFactorFor({ sleep: 4, soreness: 2, energy: 4 })).toBe(1);
    expect(volumeFactorFor({ sleep: 2, soreness: 2, energy: 4 })).toBe(0.75);
    const tired = suggestSession({ ...base, wellness: { sleep: 1, soreness: 5, energy: 2 } });
    expect(tired.volumeFactor).toBe(0.5);
    const normal = suggestSession(base);
    const sets = (s: typeof tired) => s.items.reduce((n, p) => n + p.sets, 0);
    expect(sets(tired)).toBeLessThan(sets(normal));
    expect(tired.items.find((p) => p.slug === "knaboj-skivstang")?.rir).toBe(3);
  });

  it("enheten stämmer: minuter för minutövningar, sekunder för hållövningar", () => {
    for (const type of ALL) {
      for (const p of suggestSession({ ...base, type }).items) {
        const e = getExercise(p.slug)!;
        if (e.unit === "min") expect(p.reps, p.slug).toMatch(/min$/);
        if (e.unit === "sek") expect(p.reps, p.slug).toMatch(/ s$/);
        if (e.unit === "reps") expect(p.reps, p.slug).not.toMatch(/min$|^\d+ s$/);
      }
    }
  });

  it("beskriver ordinationen kort", () => {
    expect(describePrescription({ slug: "x", sets: 3, reps: "6–8", rir: 2, source: "bas" })).toBe("3 × 6–8 · 2 reps kvar");
    expect(describePrescription({ slug: "x", sets: 2, reps: "30 s", rir: null, source: "bas" }, true)).toBe("2 × 30 s per sida");
  });
});

describe("individuell belastning (princip 6–10)", () => {
  const sets = (i: SuggestInput) => suggestSession(i).items.filter((p) => p.source === "bas").reduce((n, p) => n + p.sets, 0);

  it("tuff handbollsträning samma dag räknas in och ger färre set", () => {
    expect(sets({ ...base, field: "hard" })).toBeLessThan(sets(base));
    expect(suggestSession({ ...base, field: "hard" }).notes.join(" ")).toContain("planträning");
    // Normal planträning ändrar inget.
    expect(sets({ ...base, field: "normal" })).toBe(sets(base));
  });

  it("täta matcher: mindre volym, inget extra fokus eller fokusblock", () => {
    const input: SuggestInput = { ...base, type: "power", mainFocus: "underkropp", complements: ["axelstabilitet"] };
    const normal = suggestSession(input);
    const tight = suggestSession({ ...input, compressed: true });
    expect(sets({ ...input, compressed: true })).toBeLessThan(sets(input));
    expect(normal.items.some((p) => p.source === "fokus")).toBe(true);
    expect(tight.items.some((p) => p.source === "fokus")).toBe(false);
    expect(normal.items.some((p) => p.source === "axel")).toBe(true);
    expect(tight.items.some((p) => p.source === "axel")).toBe(false);
    expect(tight.notes.join(" ")).toContain("Täta matcher");
  });

  it("priming och explosivt behåller sin volym även vid täta matcher och tuff träning", () => {
    for (const type of ["priming", "explosive"] as const) {
      expect(sets({ ...base, type, compressed: true, field: "hard" })).toBe(sets({ ...base, type }));
    }
  });

  it("ett mycket tungt förra pass ger lite färre set", () => {
    expect(loadAdjustments({ type: "heavy", recentRpe: 9 }).factor).toBe(0.85);
    expect(loadAdjustments({ type: "heavy", recentRpe: 7 }).factor).toBe(1);
  });

  it("aldrig under halva passet, hur mycket som än staplas", () => {
    const f = loadAdjustments({ type: "heavy", wellness: { sleep: 1, energy: 1, soreness: 5 }, field: "hard", compressed: true, recentRpe: 10 });
    expect(f.factor).toBe(0.5);
    expect(f.notes).toHaveLength(4);
  });

  it("kvalitet före antal står som tips i alla riktiga gympass", () => {
    for (const type of ["heavy", "compensation", "power", "extra", "explosive", "priming"] as const) {
      expect(suggestSession({ ...base, type }).tips).toContain(QUALITY_TIP);
    }
    expect(suggestSession({ ...base, type: "match" }).tips).not.toContain(QUALITY_TIP);
  });
});
