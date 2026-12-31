// Gymtillgänglighet – ren logik. Gym finns alla dagar om inget annat sägs.
// Tillgänglighet är inte samma sak som planerad träning: att gym finns betyder
// inte att det måste bli ett pass.
import { addDays, daysBetween, weekStartISO } from "@/lib/dates";
import { planDays, type DayType, type FieldInput, type MatchInput, type MdDay, type PlanOptions } from "@/lib/md";

/** En veckodag utan gym. 0 = måndag. `from` och `to` räknas med. */
export type WeeklyClosed = { weekday: number; from: string; to?: string | null };

export type GymAccess = {
  /** Återkommande veckodagar utan gym. */
  weekly: WeeklyClosed[];
  /** Enstaka dagar: true = gym finns, false = inget gym. Går före `weekly` och ändrar den inte. */
  dates: Record<string, boolean>;
};

export const weekdayOf = (date: string): number => daysBetween(weekStartISO(date), date);

/** Den återkommande regel som gäller en viss dag, om någon. */
export function weeklyRuleFor(access: GymAccess, date: string): WeeklyClosed | undefined {
  const weekday = weekdayOf(date);
  return access.weekly.find((w) => w.weekday === weekday && w.from <= date && (!w.to || date <= w.to));
}

export function isGymAvailable(access: GymAccess, date: string): boolean {
  return access.dates[date] ?? !weeklyRuleFor(access, date);
}

/** Dagar utan gym från och med `from` till och med `to`. */
export function closedDates(access: GymAccess, from: string, to: string): string[] {
  const out: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) if (!isGymAvailable(access, d)) out.push(d);
  return out;
}

/** En enstaka dag. Säger den samma sak som den återkommande regeln sparas inget undantag. */
export function setDate(access: GymAccess, date: string, available: boolean): GymAccess {
  const dates = { ...access.dates };
  delete dates[date];
  if (isGymAvailable({ ...access, dates }, date) !== available) dates[date] = available;
  return { ...access, dates };
}

/** Stänger en veckodag från `from`, eller ändrar slutdatumet om den redan är stängd då. */
export function closeWeekday(access: GymAccess, weekday: number, from: string, to: string | null = null): GymAccess {
  const active = access.weekly.find((w) => w.weekday === weekday && (!w.to || w.to >= from));
  const rule = { weekday, from: active && active.from < from ? active.from : from, to };
  return { ...access, weekly: [...access.weekly.filter((w) => w !== active), rule] };
}

/** Öppnar en veckodag från `from`. Det som redan har varit ändras inte. */
export function openWeekday(access: GymAccess, weekday: number, from: string): GymAccess {
  return {
    ...access,
    weekly: access.weekly.flatMap((w) => {
      if (w.weekday !== weekday || (w.to && w.to < from)) return [w];
      return w.from < from ? [{ ...w, to: addDays(from, -1) }] : [];
    }),
  };
}

export type CycleInput = { matches: MatchInput[]; field?: FieldInput[]; options?: Omit<PlanOptions, "blocked" | "trainingDays" | "extras"> };

/** Matchcykeln när gymtillgängligheten styr vilka dagar som kan få pass. */
export function planWithAccess(from: string, count: number, input: CycleInput, access: GymAccess): MdDay[] {
  // Marginalen täcker hela avsnittet mellan två matcher även när det börjar eller slutar utanför fönstret.
  const dates = input.matches.map((m) => m.date.slice(0, 10)).sort();
  const lo = [addDays(from, -14), ...dates.filter((d) => d <= from).slice(-1)].sort()[0];
  const hi = [addDays(from, count + 21), ...dates.filter((d) => d >= addDays(from, count - 1)).slice(0, 1)].sort().at(-1)!;
  return planDays(from, count, input.matches, input.field, { ...input.options, trainingDays: "available", extras: "roles", blocked: closedDates(access, lo, hi) });
}

export type CycleProposal = {
  /** Från idag till och med den match som avslutar den sista ändrade cykeln som visas. */
  days: MdDay[];
  /** Dagen som den är nu, för varje dag som ändras. */
  before: Record<string, MdDay>;
};

/** Täta matcher sänker bara volymen i de här passen, så bara där är det en ändring. */
const VOLUME_TYPES: DayType[] = ["heavy", "compensation", "power", "extra"];

/** Så långt fram letar vi efter ändringar. */
const HORIZON = 42;

/**
 * Nytt förslag när tillgängligheten ändras. null = matchcykeln påverkas inte,
 * och då behöver spelaren inte tillfrågas. Dagar före `today` jämförs aldrig.
 */
export function proposeForAccess(today: string, input: CycleInput, current: GymAccess, next: GymAccess): CycleProposal | null {
  const a = planWithAccess(today, HORIZON, input, current);
  const b = planWithAccess(today, HORIZON, input, next);
  const before: Record<string, MdDay> = {};
  let first = -1;
  b.forEach((d, i) => {
    // En vilodag som blir en dag utan gym är ingen ändring att fråga om.
    if (!d.session && !a[i].session) return;
    if (d.type === a[i].type && d.label === a[i].label && (d.compressed === a[i].compressed || !VOLUME_TYPES.includes(d.type))) return;
    before[d.date] = a[i];
    if (first < 0) first = i;
  });
  if (first < 0) return null;
  // Till nästa match, eller till matchen efter den första ändringen om den ligger längre fram.
  const end = b.findIndex((d, i) => i >= first && d.type === "match");
  return { days: b.slice(0, end < 0 ? Math.max(14, first + 1) : end + 1), before };
}
