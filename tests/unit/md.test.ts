import { describe, expect, it } from "vitest";
import { mdForDate, mdSortKey, planDays, planWeek, type FieldInput, type MatchInput } from "@/lib/md";

// Januari 2027: måndag 4, lördag 9, lördag 16 osv.
const MON = "2027-01-04";
const m = (date: string, opponent = "Motstånd", playedLittle = false): MatchInput => ({ date, opponent, playedLittle });
const team = (...dates: string[]): FieldInput[] => dates.map((date) => ({ date, intensity: "normal", kind: "team" }));
const summary = (days: { label: string; type: string }[]) => days.map((d) => `${d.label || "–"}:${d.type}`);

// Laget tränar mån, tis, tor och fre.
const TEAM_WEEK = team("2027-01-04", "2027-01-05", "2027-01-07", "2027-01-08", "2027-01-11", "2027-01-12", "2027-01-14", "2027-01-15");
const SATURDAYS = [m("2027-01-02"), m("2027-01-09"), m("2027-01-16")];

describe("vanlig vecka med match på lördag", () => {
  it("söndag vila, sedan MD+1, MD+2, MD-2, MD-1 på lagets träningsdagar", () => {
    expect(summary(planWeek(MON, SATURDAYS, TEAM_WEEK))).toEqual([
      "MD+1:heavy", // mån
      "MD+2:power", // tis
      "–:rest", // ons – ingen träning
      "MD-2:explosive", // tor
      "MD-1:priming", // fre
      "MD:match", // lör
      "Vila:recovery", // sön
    ]);
  });

  it("MD-etiketterna räknar pass, inte kalenderdagar", () => {
    // Laget tränar bara mån och tor: MD+1 hamnar fem dagar före matchen.
    const week = planWeek(MON, SATURDAYS, team("2027-01-04", "2027-01-07"));
    expect(summary(week)).toEqual(["MD-2:explosive", "–:rest", "–:rest", "MD-1:priming", "–:rest", "MD:match", "Vila:recovery"]);
  });

  it("tre passdagar ger MD+1, MD-2 och MD-1 – nästa match styr", () => {
    const week = planWeek(MON, SATURDAYS, team("2027-01-04", "2027-01-06", "2027-01-08"));
    expect(summary(week).filter((s) => !s.startsWith("–"))).toEqual([
      "MD+1:heavy",
      "MD-2:explosive",
      "MD-1:priming",
      "MD:match",
      "Vila:recovery",
    ]);
    expect(week[0].compressed).toBe(true);
  });

  it("fler passdagar än fyra: pass däremellan blir korta extrapass (MD+3)", () => {
    const week = planWeek(MON, SATURDAYS, team("2027-01-04", "2027-01-05", "2027-01-06", "2027-01-07", "2027-01-08"));
    expect(summary(week).slice(0, 5)).toEqual(["MD+1:heavy", "MD+2:power", "MD+3:extra", "MD-2:explosive", "MD-1:priming"]);
  });

  it("utan inlagd träning räknas alla dagar mellan matcherna", () => {
    expect(summary(planWeek(MON, SATURDAYS))).toEqual([
      "MD+1:heavy",
      "MD+2:power",
      "MD+3:extra",
      "MD-2:explosive",
      "MD-1:priming",
      "MD:match",
      "Vila:recovery",
    ]);
  });

  it("eget gympass räknas som passdag", () => {
    const fields: FieldInput[] = [...team("2027-01-07", "2027-01-08"), { date: "2027-01-05", kind: "gym" }];
    const week = planWeek(MON, SATURDAYS, fields);
    expect(week[1]).toMatchObject({ label: "MD+1", plannedGym: true, field: null });
  });

  it("tuff planträning samma dag som tung styrka: undvik tung underkropp", () => {
    const fields: FieldInput[] = [{ date: "2027-01-04", intensity: "hard" }, ...team("2027-01-05", "2027-01-07", "2027-01-08")];
    const week = planWeek(MON, SATURDAYS, fields);
    expect(week[0]).toMatchObject({ type: "heavy", field: "hard", avoidHeavyLowerBody: true });
    expect(week[1].avoidHeavyLowerBody).toBe(false);
  });
});

