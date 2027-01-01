import { describe, expect, it } from "vitest";
import { approveShown, changeDay, cycleAt, moveMissed, otherProposals, passesInWeek, proposeAmount, proposeChange, savedWith, showPlan, viewProposal, type Facts, type Now, type SavedCycles } from "@/lib/cycle-choice";
import { addDays, weekStartISO } from "@/lib/dates";
import { setDate, type GymAccess } from "@/lib/gym-access";
import { NO_LIMIT, setNormal, setWeek, weekEnd, type TrainingAmount } from "@/lib/training-amount";

// Lördag. Matcher varje lördag ger hela veckor: sön vila, mån MD+1 … fre MD-1.
const START = "2027-01-02";
const day = (n: number) => addDays(START, n);
const open: GymAccess = { weekly: [], dates: {} };
const facts = (gap: number, over: Partial<Facts> = {}): Facts => ({ matches: [0, 1, 2, 3, 4].map((i) => ({ date: day(gap * i) })), field: [], access: open, ...over });
const at = (n: number, f: Facts, saved: SavedCycles = {}): Now => ({ today: day(n), start: day(n), facts: f, saved });
const str = (f: Facts, saved: SavedCycles = {}, a = 1, b = 7) => showPlan(day(a), b - a + 1, f, saved).map((d) => d.label || "–").join(" ");
const normal = (n: number | null, from = START, first?: "strength" | "power" | "core") => setNormal(NO_LIMIT, from, n, first);

describe("normalt antal pass per vecka", () => {
  it("utan val är matchcykeln exakt som förut", () => {
    for (let gap = 2; gap <= 16; gap++) {
      const f = facts(gap);
      expect(showPlan(START, 40, { ...f, amount: NO_LIMIT }, {})).toEqual(showPlan(START, 40, f, {}));
      expect(showPlan(START, 40, { ...f, amount: normal(null) }, {})).toEqual(showPlan(START, 40, f, {}));
    }
  });

  it("tar bort det minst viktiga passet först och låter resten ligga kvar", () => {
    expect(str(facts(7))).toBe("Vila MD+1 MD+2 MD+3 MD-2 MD-1 MD");
    expect(str(facts(7, { amount: normal(4) }))).toBe("Vila MD+1 MD+2 Vila MD-2 MD-1 MD");
    expect(str(facts(7, { amount: normal(3) }))).toBe("Vila MD+1 Vila Vila MD-2 MD-1 MD");
    expect(str(facts(7, { amount: normal(2) }))).toBe("Vila Vila Vila Vila MD-2 MD-1 MD");
  });

  it("fyller aldrig på med pass", () => {
    expect(str(facts(7, { amount: normal(6) }))).toBe(str(facts(7)));
  });

  it("håller taket varje hel vecka i alla matchlägen", () => {
    for (let gap = 2; gap <= 18; gap++)
      for (let n = 1; n <= 6; n++)
        for (const first of ["strength", "power", "core"] as const) {
          const full = showPlan("2027-01-04", 28, facts(gap), {});
          const days = showPlan("2027-01-04", 28, facts(gap, { amount: normal(n, START, first) }), {});
          for (let w = 0; w < 28; w += 7) {
            const had = full.slice(w, w + 7).filter((d) => d.session).length;
            expect(days.slice(w, w + 7).filter((d) => d.session).length).toBe(Math.min(n, had));
          }
          // Ett pass som är kvar är samma pass som förut.
          days.forEach((d, i) => d.session && expect(d).toEqual(full[i]));
        }
  });

  it("det viktigaste målet avgör vilket extrapass som går först, men aldrig före grundpassen", () => {
    const labels = (first: "strength" | "power" | "core", n: number) =>
      showPlan("2027-01-04", 7, facts(12, { amount: normal(n, START, first) }), {}).filter((d) => d.session).map((d) => d.label);
    expect(showPlan("2027-01-04", 7, facts(12), {}).filter((d) => d.session).map((d) => d.label)).toEqual(["MD+1", "MD+2", "MD+3", "MD-4", "MD-3"]);
    expect(labels("strength", 3)).toEqual(["MD+1", "MD+2", "MD-4"]);
    expect(labels("power", 3)).toEqual(["MD+1", "MD+2", "MD-3"]);
    expect(labels("core", 3)).toEqual(["MD+1", "MD+2", "MD+3"]);
    expect(labels("core", 2)).toEqual(["MD+1", "MD+2"]);
  });
});

describe("en enskild vecka", () => {
  const monday = day(9);
  it("ändrar bara den veckan", () => {
    const a = setWeek(normal(4), monday, START, { n: 3 });
    const weeks = [2, 9, 16].map((d) => showPlan(day(d), 7, facts(7, { amount: a }), {}).filter((x) => x.session).length);
    expect(weeks).toEqual([4, 3, 4]);
    expect(showPlan(START, 30, facts(7, { amount: setWeek(a, monday, START, null) }), {})).toEqual(showPlan(START, 30, facts(7, { amount: normal(4) }), {}));
  });

  it("egna valda pass går före antalet", () => {
    const a = setWeek(normal(2), monday, START, { only: ["MD+1", "MD+3", "MD-1"] });
    expect(str(facts(7, { amount: a }), {}, 8, 14)).toBe("Vila MD+1 Vila MD+3 Vila MD-1 MD");
    expect(passesInWeek(monday, facts(7, { amount: a }), {}).map((p) => `${p.key}${p.kept ? "" : "-"}`)).toEqual(["MD+1", "MD+2-", "MD+3", "MD-2-", "MD-1"]);
  });
});

