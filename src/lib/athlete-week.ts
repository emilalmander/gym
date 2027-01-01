// Atletens vecka – ren logik med regler och poäng, utan matcher.
//
// 1. Blandningen: mål och prioriteringar ger varje passtyp en vikt, och
//    passen delas ut en i taget så att tunga vikter får fler pass.
// 2. Placeringen: reglerna säger vilka veckor som är rimliga, poängen vilken
//    som är bäst. Samma läge ger alltid samma svar.
//
//   Styrka      aldrig två dagar i rad
//   Explosivt   aldrig dagen efter styrka, benen ska vara pigga
//   Rörlighet   räknas som vila, passar bra dagen efter styrka
//
// Går ett pass inte att placera lämnas det utanför. Återhämtning går före antal.
import { addDays, daysBetween } from "@/lib/dates";

export const PASS_TYPES = ["strength", "power", "explosive", "core", "mobility"] as const;
export type PassType = (typeof PASS_TYPES)[number];
export type AthleteGoal = "starkare" | "explosiv" | "skadefri" | "rorlig" | "bal" | "vana";
export type Profile = {
  goals: AthleteGoal[];
  top: AthleteGoal | null;
  /** Kvaliteter som användaren vill prioritera, och den som väger tyngst. */
  focus: PassType[];
  main: PassType | null;
  /** Passtyper som appen inte ska föreslå, till exempel när inga övningar passar utrustningen. */
  without?: PassType[];
};
export type Week = Record<string, PassType>;
export type WeekOption = { days: Week; score: number };

/** Startvärden att justera när logiken har testats. */
const BASE: Record<PassType, number> = { strength: 3, power: 1.6, core: 1.4, explosive: 1.2, mobility: 0.8 };
const GOAL: Record<AthleteGoal, Partial<Record<PassType, number>>> = {
  starkare: { strength: 1.7 },
  explosiv: { explosive: 1.6, power: 1.2 },
  skadefri: { core: 1.2, mobility: 0.6, strength: 0.4 },
  rorlig: { mobility: 2.4 },
  bal: { core: 2 },
  vana: {},
};
const FOCUS = 0.6;
const MAIN = 1.5;
const MAX: Record<PassType, number> = { strength: 3, power: 2, explosive: 2, core: 2, mobility: 2 };
const MAX_OPTIONS = 5;

export function weightsFor(p: Profile): Record<PassType, number> {
  const w = { ...BASE };
  for (const g of p.goals) for (const t of PASS_TYPES) w[t] += (GOAL[g][t] ?? 0) * (g === p.top ? 1 : 0.5);
  for (const t of p.focus) w[t] += t === p.main ? MAIN : FOCUS;
  return w;
}

/** Får passet ligga på dagen, med passen runt omkring? */
function allowed(week: Week, date: string, type: PassType): boolean {
  const before = week[addDays(date, -1)];
  const after = week[addDays(date, 1)];
  if (type === "strength") return before !== "strength" && after !== "strength" && after !== "explosive";
  return !(type === "explosive" && before === "strength");
}

function score(week: Week, days: string[], prior: Week, keep: Week): number {
  const at = (d: string) => week[d] ?? prior[d];
  const load = (d: string) => at(d) && at(d) !== "mobility";
  let sum = 0;
  let run = 0;
  for (let d = addDays(days[0], -3); d <= days[days.length - 1]; d = addDays(d, 1)) {
    run = load(d) ? run + 1 : 0;
    if (d < days[0]) continue;
    const t = week[d];
    const before = at(addDays(d, -1));
    if (run > 1) sum -= run > 3 ? 3 : run === 3 ? 1.5 : 0.6;
    if (t === "power" && before === "strength") sum -= 0.5;
    if (t && t === before) sum -= 1;
    if (t === "explosive" && before === "power") sum -= 0.4;
    if (t === "mobility" && before === "strength") sum += 0.3;
    if (t && keep[d] === t) sum += 0.45;
  }
  // Styrkepassen så långt isär som möjligt, och i övrigt tidigt i veckan.
  const heavy = days.filter((d) => week[d] === "strength");
  for (let i = 1; i < heavy.length; i++) sum += 0.2 * Math.min(3, daysBetween(heavy[i - 1], heavy[i]));
  for (const d of days) if (week[d]) sum -= 0.03 * daysBetween(days[0], d) * (week[d] === "strength" ? 1.5 : 1);
  return Math.round(sum * 1000) / 1000;
}

