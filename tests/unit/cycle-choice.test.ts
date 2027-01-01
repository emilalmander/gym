import { describe, expect, it } from "vitest";
import {
  approveShown, canPlan, changeDay, cycleAt, keepShown, moveMissed, otherProposals, proposeChange, savedWith, searchCycle, showPlan, viewProposal,
  type Facts, type Now, type PlannedDay, type SavedCycles,
} from "@/lib/cycle-choice";
import { addDays } from "@/lib/dates";
import { planWithAccess, setDate, type GymAccess } from "@/lib/gym-access";
import type { FieldInput } from "@/lib/md";

const START = "2027-01-02";
const day = (n: number) => addDays(START, n);
const open: GymAccess = { weekly: [], dates: {} };
const facts = (gap: number, over: Partial<Facts> = {}): Facts => ({ matches: [{ date: START }, { date: day(gap) }, { date: day(gap * 2) }], field: [], access: open, ...over });
const at = (n: number, f: Facts, saved: SavedCycles = {}): Now => ({ today: day(n), start: day(n), facts: f, saved });
const str = (f: Facts, saved: SavedCycles, gap: number) => showPlan(START, gap + 1, f, saved).map((d) => d.label || "–").join(" ");
const opt = (o: Record<string, PlannedDay>) => Object.keys(o).sort().map((d) => o[d].label || "–").join(" ");

describe("sökningen", () => {
  it("ger samma bästa cykel som appens matchcykel, med alla kombinationer av dagar utan gym", () => {
    for (let gap = 2; gap <= 14; gap++) {
      for (let mask = 0; mask < 2 ** (gap - 1); mask += gap > 11 ? 211 : gap > 8 ? 13 : 1) {
        let access = open;
        const field: FieldInput[] = [];
        for (let i = 1; i < gap; i++) {
          if (mask & (1 << (i - 1))) access = setDate(access, day(i), false);
          if ((mask + i) % 4 === 0) field.push({ date: day(i), intensity: i % 2 ? "hard" : "normal" });
        }
        const f = facts(gap, { access, field });
        const cycle = cycleAt(f, day(1));
        expect(canPlan(cycle)).toBe(true);
        const best = searchCycle({ facts: f, cycle, start: day(1), past: {}, done: new Set(), locks: {} }, 1)[0];
        const base = planWithAccess(day(1), gap - 1, f, access).map((d) => d.label || "–").join(" ");
        expect(`${gap}/${mask}: ${opt(best)}`).toBe(`${gap}/${mask}: ${base}`);
      }
    }
  });
});

describe("ändrade förutsättningar", () => {
  const f = facts(7);
  it("frågar inte när en dag utan pass stängs eller inget ändras", () => {
    expect(proposeChange(at(2, f), f).proposal).toBeNull();
    const ten = facts(10);
    expect(proposeChange(at(2, ten), { ...ten, access: setDate(open, day(6), false) }).proposal).toBeNull();
    expect(proposeChange(at(2, f), { ...f, field: [{ date: day(3), intensity: "hard" }] }).proposal).toBeNull();
  });

  it("dagar som varit behåller sin etikett", () => {
    const access = [4, 5, 6].reduce((a, n) => setDate(a, day(n), false), open);
    const now = at(3, f);
    const { proposal } = proposeChange(now, { ...f, access });
    expect(str(proposal!.facts, savedWith(proposal!, 0), 7)).toBe("MD Vila MD+1 MD-1 – – – MD");
  });

  it("ny match ger ny cykel från grunden och nollställer egna ändringar, men behåller tillgängligheten", () => {
    const access = setDate(open, day(4), false);
    const g = facts(7, { access });
    const own = savedWith(changeDay(at(2, g), day(3), "rest"), 0, true);
    expect(str(g, own, 7)).toContain("MD+1 Vila");
    const next = { ...g, matches: [{ date: START }, { date: day(8) }] };
    const { proposal } = proposeChange(at(2, g, own), next);
    expect(proposal!.locks).toEqual({});
    expect(str(next, savedWith(proposal!, 0), 8)).toBe("MD Vila MD+1 MD+2 – MD+3 MD-2 MD-1 MD");
  });

  it("flyttad match fram i tiden: MD-1 som redan gjorts kan komma igen", () => {
    const g = facts(3);
    const next = { ...g, matches: [{ date: START }, { date: day(8) }] };
    const { proposal } = proposeChange(at(3, g), next);
    expect(str(next, savedWith(proposal!, 0), 8)).toBe("MD Vila MD-1 MD+1 MD+2 MD+3 MD-2 MD-1 MD");
  });

  it("handboll kan sparas utan att cykeln ändras", () => {
    const g = facts(9);
    const next = { ...g, field: [{ date: day(5), intensity: "hard" as const }] };
    const now = at(2, g);
    expect(proposeChange(now, next).proposal).not.toBeNull();
    expect(str(next, keepShown(now, next), 9)).toBe(str(g, {}, 9));
  });

  it("en godkänd alternativ cykel ligger kvar när en ledig dag stängs", () => {
    const g = facts(10);
    const now = at(2, g);
    const p = otherProposals(now, cycleAt(g, day(2)), [])!;
    const saved = savedWith(p, 0, true);
    const rest = showPlan(START, 11, g, saved).find((d, i) => i > 1 && d.label === "Vila")!.date;
    const r = proposeChange(at(2, g, saved), { ...g, access: setDate(open, rest, false) });
    expect(r.proposal).toBeNull();
    expect(Object.values(r.saved).some((c) => c.ok)).toBe(true);
  });
});

