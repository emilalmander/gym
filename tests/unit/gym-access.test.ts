import { describe, expect, it } from "vitest";
import { closeWeekday, closedDates, isGymAvailable, openWeekday, planWithAccess, proposeForAccess, setDate, type GymAccess } from "@/lib/gym-access";

// Lördag 2 januari 2027 till lördag 9 januari. Idag är måndag 4 januari (MD+1).
const TODAY = "2027-01-04";
const input = { matches: [{ date: "2027-01-02" }, { date: "2027-01-09" }, { date: "2027-01-16" }] };
const open: GymAccess = { weekly: [], dates: {} };
const labels = (a: GymAccess, i = input) => planWithAccess("2027-01-02", 8, i, a).map((d) => d.label || "–").join(" ");

describe("tillgänglighet", () => {
  it("gym finns alla dagar från början", () => expect(closedDates(open, "2027-01-01", "2027-01-31")).toEqual([]));

  it("återkommande veckodag gäller bara sin period", () => {
    const a = closeWeekday(open, 1, "2027-01-05", "2027-01-12");
    expect(closedDates(a, "2026-12-20", "2027-01-31")).toEqual(["2027-01-05", "2027-01-12"]);
  });

  it("en enstaka dag går före och ändrar inte den återkommande", () => {
    const weekly = closeWeekday(open, 1, TODAY);
    const a = setDate(weekly, "2027-01-05", true);
    expect(isGymAvailable(a, "2027-01-05")).toBe(true);
    expect(isGymAvailable(a, "2027-01-12")).toBe(false);
    expect(a.weekly).toEqual(weekly.weekly);
    expect(setDate(a, "2027-01-05", false)).toEqual(weekly);
  });

  it("att öppna en veckodag ändrar inte det som varit", () => {
    const a = openWeekday(closeWeekday(open, 1, "2027-01-01"), 1, "2027-01-10");
    expect(closedDates(a, "2027-01-01", "2027-01-31")).toEqual(["2027-01-05"]);
    expect(openWeekday(closeWeekday(open, 1, TODAY), 1, TODAY).weekly).toEqual([]);
  });

  it("samma veckodag stängs inte två gånger", () => {
    const a = closeWeekday(closeWeekday(open, 1, "2027-01-01"), 1, TODAY, "2027-02-01");
    expect(a.weekly).toEqual([{ weekday: 1, from: "2027-01-01", to: "2027-02-01" }]);
  });
});

describe("matchcykeln med tillgänglighet", () => {
  it("handbollsträning ändrar inte vilka dagar som får pass", () => {
    const withField = { ...input, field: [{ date: "2027-01-06", intensity: "hard" as const }] };
    expect(labels(open, withField)).toBe(labels(open));
    expect(planWithAccess("2027-01-06", 1, withField, open)[0].field).toBe("hard");
  });

  it("dagar utan gym får inget pass och resten räknas om", () => {
    expect(labels(setDate(open, "2027-01-08", false))).toBe("MD Vila MD+1 MD+2 MD-2 MD-1 – MD");
  });

  it("samma cykel oavsett fönster, även vid långa uppehåll", () => {
    const long = { matches: [{ date: "2027-01-02" }, { date: "2027-03-20" }] };
    const a = closeWeekday(open, 2, "2027-01-01");
    const all = planWithAccess("2027-01-02", 78, long, a);
    for (const i of [0, 30, 77]) expect(planWithAccess(all[i].date, 1, long, a)[0]).toEqual(all[i]);
  });
});

describe("förslag", () => {
  it("frågar inte när cykeln inte påverkas", () => {
    expect(proposeForAccess(TODAY, input, open, open)).toBeNull();
    expect(proposeForAccess(TODAY, input, open, setDate(open, "2027-01-09", false))).toBeNull(); // matchdag
    expect(proposeForAccess(TODAY, input, open, setDate(open, "2027-01-10", false))).toBeNull(); // vila efter match
    expect(proposeForAccess(TODAY, input, open, setDate(open, "2027-01-03", false))).toBeNull(); // redan varit
  });

  it("frågar inte när en planerad vilodag blir en dag utan gym", () => {
    const long = { matches: [{ date: "2027-01-02" }, { date: "2027-01-12" }] };
    const rest = planWithAccess(TODAY, 9, long, open).find((d) => d.label === "Vila")!;
    expect(proposeForAccess(TODAY, long, open, setDate(open, rest.date, false))).toBeNull();
  });

  it("visar hela perioden till nästa match och vad som ändras", () => {
    const p = proposeForAccess(TODAY, input, open, setDate(open, "2027-01-08", false))!;
    expect(p.days[0].date).toBe(TODAY);
    expect(p.days.at(-1)!.date).toBe("2027-01-09");
    expect(Object.fromEntries(Object.entries(p.before).map(([d, x]) => [d, x.label]))).toEqual({
      "2027-01-06": "MD+3",
      "2027-01-07": "MD-2",
      "2027-01-08": "MD-1",
    });
  });

  it("lägre volym räknas som en ändring bara i pass där volymen sänks", () => {
    const p = proposeForAccess(TODAY, input, open, setDate(open, "2027-01-05", false))!;
    // Kvar: MD+1 (lägre volym) och tre pass till, varav MD-2 och MD-1 är oförändrade.
    expect(Object.keys(p.before)).not.toContain("2027-01-08");
  });

  it("visar fram till matchen efter ändringen när den ligger i en senare cykel", () => {
    const p = proposeForAccess(TODAY, input, open, setDate(open, "2027-01-13", false))!;
    expect(p.days.at(-1)!.date).toBe("2027-01-16");
  });
});