/** Alla rimliga sätt att lägga just de här passen, bäst först. `days` är lediga dagar i ordning. */
function arrange(days: string[], types: PassType[], prior: Week, keep: Week = {}): WeekOption[] {
  if (!types.length) return [{ days: {}, score: 0 }];
  if (types.length > days.length) return [];
  const left = new Map<PassType, number>();
  for (const t of types) left.set(t, (left.get(t) ?? 0) + 1);
  const out: WeekOption[] = [];
  const week: Week = {};
  const walk = (i: number, n: number) => {
    if (n === 0) {
      out.push({ days: { ...week }, score: score(week, days, prior, keep) });
      return;
    }
    if (days.length - i < n) return;
    for (const t of PASS_TYPES) {
      if (!left.get(t) || !allowed({ ...prior, ...week }, days[i], t)) continue;
      left.set(t, left.get(t)! - 1);
      week[days[i]] = t;
      walk(i + 1, n - 1);
      delete week[days[i]];
      left.set(t, left.get(t)! + 1);
    }
    walk(i + 1, n);
  };
  walk(0, types.length);
  const key = (o: WeekOption) => days.map((d) => o.days[d] ?? "~").join();
  return out.sort((a, b) => b.score - a.score || key(a).localeCompare(key(b)));
}

export type WeekPlan = {
  options: WeekOption[];
  /** Pass som inte gick att placera utan att bryta mot återhämtningen. */
  left: PassType[];
};

/** Användaren har valt passen, appen föreslår dagar. */
export function placePasses(days: string[], types: PassType[], prior: Week = {}, keep: Week = {}): WeekPlan {
  const placed: PassType[] = [];
  const left: PassType[] = [];
  let options = arrange(days, [], prior);
  // I ordning: det som står först får plats först.
  for (const t of types) {
    const next = arrange(days, [...placed, t], prior, keep);
    if (!next.length) left.push(t);
    else {
      placed.push(t);
      options = next;
    }
  }
  return { options: options.slice(0, MAX_OPTIONS), left };
}

/** Appen föreslår både pass och dagar. `done` är pass som redan är gjorda i veckan. */
export function suggestWeek(days: string[], count: number, profile: Profile, prior: Week = {}, done: PassType[] = []): WeekPlan {
  const weights = weightsFor(profile);
  const had = (t: PassType, list: PassType[]) => [...done, ...list].filter((x) => x === t).length;
  const mix: PassType[] = [];
  let options = arrange(days, [], prior);
  while (mix.length < count) {
    const order = PASS_TYPES.filter((t) => had(t, mix) < MAX[t] && !profile.without?.includes(t)).sort((a, b) => weights[b] / (had(b, mix) + 1) - weights[a] / (had(a, mix) + 1));
    const next = order.map((t) => ({ t, found: arrange(days, [...mix, t], prior) })).find((x) => x.found.length);
    if (!next) break;
    mix.push(next.t);
    options = next.found;
  }
  return { options: options.slice(0, MAX_OPTIONS), left: [] };
}

/** Så många pass som är rimliga när veckan redan har börjat. Det som är missat tas inte igen. */
export function remainingCount(normal: number, done: number, daysLeft: number, daysInWeek: number): number {
  if (daysLeft >= daysInWeek) return Math.min(normal, daysLeft);
  return Math.max(0, Math.min(normal - done, Math.ceil((normal * daysLeft) / Math.max(1, daysInWeek))));
}

/**
 * Ny planering för resten av veckan efter ett missat pass. De kvarvarande
 * passen går först och ligger helst kvar. null = det missade passet får inte plats.
 */
export function replanWeek(days: string[], remaining: Week, missed: PassType, prior: Week = {}): WeekPlan | null {
  const plan = placePasses(days, [...Object.values(remaining), missed], prior, remaining);
  return plan.left.length ? null : plan;
}
