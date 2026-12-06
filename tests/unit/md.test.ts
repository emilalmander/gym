import { describe, expect, it } from "vitest";
import { mdForDate, mdSortKey, planDays, planWeek, type FieldInput, type MatchInput } from "@/lib/md";

// Januari 2027: måndag 4, lördag 9, lördag 16 osv.
const MON = "2027-01-04";
const m = (date: string, opponent = "Motstånd"): MatchInput => ({ date, opponent });
const summary = (days: ReturnType<typeof planWeek>) => days.map((d) => `${d.label}:${d.type}`);

describe("vanlig vecka med match på lördag", () => {
  const matches = [m("2027-01-02"), m("2027-01-09"), m("2027-01-16")];

  it("ger MD+1 … MD-1 och ett huvudpass", () => {
    expect(summary(planWeek(MON, matches))).toEqual([
      "MD+2:reload", // mån
      "MD-4:main", // tis
      "MD-3:reload", // ons – inte två tunga dagar i rad
      "MD-2:power", // tor
      "MD-1:activation", // fre
      "MD:match", // lör
      "MD+1:recovery", // sön
    ]);
  });

  it("markerar dagen som lättades", () => {
    const wed = planWeek(MON, matches)[2];
    expect(wed.eased).toBe(true);
    expect(wed.dNext).toBe(3);
    expect(wed.dPrev).toBe(4);
  });

  it("flyttar huvudpasset om MD-4 har tuff planträning", () => {
    const field: FieldInput[] = [{ date: "2027-01-05", intensity: "hard" }];
    const week = planWeek(MON, matches, field);
    expect(week[1].type).toBe("reload");
    expect(week[1].eased).toBe(true);
    expect(week[2].type).toBe("main");
    expect(week[2].avoidHeavyLowerBody).toBe(false);
  });

  it("tuff planträning på både MD-4 och MD-3 behåller MD-4 men varnar för tung underkropp", () => {
    const field: FieldInput[] = [
      { date: "2027-01-05", intensity: "hard" },
      { date: "2027-01-06", intensity: "hard" },
    ];
    const week = planWeek(MON, matches, field);
    expect(week[1].type).toBe("main");
    expect(week[1].avoidHeavyLowerBody).toBe(true);
    expect(week[2].type).toBe("reload");
  });

  it("lätt och normal planträning påverkar inte förslaget, den hårdaste räknas", () => {
    const light = planWeek(MON, matches, [{ date: "2027-01-05", intensity: "light" }]);
    expect(light[1].type).toBe("main");
    expect(light[1].field).toBe("light");
    const both = planWeek(MON, matches, [
      { date: "2027-01-05", intensity: "light" },
      { date: "2027-01-05", intensity: "hard" },
    ]);
    expect(both[1].field).toBe("hard");
  });

  it("matchdagen har motståndet", () => {
    expect(planWeek(MON, matches)[5].opponents).toEqual(["Motstånd"]);
  });
});

describe("match på söndag och nästa på lördag (glapp 6)", () => {
  it("har plats för ett huvudpass på MD-3", () => {
    const week = planWeek(MON, [m("2027-01-03"), m("2027-01-09")]);
    expect(summary(week).slice(0, 6)).toEqual([
      "MD+1:recovery",
      "MD+2:reload",
      "MD-3:main",
      "MD-2:power",
      "MD-1:activation",
      "MD:match",
    ]);
  });
});

describe("två matcher i veckan (tätt)", () => {
  it("onsdag och lördag: bara återhämtning och aktivering mellan matcherna", () => {
    const week = planWeek(MON, [m("2027-01-02"), m("2027-01-06"), m("2027-01-09")]);
    expect(summary(week)).toEqual([
      "MD-2:recovery", // mån: lör → ons är fyra dagar = tätt
      "MD-1:activation",
      "MD:match",
      "MD-2:recovery", // tor: dagen efter
      "MD-1:activation",
      "MD:match",
      "MD+1:recovery",
    ]);
    expect(week[3].compressed).toBe(true);
    expect(week[3].extraLabel).toBe("MD+1");
  });

  it("när två etiketter krockar styr nästa match", () => {
    // Match lör och mån: söndagen är både MD+1 och MD-1.
    const sun = mdForDate("2027-01-10", [m("2027-01-09"), m("2027-01-11")]);
    expect(sun.label).toBe("MD-1");
    expect(sun.extraLabel).toBe("MD+1");
    expect(sun.type).toBe("activation");
    expect(sun.compressed).toBe(true);
  });

  it("fem dagar mellan matcherna är inte tätt men ger inget huvudpass", () => {
    const days = planDays("2027-01-10", 4, [m("2027-01-09"), m("2027-01-14")]);
    expect(summary(days)).toEqual(["MD+1:recovery", "MD+2:reload", "MD-2:power", "MD-1:activation"]);
    expect(days[1].extraLabel).toBe("MD-3");
    expect(days.some((d) => d.type === "main")).toBe(false);
  });
});

