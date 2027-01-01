// Extrapass och vilodagar mellan MD+3 och MD-2 – ren logik med regler och poäng.
//
// Reglerna säger vilka cykler som är rimliga, poängen vilken som är bäst.
// Samma läge ger alltid samma svar.
//
//   MD+3  core och rörlighet – läggs alltid in först när det finns plats
//   MD-4  tung styrka        – aldrig dagen före MD-2
//   MD-3  power              – först efter MD-4 eller en dag utan gympass
//
// Högst ett MD-4 och ett MD-3 per cykel, och alltid minst en dag utan
// gympass. Övriga dagar är vila: lediga dagar fylls inte.
import type { FieldIntensity } from "@/lib/md";

/** En dag mellan MD+3 och MD-2, i kalenderordning. */
export type GapDay = { date: string; gym: boolean; field?: FieldIntensity | null };
export type GapRole = "MD-4" | "MD-3" | "rest";
export type GapPlan = { roles: GapRole[]; score: number };

/** Poängen är startvärden att justera när logiken har testats i olika matchlägen. */
const SCORE = {
  "MD-4": 3,
  "MD-3": 2,
  /** Power direkt efter en dag utan gympass: pigga ben. */
  restBeforePower: 0.5,
  /** Gympass samma dag som handbollsträning. */
  field: { light: { "MD-4": 0, "MD-3": 0 }, normal: { "MD-4": -0.4, "MD-3": -0.2 }, hard: { "MD-4": -4, "MD-3": -2.5 } },
  /** Per gympass i rad utöver `maxStreak`. */
  streak: -1,
  maxStreak: 4,
  /** Hellre utspridda vilodagar än flera i rad. */
  restRun: -0.25,
  /** Vid lika: tung styrka så långt från matchen som möjligt. */
  heavyLate: -0.05,
} as const;

/** Gympass i rad före (MD+1, MD+2, MD+3) och efter (MD-2, MD-1). */
export type Around = { before: number; after: number };

/** Får rollerna ligga så här mellan MD+3 och MD-2? */
export function gapAllowed(roles: GapRole[]): boolean {
  const heavy = roles.indexOf("MD-4");
  const power = roles.indexOf("MD-3");
  if (!roles.includes("rest")) return false;
  if (heavy === roles.length - 1 && heavy >= 0) return false;
  if (heavy >= 0 && power >= 0 && power < heavy) return false;
  // Direkt efter MD+3 är power inte tillåtet: då har varken MD-4 eller vila kommit emellan.
  return power !== 0;
}

/** Poäng för dagarna mellan MD+3 och MD-2. */
export function gapScore(days: GapDay[], roles: GapRole[], around: Around): number {
  let score = 0;
  roles.forEach((role, i) => {
    if (role === "rest") return;
    score += SCORE[role];
    const field = days[i].field;
    if (field) score += SCORE.field[field][role];
    if (role === "MD-3" && roles[i - 1] === "rest") score += SCORE.restBeforePower;
    if (role === "MD-4") score += SCORE.heavyLate * i;
  });
  let streak = around.before;
  let rests = 0;
  const endStreak = () => {
    score += SCORE.streak * Math.max(0, streak - SCORE.maxStreak);
    streak = 0;
  };
  const endRest = () => {
    score += SCORE.restRun * Math.max(0, rests - 1) ** 2;
    rests = 0;
  };
  for (const role of roles) {
    if (role === "rest") {
      endStreak();
      rests++;
    } else {
      endRest();
      streak++;
    }
  }
  endRest();
  streak += around.after;
  endStreak();
  return Math.round(score * 100) / 100;
}

/** Alla rimliga sätt att lägga extrapass och vila, bäst först. */
export function rankGap(days: GapDay[], around: Around = { before: 3, after: 2 }): GapPlan[] {
  const out: GapPlan[] = [];
  const open = days.flatMap((d, i) => (d.gym ? [i] : []));
  for (const heavy of [null, ...open]) {
    for (const power of [null, ...open]) {
      if (heavy !== null && heavy === power) continue;
      const roles = days.map((_, i): GapRole => (i === heavy ? "MD-4" : i === power ? "MD-3" : "rest"));
      if (gapAllowed(roles)) out.push({ roles, score: gapScore(days, roles, around) });
    }
  }
  return out.sort((a, b) => b.score - a.score || a.roles.join().localeCompare(b.roles.join()));
}