describe("spelade lite eller inte alls", () => {
  it("dagen efter matchen blir ett extra tungt pass i stället för vila, resten av cykeln är densamma", () => {
    const matches = [m("2027-01-02", "A", true), m("2027-01-09")];
    const week = planDays("2027-01-03", 7, matches, TEAM_WEEK);
    expect(summary(week)).toEqual([
      "Extra:compensation",
      "MD+1:heavy",
      "MD+2:power",
      "–:rest",
      "MD-2:explosive",
      "MD-1:priming",
      "MD:match",
    ]);
  });

  it("vid dubbelmatch samma dag räknas det bara om spelaren spelade lite i båda", () => {
    const one = [m("2027-01-09", "A", true), m("2027-01-09", "B", false)];
    expect(mdForDate("2027-01-10", one).type).toBe("recovery");
    const both = [m("2027-01-09", "A", true), m("2027-01-09", "B", true)];
    expect(mdForDate("2027-01-10", both).type).toBe("compensation");
  });
});

describe("två matcher i veckan (tätt)", () => {
  it("onsdag och lördag: vila, sedan bara MD-2 och MD-1", () => {
    const week = planWeek(MON, [m("2027-01-02"), m("2027-01-06"), m("2027-01-09")]);
    expect(summary(week)).toEqual([
      "MD-2:explosive", // mån (söndag var vila)
      "MD-1:priming",
      "MD:match",
      "Vila:recovery", // tor
      "MD-1:priming", // fre – bara en passdag kvar
      "MD:match",
      "Vila:recovery",
    ]);
    expect(week[4].compressed).toBe(true);
  });

  it("match lördag och måndag: söndagen är vila, inget gympass", () => {
    expect(mdForDate("2027-01-10", [m("2027-01-09"), m("2027-01-11")]).type).toBe("recovery");
  });
});

describe("cup och dubbelmatcher", () => {
  const cup = [m("2027-01-08", "A"), m("2027-01-09", "B"), m("2027-01-09", "C"), m("2027-01-10", "D")];

  it("varje matchdag är MD, även två matcher samma dag", () => {
    const week = planWeek(MON, cup);
    expect(week.slice(4).map((d) => d.label)).toEqual(["MD", "MD", "MD"]);
    expect(week[5].opponents).toEqual(["B", "C"]);
  });

  it("dagen efter sista matchen är vila och sedan kommer MD+1", () => {
    const after = planDays("2027-01-11", 2, [...cup, m("2027-01-16")]);
    expect(summary(after)).toEqual(["Vila:recovery", "MD+1:heavy"]);
  });

  it("veckan före cupen följer första matchen", () => {
    const week = planWeek(MON, [m("2027-01-01"), ...cup], TEAM_WEEK);
    // Tre passdagar (mån, tis, tor) före fredagens match: MD+1, MD-2 och MD-1.
    expect(summary(week.slice(0, 4))).toEqual(["MD+1:heavy", "MD-2:explosive", "–:rest", "MD-1:priming"]);
  });
});

describe("veckor utan match", () => {
  it("utvecklingspass som varvar tung styrka och kraft på mån, tis, tor och fre", () => {
    expect(summary(planWeek(MON, []))).toEqual([
      "UTV:heavy",
      "UTV:power",
      "–:rest",
      "UTV:heavy",
      "UTV:power",
      "–:rest",
      "–:rest",
    ]);
  });

  it("utvecklingspass följer lagets träningsdagar när de finns", () => {
    const week = planWeek(MON, [], team("2027-01-05", "2027-01-06", "2027-01-09"));
    expect(summary(week).filter((s) => s.startsWith("UTV"))).toEqual(["UTV:heavy", "UTV:power", "UTV:heavy"]);
  });

  it("långt uppehåll mellan två matcher: varva tungt och kraft, lätt pass före MD-2", () => {
    const days = planDays("2027-01-03", 13, [m("2027-01-02"), m("2027-01-16")]);
    expect(summary(days)).toEqual([
      "Vila:recovery", // sön 3
      "MD+1:heavy",
      "MD+2:power",
      "MD+3:heavy",
      "MD+4:power",
      "MD+5:heavy",
      "MD+6:power",
      "MD+7:heavy", // mån 11
      "MD+8:power",
      "MD+9:heavy",
      "MD+10:extra",
      "MD-2:explosive",
      "MD-1:priming",
    ]);
  });

  it("samma dag får samma svar oavsett vilket fönster man tittar på", () => {
    const matches = [m("2027-01-13"), m("2027-01-30")];
    const fields = team("2027-01-05", "2027-01-08", "2027-01-11", "2027-01-15", "2027-01-19", "2027-01-27");
    const a = planDays("2026-12-28", 42, matches, fields);
    for (const day of a) {
      const single = mdForDate(day.date, matches, fields);
      expect(`${single.label}:${single.type}`, day.date).toBe(`${day.label}:${day.type}`);
    }
  });
});