describe("cup och dubbelmatcher", () => {
  const cup = [m("2027-01-08", "A"), m("2027-01-09", "B"), m("2027-01-09", "C"), m("2027-01-10", "D")];

  it("varje matchdag är MD, även två matcher samma dag", () => {
    const week = planWeek(MON, cup);
    expect(week.slice(4).map((d) => d.label)).toEqual(["MD", "MD", "MD"]);
    expect(week[5].opponents).toEqual(["B", "C"]);
  });

  it("dagen efter sista matchen är MD+1", () => {
    expect(mdForDate("2027-01-11", cup)).toMatchObject({ label: "MD+1", type: "recovery" });
  });

  it("dagarna före cupen följer första matchen", () => {
    const week = planWeek(MON, cup);
    expect(summary(week.slice(0, 4))).toEqual(["MD-4:main", "MD-3:reload", "MD-2:power", "MD-1:activation"]);
  });
});

describe("veckor utan match", () => {
  it("blir utvecklingsveckor med tunga dagar varvade med måttliga", () => {
    const week = planWeek(MON, []);
    expect(week.every((d) => d.label === "UTV")).toBe(true);
    expect(week.map((d) => d.type)).toEqual([
      "development",
      "reload",
      "development",
      "reload",
      "development",
      "reload",
      "recovery",
    ]);
    expect(week.every((d) => !d.compressed && d.dNext === null && d.dPrev === null)).toBe(true);
  });

  it("matcher långt bort ger etikett inom en vecka men annars UTV", () => {
    const days = planDays(MON, 7, [m("2027-01-16")]);
    expect(days[0].label).toBe("UTV"); // 12 dagar kvar
    expect(days[5].label).toBe("MD-7");
  });

  it("aldrig två tunga dagar i rad, inte heller när utvecklingsveckan möter en matchvecka", () => {
    // Utvecklingsdag fredag 8/1 följs av MD-4 lördag 9/1 (match onsdag 13/1).
    const days = planDays(MON, 14, [m("2027-01-13")]);
    for (let i = 1; i < days.length; i++) {
      const heavy = (t: string) => t === "main" || t === "development";
      expect(heavy(days[i - 1].type) && heavy(days[i].type), days[i].date).toBe(false);
    }
  });

  it("samma dag får samma svar oavsett vilket fönster man tittar på", () => {
    const matches = [m("2027-01-13"), m("2027-01-23")];
    const a = planDays("2027-01-01", 30, matches);
    for (let i = 0; i < 30; i++) {
      const single = mdForDate(a[i].date, matches);
      expect(single.type, a[i].date).toBe(a[i].type);
      expect(single.label).toBe(a[i].label);
    }
  });
});

describe("hjälpfunktioner", () => {
  it("planWeek börjar alltid på måndag", () => {
    expect(planWeek("2027-01-07", [])[0].date).toBe(MON);
    expect(planWeek("2027-01-10", [])[6].date).toBe("2027-01-10");
  });

  it("sorterar MD-dagar från MD-4 till MD+2", () => {
    const labels = ["MD+1", "UTV", "MD", "MD-1", "MD-4", "MD+2"];
    expect([...labels].sort((a, b) => mdSortKey(a) - mdSortKey(b))).toEqual(["MD-4", "MD-1", "MD", "MD+1", "MD+2", "UTV"]);
  });

  it("räknar svensk tid över årsskiftet och sommartid", () => {
    expect(mdForDate("2026-12-31", [m("2027-01-02")]).label).toBe("MD-2");
    expect(mdForDate("2027-03-27", [m("2027-03-29")]).label).toBe("MD-2"); // sommartid börjar 28/3
  });
});