describe("andra förslag och egna ändringar", () => {
  it("alternativen är olika och skiljer sig från det som visas", () => {
    for (const gap of [4, 7, 8, 9, 10, 11, 14]) {
      const f = facts(gap);
      const p = otherProposals(at(2, f), cycleAt(f, day(2)), [])!;
      const all = p.options.map(opt);
      expect(new Set([...all, str(f, {}, gap).split(" ").slice(1, -1).join(" ")]).size).toBe(all.length + 1);
    }
  });

  it("ett alternativ hoppar aldrig över ett viktigare pass", () => {
    for (let gap = 3; gap <= 14; gap++) {
      const f = facts(gap);
      for (const o of otherProposals(at(2, f), cycleAt(f, day(2)), [])?.options ?? []) {
        const has = ["MD-1", "MD-2", "MD+1", "MD+2", "MD+3"].map((l) => Object.values(o).some((d) => d.label === l));
        expect(has.lastIndexOf(true)).toBe(has.filter(Boolean).length - 1);
      }
    }
  });

  it("MD-2 till MD+2: dagen låses och resten räknas om", () => {
    const f = facts(7);
    const p = changeDay(at(2, f), day(5), "MD+2");
    expect(p.options[0][day(5)].label).toBe("MD+2");
    expect(p.options[0][day(6)].label).toBe("MD-1");
    expect(Object.values(p.options[0]).filter((d) => d.label === "MD+1")).toHaveLength(1);
    const v = viewProposal(at(2, f), p, 0);
    expect(v.days.at(-1)!.date).toBe(day(7));
    expect(v.before[day(5)].label).toBe("MD-2");
  });

  it("varje möjligt val på varje dag ger en cykel som respekterar valet", () => {
    for (const gap of [4, 7, 10])
      for (let n = 1; n < gap; n++)
        for (const c of ["MD+1", "MD+2", "MD+3", "MD-4", "MD-3", "MD-2", "MD-1", "rest"] as const)
          for (const o of changeDay(at(1, facts(gap)), day(n), c).options) expect(o[day(n)].label).toBe(c === "rest" ? "Vila" : c);
  });

  it("den senaste ändringen gäller när två inte går ihop", () => {
    const f = facts(7);
    const now = at(2, f);
    const first = changeDay(now, day(3), "MD-1");
    const second = changeDay(now, day(5), "MD+1", first);
    expect(second.locks).toEqual({ [day(5)]: "MD+1" });
  });
});

describe("missade pass", () => {
  const f = facts(10);
  it("att flytta ett pass ändrar bara den dagen", () => {
    const now = at(4, f);
    const p = moveMissed(now, day(2), day(6))!;
    expect(Object.keys(viewProposal(now, p, 0).before)).toEqual([day(6)]);
    expect(p.options[0][day(6)].label).toBe("MD+1");
    expect(moveMissed(now, day(2), day(3))).toBeNull();
  });

  it("missat pass läggs bara in igen när spelaren ber om en ny cykel", () => {
    const now = at(3, f);
    const next = { ...f, access: setDate(open, day(9), false) };
    const auto = proposeChange(now, next).proposal!;
    expect(Object.entries(auto.options[0]).some(([d, x]) => d >= day(3) && x.label === "MD+1")).toBe(false);
    const asked = otherProposals(now, cycleAt(f, day(3)), [])!;
    expect(asked.options[0][day(3)].label).toBe("MD+1");
  });
});

it("godkänd cykel sparas som den visas", () => {
  const f = facts(7);
  const saved = approveShown(at(2, f), cycleAt(f, day(2)));
  expect(str(f, saved, 7)).toBe(str(f, {}, 7));
  expect(Object.values(saved)[0].ok).toBe(true);
});