describe("dagar som har varit", () => {
  it("ändras inte när antalet ändras mitt i veckan, men räknas in", () => {
    // Onsdag: måndag och tisdag är redan MD+1 och MD+2.
    const now = at(4, facts(7));
    const p = proposeAmount(now, normal(3, day(4)))!;
    expect(str(p.facts, savedWith(p, 0, true))).toBe("Vila MD+1 MD+2 Vila Vila MD-1 MD");
    expect(str(p.facts, now.saved)).toBe("Vila MD+1 MD+2 Vila Vila MD-1 MD");
    expect(Object.keys(viewProposal(now, p, 0).before).slice(0, 2)).toEqual([day(4), day(5)]);
  });

  it("höjt antal ger tillbaka passen framåt men inte bakåt", () => {
    const f = facts(7, { amount: normal(3) });
    const approved = approveShown(at(1, f), cycleAt(f, day(1)));
    const now = at(4, f, approved);
    const p = proposeAmount(now, setNormal(f.amount!, day(4), 5))!;
    expect(str(p.facts, savedWith(p, 0, true))).toBe("Vila MD+1 Vila MD+3 MD-2 MD-1 MD");
  });

  it("frågar inte när inget pass påverkas", () => {
    expect(proposeAmount(at(4, facts(7)), normal(6, day(4)))).toBeNull();
  });

  it("andra ändringar mitt i veckan rör inte dagar som varit", () => {
    for (const gap of [5, 7, 10, 13])
      for (const n of [2, 3, 4])
        for (let t = 2; t < gap; t += 2) {
          const f = facts(gap, { amount: normal(n) });
          const now = at(t, f);
          const was = str(f, {}, 1, t - 1);
          for (let c = t; c < gap; c += 3) {
            const r = proposeChange(now, { ...f, access: setDate(open, day(c), false) });
            const saved = r.proposal ? savedWith(r.proposal, 0) : r.saved;
            const g = { ...f, access: setDate(open, day(c), false) };
            expect(`${gap} ${n} ${t} ${c} ${str(g, saved, 1, t - 1)}`).toBe(`${gap} ${n} ${t} ${c} ${was}`);
            expect(showPlan(day(c), 1, g, saved)[0].session).toBe(false);
          }
          const m = { ...f, matches: [{ date: START }, { date: day(gap + 1) }, { date: day(gap * 2) }] };
          const r = proposeChange(now, m);
          expect(str(m, r.proposal ? savedWith(r.proposal, 0) : r.saved, 1, t - 1)).toBe(was);
        }
  }, 30_000);
});

describe("egna ändringar", () => {
  it("ett pass som spelaren lägger till på en ledig dag tränger inte undan ett annat", () => {
    const f = facts(7, { amount: normal(3) });
    const saved = savedWith(changeDay(at(1, f), day(3), "MD+2"), 0);
    expect(str(f, saved)).toBe("Vila MD+1 MD+2 Vila MD-2 MD-1 MD");
    // Ett nytt lägre antal räknar in det igen.
    const p = proposeAmount(at(1, f, saved), setNormal(f.amount!, day(1), 2))!;
    expect(showPlan(day(2), 7, p.facts, savedWith(p, 0)).filter((d) => d.session)).toHaveLength(2);
  });

  it("att byta ett pass mot ett annat ger inte fler pass", () => {
    for (let n = 2; n <= 5; n++)
      for (const role of ["MD+2", "MD+3", "rest"] as const) {
        const f = facts(9, { amount: normal(n) });
        const date = showPlan(day(2), 5, f, {}).find((d) => d.session)?.date;
        if (!date) continue;
        const p = changeDay(at(1, f), date, role);
        expect(showPlan(day(2), 7, f, savedWith(p, 0)).filter((d) => d.session).length).toBeLessThanOrEqual(n);
      }
  });

  it("andra förslag ser aldrig likadana ut", () => {
    for (const gap of [7, 9, 11, 13]) {
      const f = facts(gap, { amount: normal(3) });
      const p = otherProposals(at(1, f), cycleAt(f, day(1)), []);
      const looks = [str(f, {}, 1, gap), ...(p?.options ?? []).map((_, i) => str(f, savedWith(p!, i), 1, gap))];
      expect(new Set(looks).size).toBe(looks.length);
    }
  });

  it("ett missat pass som flyttas räknas en gång", () => {
    const f = facts(7, { amount: normal(3) });
    const now = at(3, f);
    const p = moveMissed(now, day(2), day(4))!;
    expect(str(f, savedWith(p, 0))).toBe("Vila MD+1 Vila MD+1 MD-2 MD-1 MD");
  });
});

it("veckan slutar på söndag", () => {
  expect(weekEnd("2027-01-06")).toBe("2027-01-10");
  expect(weekStartISO("2027-01-10")).toBe("2027-01-04");
  const a: TrainingAmount = setNormal(setNormal(NO_LIMIT, day(1), 3), day(1), 4);
  expect(a.normal).toHaveLength(1);
});
