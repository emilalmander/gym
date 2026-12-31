import { describe, expect, it } from "vitest";
import { rankGap, type GapDay } from "@/lib/cycle-planner";
import { addDays, daysBetween } from "@/lib/dates";
import { planWithAccess, setDate, type GymAccess } from "@/lib/gym-access";
import type { FieldInput } from "@/lib/md";

const START = "2027-01-02";
const open: GymAccess = { weekly: [], dates: {} };
const cycle = (gap: number, field: FieldInput[] = [], access = open) =>
  planWithAccess(START, gap + 1, { matches: [{ date: START }, { date: addDays(START, gap) }], field }, access);
const labels = (...a: Parameters<typeof cycle>) => cycle(...a).map((d) => d.label || "–").join(" ");
const days = (n: number, field: Record<number, GapDay["field"]> = {}): GapDay[] =>
  Array.from({ length: n }, (_, i) => ({ date: addDays(START, i), gym: true, field: field[i] }));
const all = (n: number) => rankGap(days(n)).map((p) => p.roles.join(" "));

describe("dagarna mellan MD+3 och MD-2", () => {
  it("två dagar: bara dokumentets två scenarier, utöver ren vila", () => {
    expect(all(2).sort()).toEqual(["MD-4 rest", "rest MD-3", "rest rest"]);
  });

  it("tre dagar: båda passen ryms och vilodagen får ligga var som helst", () => {
    const both = all(3).filter((r) => r.includes("MD-4") && r.includes("MD-3"));
    expect(both.sort()).toEqual(["MD-4 MD-3 rest", "MD-4 rest MD-3", "rest MD-4 MD-3"]);
    expect(both).toContain(all(3)[0]);
  });

  it("fyra dagar: båda passen och vila mellan dem", () => expect(all(4)[0]).toBe("MD-4 rest MD-3 rest"));

  it("tuff handboll avgör vilket scenario som väljs", () => {
    expect(rankGap(days(2, { 0: "hard" }))[0].roles).toEqual(["rest", "MD-3"]);
    expect(rankGap(days(2, { 1: "hard" }))[0].roles).toEqual(["MD-4", "rest"]);
  });

  it("dagar utan gym får aldrig pass och räknas som vila", () => {
    const d = days(3);
    d[1].gym = false;
    expect(rankGap(d)[0].roles).toEqual(["MD-4", "rest", "MD-3"]);
    for (const p of rankGap(d)) expect(p.roles[1]).toBe("rest");
  });
});

describe("hela cykeln", () => {
  it.each([
    [8, "MD Vila MD+1 MD+2 MD+3 Vila MD-2 MD-1 MD"],
    [9, "MD Vila MD+1 MD+2 MD+3 MD-4 Vila MD-2 MD-1 MD"],
    [10, "MD Vila MD+1 MD+2 MD+3 MD-4 Vila MD-3 MD-2 MD-1 MD"],
    [11, "MD Vila MD+1 MD+2 MD+3 MD-4 Vila MD-3 Vila MD-2 MD-1 MD"],
  ])("%i dagar mellan matcherna", (gap, expected) => expect(labels(gap)).toBe(expected));

  it("passtyperna följer dokumentet", () => {
    const type = Object.fromEntries(cycle(10).map((d) => [d.label, d.type]));
    expect(type).toMatchObject({ "MD+3": "extra", "MD-4": "heavy", "MD-3": "power" });
  });

  it("alla lägen följer reglerna, med olika handboll och dagar utan gym", () => {
    for (let gap = 2; gap <= 14; gap++) {
      for (let mask = 0; mask < 2 ** (gap - 1); mask += gap > 10 ? 7 : 1) {
        let access = open;
        const field: FieldInput[] = [];
        for (let i = 1; i < gap; i++) {
          if (mask & (1 << (i - 1))) access = setDate(access, addDays(START, i), false);
          else if ((mask + i) % 3 === 0) field.push({ date: addDays(START, i), intensity: i % 2 ? "hard" : "normal" });
        }
        const plan = cycle(gap, field, access);
        const at = (l: string) => plan.findIndex((d) => d.label === l);
        for (const l of ["MD+1", "MD+2", "MD+3", "MD-4", "MD-3", "MD-2", "MD-1"]) expect(plan.filter((d) => d.label === l).length).toBeLessThanOrEqual(1);
        for (const d of plan) if (d.blocked) expect(d.session).toBe(false);
        if (at("MD-4") >= 0 || at("MD-3") >= 0) {
          expect(at("MD+3")).toBeGreaterThan(0);
          expect(plan.slice(at("MD+3"), at("MD-2")).some((d) => !d.session)).toBe(true);
        }
        if (at("MD-4") >= 0) expect(at("MD-2") - at("MD-4")).toBeGreaterThan(1);
      }
    }
  });

  it("över 14 dagar: utvecklingspass högst fyra dagar i veckan och vila före MD-2", () => {
    const plan = cycle(28);
    const utv = plan.filter((d) => d.label === "UTV");
    expect(utv.length).toBeGreaterThan(4);
    for (const d of utv) expect([0, 1, 3, 4]).toContain((daysBetween("2027-01-04", d.date) + 70) % 7);
    expect(plan[plan.findIndex((d) => d.label === "MD-2") - 1].session).toBe(false);
  });
});
