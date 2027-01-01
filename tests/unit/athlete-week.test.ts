import { describe, expect, it } from "vitest";
import { PASS_TYPES, placePasses, remainingCount, replanWeek, suggestWeek, weightsFor, type AthleteGoal, type PassType, type Profile, type Week } from "@/lib/athlete-week";
import { addDays } from "@/lib/dates";

const MON = "2027-01-04";
const all = Array.from({ length: 7 }, (_, i) => addDays(MON, i));
const profile = (top: AthleteGoal | null = null, over: Partial<Profile> = {}): Profile => ({ goals: top ? [top] : [], top, focus: [], main: null, ...over });
const S: Record<PassType, string> = { strength: "S", power: "P", explosive: "E", core: "B", mobility: "R" };
const str = (w: Week) => all.map((d) => (w[d] ? S[w[d]] : "-")).join("");
const mix = (w: Week) => Object.values(w).map((t) => S[t]).sort().join("");

function ok(week: Week) {
  for (const [d, t] of Object.entries(week)) {
    const before = week[addDays(d, -1)];
    if (t === "strength") expect(before).not.toBe("strength");
    if (t === "explosive") expect(before).not.toBe("strength");
  }
}

describe("appens förslag", () => {
  it("följer reglerna och håller antalet för alla mål, antal och dagar", () => {
    for (const top of [null, "starkare", "explosiv", "skadefri", "rorlig", "bal", "vana"] as const)
      for (let n = 1; n <= 6; n++)
        for (let mask = 1; mask < 128; mask += 21) {
          const days = all.filter((_, i) => mask & (1 << i));
          const { options } = suggestWeek(days, n, profile(top));
          for (const o of options) {
            ok(o.days);
            expect(Object.keys(o.days).every((d) => days.includes(d))).toBe(true);
            expect(Object.keys(o.days).length).toBe(Math.min(n, days.length));
          }
        }
  }, 30_000);

  it("målet styr blandningen", () => {
    const of = (top: AthleteGoal | null, n: number) => mix(suggestWeek(all, n, profile(top)).options[0].days);
    expect(of(null, 4)).toBe("BPSS");
    expect(of("starkare", 3)).toBe("PSS");
    expect(of("explosiv", 3)).toBe("EPS");
    expect(of("rorlig", 3)).toContain("R");
    expect(of("bal", 3)).toContain("B");
  });

  it("en tyngdpunkt ger mer av den kvaliteten men låser inte veckan", () => {
    const p = profile("starkare", { focus: ["core", "explosive"], main: "core" });
    expect(weightsFor(p).core).toBeGreaterThan(weightsFor(p).explosive);
    const types = new Set(Object.values(suggestWeek(all, 4, p).options[0].days));
    expect(types.has("core")).toBe(true);
    expect(types.size).toBeGreaterThan(1);
  });

  it("tar hänsyn till söndagens pass veckan före", () => {
    const { options } = suggestWeek(all, 3, profile("starkare"), { [addDays(MON, -1)]: "strength" });
    expect(options[0].days[MON]).not.toBe("strength");
  });

  it("sprider passen över veckan", () => {
    expect(str(suggestWeek(all, 3, profile()).options[0].days)).toBe("S-P-S--");
  });

  it("föreslår inte passtyper som inte går att göra", () => {
    const { options } = suggestWeek(all, 5, profile("explosiv", { without: ["explosive", "power"] }));
    expect(mix(options[0].days)).toMatch(/^[BSR]{5}$/);
  });

  it("alternativen är olika", () => {
    const { options } = suggestWeek(all, 4, profile());
    expect(new Set(options.map((o) => str(o.days))).size).toBe(5);
  });
});

describe("egna valda pass", () => {
  it("läggs ut på lediga dagar", () => {
    const { options, left } = placePasses(all, ["strength", "strength", "mobility", "explosive"]);
    expect(left).toEqual([]);
    expect(mix(options[0].days)).toBe("ERSS");
    ok(options[0].days);
  });
  it("det som inte ryms med återhämtning lämnas utanför", () => {
    const { options, left } = placePasses(all.slice(0, 2), ["strength", "strength"]);
    expect(left).toEqual(["strength"]);
    expect(mix(options[0].days)).toBe("S");
  });
  it("utan lediga dagar blir allt över", () => {
    expect(placePasses([], ["core"]).left).toEqual(["core"]);
  });
});

describe("missat pass och påbörjad vecka", () => {
  it("flyttar in passet och låter resten ligga kvar när det går", () => {
    const rest: Week = { [all[4]]: "core" };
    const p = replanWeek(all.slice(2), rest, "strength")!;
    expect(p.options[0].days[all[4]]).toBe("core");
    expect(mix(p.options[0].days)).toBe("BS");
  });
  it("hittar den ingen plats säger den det", () => {
    expect(replanWeek([all[4], all[5]], { [all[4]]: "strength" }, "strength")).toBeNull();
  });
  it("tar inte igen missade pass när veckan redan har börjat", () => {
    expect(remainingCount(4, 0, 7, 7)).toBe(4);
    expect(remainingCount(4, 0, 3, 7)).toBe(2);
    expect(remainingCount(4, 3, 5, 7)).toBe(1);
    expect(remainingCount(4, 4, 2, 7)).toBe(0);
    expect(remainingCount(4, 0, 3, 3)).toBe(3);
  });
  it("känner alla passtyper", () => expect(PASS_TYPES).toHaveLength(5));
});