describe("hjälpfunktioner", () => {
  it("planWeek börjar alltid på måndag", () => {
    expect(planWeek("2027-01-07", [])[0].date).toBe(MON);
    expect(planWeek("2027-01-10", [])[6].date).toBe("2027-01-10");
  });

  it("sorterar MD-dagar från MD+1 till MD-1", () => {
    const labels = ["MD-1", "UTV", "MD+2", "MD-2", "Extra", "MD+1", "MD+3"];
    expect([...labels].sort((a, b) => mdSortKey(a) - mdSortKey(b))).toEqual(["MD+1", "MD+2", "MD+3", "MD-2", "MD-1", "Extra", "UTV"]);
  });

  it("fungerar över årsskiftet", () => {
    expect(mdForDate("2026-12-31", [m("2027-01-02")], team("2026-12-29", "2026-12-31")).label).toBe("MD-1");
  });
});

describe("vilodag efter match (inställning)", () => {
  const SUN = "2027-01-03";
  it("Ja (standard): vila dagen efter", () => {
    expect(summary(planDays(SUN, 1, SATURDAYS, TEAM_WEEK))).toEqual(["Vila:recovery"]);
  });

  it("Nej, aldrig: dagen efter match är tung styrka och resten räknas om", () => {
    expect(summary(planDays(SUN, 6, SATURDAYS, TEAM_WEEK, { restAfterMatch: "never" }))).toEqual([
      "MD+1:heavy", // sön
      "MD+2:power", // mån
      "MD+3:extra", // tis
      "–:rest", // ons
      "MD-2:explosive", // tor
      "MD-1:priming", // fre
    ]);
  });

  it("Nej: dagen efter är en passdag bara om laget tränar då", () => {
    expect(summary(planDays(SUN, 1, SATURDAYS, TEAM_WEEK, { restAfterMatch: "no" }))).toEqual(["Vila:recovery"]);
    expect(summary(planDays(SUN, 1, SATURDAYS, [...TEAM_WEEK, ...team(SUN)], { restAfterMatch: "no" }))).toEqual(["MD+1:heavy"]);
  });

  it("Oftast: vila vid en match i veckan, passdag dagen efter vid tät matchning", () => {
    expect(summary(planDays(SUN, 1, SATURDAYS, TEAM_WEEK, { restAfterMatch: "mostly" }))).toEqual(["Vila:recovery"]);
    // Match onsdag och lördag: torsdagen blir en passdag.
    const tight = [m("2027-01-06"), m("2027-01-09")];
    const [thu] = planDays("2027-01-07", 1, tight, TEAM_WEEK, { restAfterMatch: "mostly" });
    expect(thu.session).toBe(true);
    const [thuAlways] = planDays("2027-01-07", 1, tight, TEAM_WEEK);
    expect(thuAlways.type).toBe("recovery");
  });

  it("spelade lite: kompensationspass även när dagen efter blir vila", () => {
    expect(summary(planDays(SUN, 1, [m("2027-01-02", "X", true), ...SATURDAYS.slice(1)], TEAM_WEEK, { restAfterMatch: "no" }))).toEqual(["Extra:compensation"]);
  });
});

describe("egna justeringar i kalendern", () => {
  it("en dag man inte kan träna tas bort och passen räknas om", () => {
    const week = planWeek(MON, SATURDAYS, TEAM_WEEK);
    const adjusted = planDays(MON, 7, SATURDAYS, TEAM_WEEK, { blocked: ["2027-01-05"] });
    expect(week[1].label).toBe("MD+2");
    expect(summary(adjusted)).toEqual(["MD+1:heavy", "–:rest", "–:rest", "MD-2:explosive", "MD-1:priming", "MD:match", "Vila:recovery"]);
    expect(adjusted[1].blocked).toBe(true);
  });

  it("en dag kan få en annan passtyp", () => {
    const days = planDays(MON, 7, SATURDAYS, TEAM_WEEK, { overrides: { "2027-01-06": "heavy", "2027-01-04": "rest", "2027-01-09": "heavy" } });
    expect(summary(days)[2]).toBe("Extra:heavy");
    expect(days[2].overridden).toBe(true);
    expect(summary(days)[0]).toBe("–:rest");
    expect(summary(days)[5]).toBe("MD:match"); // matchdagen går inte att ändra
  });
});
