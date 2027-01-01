import { describe, expect, it } from "vitest";
import { afterPattern, dayScore, frequency, liftTrend, neglected, wellTrend, type Health, type Lift } from "@/lib/coach";
import { restInstead, savedWith, showPlan, type Facts } from "@/lib/cycle-choice";
import { addDays } from "@/lib/dates";
import { NO_LIMIT, setNormal } from "@/lib/training-amount";

const T = "2027-03-01"; // måndag
const ago = (n: number) => addDays(T, -n);
const fill = (from: number, to: number, v: number): Health => Object.fromEntries(Array.from({ length: from - to + 1 }, (_, i) => [ago(from - i), { sleep: v, energy: v, rec: v, pain: 6 - v }]));

describe("hälsokollen över tid", () => {
  it("besvär är omvänt och obesvarade frågor räknas inte som 1", () => {
    expect(dayScore({ sleep: 4, energy: 4, rec: 4, pain: 2 })).toBe(4);
    expect(dayScore({ sleep: 4, energy: 4 })).toBe(4);
    expect(dayScore({ sleep: 1 })).toBeNull();
    expect(dayScore(undefined)).toBeNull();
  });
  it("en eller två dåliga dagar ger inget förslag", () => {
    expect(wellTrend({ ...fill(27, 1, 4), [T]: { sleep: 1, energy: 1, rec: 1, pain: 5 } }, T).low).toBe(false);
    expect(wellTrend({ ...fill(27, 2, 4), ...fill(1, 0, 1) }, T).low).toBe(false);
    expect(wellTrend({}, T).low).toBe(false);
  });
  it("tre låga dagar av fem räcker, och jämförs med hur man brukar må", () => {
    expect(wellTrend({ ...fill(27, 3, 4), ...fill(2, 0, 2) }, T)).toMatchObject({ low: true, personal: true, lowDays: 3 });
    // Den som alltid svarar 3 mår som vanligt.
    expect(wellTrend(fill(27, 0, 3), T).low).toBe(false);
  });
  it("med få svar krävs tydligt låga värden", () => {
    expect(wellTrend(fill(3, 0, 3), T)).toMatchObject({ low: false, personal: false });
    expect(wellTrend(fill(3, 0, 2), T)).toMatchObject({ low: true, personal: false });
  });
  it("hittar frågan som har gått ner mest", () => {
    const h: Health = { ...fill(27, 4, 4) };
    for (let i = 3; i >= 0; i--) h[ago(i)] = { sleep: 1, energy: 3, rec: 3, pain: 3 };
    expect(wellTrend(h, T).worst).toBe("sleep");
  });
});

describe("pass per vecka", () => {
  const weeks = (...n: number[]) => n.flatMap((k, i) => Array.from({ length: k }, (_, d) => addDays(ago(7 * (n.length - i)), d)));
  it("föreslår ett nytt normalt antal när tre veckor pekar åt samma håll", () => {
    expect(frequency(weeks(2, 3, 2), ago(60), T, 4)).toEqual({ weeks: [2, 3, 2], suggest: 2 });
    expect(frequency(weeks(5, 5, 5), ago(60), T, 4)?.suggest).toBe(5);
  });
  it("säger inget vid blandade veckor, en tom vecka eller kort tid", () => {
    expect(frequency(weeks(2, 4, 2), ago(60), T, 4)).toBeNull();
    expect(frequency(weeks(2, 0, 2), ago(60), T, 4)).toBeNull();
    expect(frequency(weeks(2, 2, 2), ago(10), T, 4)).toBeNull();
  });
});

it("en prioriterad kvalitet som saknas syns först med tillräckligt många pass", () => {
  const passes = Array.from({ length: 9 }, (_, i) => ({ date: ago(i * 3), type: i ? "strength" : "power" }));
  expect(neglected(passes, ["core"], T)).toEqual({ type: "core", n: 0, of: 9 });
  expect(neglected(passes, ["strength"], T)).toBeNull();
  expect(neglected(passes.slice(0, 5), ["core"], T)).toBeNull();
});

describe("styrkans utveckling", () => {
  const lifts = (...kg: number[]): Lift[] => kg.map((k, i) => ({ date: ago(7 * (kg.length - i)), slug: "a", kg: k, reps: 5 }));
  it("ser ökning och platå", () => {
    expect(liftTrend(lifts(60, 62.5, 65, 67.5), "a")?.kind).toBe("up");
    expect(liftTrend(lifts(60, 70, 70, 70, 67.5, 70), "a")?.kind).toBe("flat");
  });
  it("fler reps på samma vikt är ingen platå", () => {
    const l = lifts(60, 60, 60, 60, 60, 60).map((x, i) => ({ ...x, reps: 5 + i }));
    expect(liftTrend(l, "a")?.kind).toBe("up");
  });
  it("drar inga slutsatser av få tillfällen", () => expect(liftTrend(lifts(60, 50), "a")).toBeNull());
});

it("mönster efter en passtyp kräver flera tillfällen", () => {
  const passes = Array.from({ length: 12 }, (_, i) => ({ date: ago(2 * i + 2), type: i % 2 ? "strength" : "core" }));
  const h: Health = Object.fromEntries(passes.map((p) => [addDays(p.date, 1), { sleep: p.type === "strength" ? 2 : 4, energy: 3 }]));
  expect(afterPattern(h, passes)).toEqual({ type: "strength", n: 6 });
  expect(afterPattern(h, passes.slice(0, 6))).toBeNull();
});

it("vila i stället för ett extrapass ändrar bara den dagen", () => {
  const S = "2027-01-02";
  const d = (n: number) => addDays(S, n);
  for (const amount of [undefined, setNormal(NO_LIMIT, S, 4)]) {
    const f: Facts = { matches: [{ date: S }, { date: d(9) }, { date: d(18) }], field: [], access: { weekly: [], dates: {} }, amount };
    const now = { today: d(1), start: d(1), facts: f, saved: {} };
    const before = showPlan(d(1), 9, f, {});
    const extra = before.find((x) => ["MD+3", "MD-4", "MD-3"].includes(x.label));
    if (!extra) continue;
    const after = showPlan(d(1), 9, f, savedWith(restInstead(now, extra.date)!, 0));
    after.forEach((x, i) => expect(x.label).toBe(x.date === extra.date ? "Vila" : before[i].label));
  }
});
