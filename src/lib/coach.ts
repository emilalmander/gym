// Den personliga tränarens analys – ren logik. Varje funktion svarar med vad
// som syns i underlaget, eller null när det inte räcker för att säga något.
// Appen visar högst ett förslag i taget och ändrar aldrig något själv.
//
// Tröghet: en enstaka dålig dag ger aldrig ett förslag. Till en början krävs
// tydligt låga svar. När det finns tillräckligt många svar jämförs i stället
// med hur spelaren brukar må.
import { addDays, daysBetween, weekStartISO } from "@/lib/dates";

export type HealthKey = "sleep" | "energy" | "rec" | "pain";
/** 1–5. Besvär är omvänt: 1 är inga besvär. En obesvarad fråga saknas, den är inte 1. */
export type HealthCheck = Partial<Record<HealthKey, number>>;
export type Health = Record<string, HealthCheck | undefined>;

const KEYS: HealthKey[] = ["sleep", "energy", "rec", "pain"];
/** Startvärden att justera när det finns riktiga data. */
const RECENT_DAYS = 5;
const MIN_LOW_DAYS = 3;
const HISTORY_DAYS = 28;
const PERSONAL_FROM = 14;
const LOW_START = 2.4;
const PERSONAL_DROP = 0.8;
const PERSONAL_MAX = 3.2;

const good = (key: HealthKey, v: number) => (key === "pain" ? 6 - v : v);
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

/** Dagens svar som ett tal 1–5 där 5 är bäst. Minst två svar krävs. */
export function dayScore(h: HealthCheck | undefined): number | null {
  const xs = KEYS.flatMap((k) => (h?.[k] ? [good(k, h[k]!)] : []));
  return xs.length >= 2 ? mean(xs) : null;
}

const scores = (health: Health, from: string, to: string) => {
  const out: { date: string; score: number }[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) {
    const score = dayScore(health[d]);
    if (score !== null) out.push({ date: d, score });
  }
  return out;
};

export type WellTrend = {
  low: boolean;
  /** Bygger på spelarens egna mönster i stället för fasta gränser. */
  personal: boolean;
  /** Dagar med låga svar av de senaste fem. */
  lowDays: number;
  /** Den fråga som har gått ner mest. */
  worst: HealthKey | null;
};

export function wellTrend(health: Health, today: string): WellTrend {
  const split = addDays(today, -RECENT_DAYS);
  const recent = scores(health, addDays(split, 1), today);
  const before = scores(health, addDays(today, -HISTORY_DAYS), split);
  const personal = before.length >= PERSONAL_FROM;
  const base = personal ? mean(before.map((x) => x.score)) : null;
  const limit = base === null ? LOW_START : Math.min(PERSONAL_MAX, base - PERSONAL_DROP);
  const lowDays = recent.filter((x) => x.score <= limit).length;
  const low = lowDays >= MIN_LOW_DAYS && mean(recent.map((x) => x.score)) <= limit + 0.3;
  let worst: HealthKey | null = null;
  if (low) {
    const avg = (k: HealthKey, days: { date: string }[]) => {
      const xs = days.flatMap((d) => (health[d.date]?.[k] ? [good(k, health[d.date]![k]!)] : []));
      return xs.length ? mean(xs) : null;
    };
    let most = -Infinity;
    for (const k of KEYS) {
      const now = avg(k, recent);
      if (now === null) continue;
      const drop = (personal ? (avg(k, before) ?? 4) : 4) - now;
      if (drop > most) [most, worst] = [drop, k];
    }
  }
  return { low, personal, lowDays, worst };
}

/** Pass per vecka de senaste tre hela veckorna, när det skiljer sig tydligt från det normala. */
export function frequency(dates: string[], since: string, today: string, normal: number): { weeks: number[]; suggest: number } | null {
  const monday = weekStartISO(today);
  const weeks = [3, 2, 1].map((i) => addDays(monday, -7 * i));
  if (weeks[0] < since) return null;
  const counts = weeks.map((m) => dates.filter((d) => weekStartISO(d) === m).length);
  // Alla tre veckorna måste peka åt samma håll. En tom vecka kan vara semester eller sjukdom.
  if (counts.filter((n) => n === 0).length > 0) return null;
  const suggest = Math.round(mean(counts));
  const same = counts.every((n) => n < normal) || counts.every((n) => n > normal);
  return same && suggest !== normal && suggest <= 6 ? { weeks: counts, suggest } : null;
}

/** En kvalitet som användaren prioriterar men nästan inte har tränat på fyra veckor. */
export function neglected<T extends string>(passes: { date: string; type: T }[], wanted: T[], today: string): { type: T; n: number; of: number } | null {
  const recent = passes.filter((p) => p.date > addDays(today, -HISTORY_DAYS) && p.date <= today);
  if (recent.length < 8) return null;
  for (const type of wanted) {
    const n = recent.filter((p) => p.type === type).length;
    if (n / recent.length < 0.1) return { type, n, of: recent.length };
  }
  return null;
}

/** Uppskattat maxlyft (Epley). Används bara för att jämföra set med olika antal reps. */
export const estimate1RM = (kg: number, reps: number) => kg * (1 + Math.min(reps, 12) / 30);

export type Lift = { date: string; slug: string; kg: number; reps: number };
export type LiftTrend = { slug: string; from: Lift; to: Lift; kind: "up" | "flat"; weeks: number };

/** Utvecklingen i en övning. "flat" kräver minst fem tillfällen och fyra veckor utan ökning. */
export function liftTrend(lifts: Lift[], slug: string): LiftTrend | null {
  const byDate = new Map<string, Lift>();
  for (const l of lifts) {
    if (l.slug !== slug || l.kg <= 0 || l.reps <= 0) continue;
    const best = byDate.get(l.date);
    if (!best || estimate1RM(l.kg, l.reps) > estimate1RM(best.kg, best.reps)) byDate.set(l.date, l);
  }
  const all = [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
  if (all.length < 3) return null;
  const est = (l: Lift) => estimate1RM(l.kg, l.reps);
  const last = all[all.length - 1];
  const weeks = Math.round(daysBetween(all[0].date, last.date) / 7);
  const top = Math.max(...all.map(est));
  const firstTop = all.find((l) => est(l) >= top * 0.995)!;
  const after = all.filter((l) => l.date > firstTop.date);
  if (after.length >= 4 && daysBetween(firstTop.date, last.date) >= 28) return { slug, from: firstTop, to: last, kind: "flat", weeks: Math.round(daysBetween(firstTop.date, last.date) / 7) };
  return weeks >= 3 && est(last) >= est(all[0]) * 1.025 ? { slug, from: all[0], to: last, kind: "up", weeks } : null;
}

/** Passtypen som oftast följs av en tyngre dag. Kräver minst fem tillfällen. */
export function afterPattern<T extends string>(health: Health, passes: { date: string; type: T }[]): { type: T; n: number } | null {
  const next = passes.flatMap((p) => {
    const score = dayScore(health[addDays(p.date, 1)]);
    return score === null ? [] : [{ type: p.type, score }];
  });
  let found: { type: T; n: number; diff: number } | null = null;
  for (const type of new Set(next.map((x) => x.type))) {
    const own = next.filter((x) => x.type === type);
    const other = next.filter((x) => x.type !== type);
    if (own.length < 5 || other.length < 5) continue;
    const diff = mean(other.map((x) => x.score)) - mean(own.map((x) => x.score));
    if (diff >= 0.7 && (!found || diff > found.diff)) found = { type, n: own.length, diff };
  }
  return found && { type: found.type, n: found.n };
}

export type Work = { date: string; sets: number; kg: number };
/** Gjorda set och lyfta kilo per vecka, äldst först. Den sista veckan är den som pågår. */
export function weekVolume(work: Work[], today: string, weeks: number): { monday: string; sets: number; kg: number }[] {
  const now = weekStartISO(today);
  return Array.from({ length: weeks }, (_, i) => {
    const monday = addDays(now, -7 * (weeks - 1 - i));
    const own = work.filter((w) => weekStartISO(w.date) === monday);
    return { monday, sets: own.reduce((a, w) => a + w.sets, 0), kg: own.reduce((a, w) => a + w.kg, 0) };
  });
}

/** När de två senaste hela veckorna har klart fler set än de fyra före. Alla sex veckorna måste ha loggade set. */
export function volumeJump(work: Work[], today: string): { before: number; now: number } | null {
  const w = weekVolume(work, today, 7).slice(0, 6).map((x) => x.sets);
  if (w.some((n) => n === 0)) return null;
  const before = mean(w.slice(0, 4));
  const now = mean(w.slice(4));
  return now >= before * 1.4 && Math.min(...w.slice(4)) > before * 1.2 ? { before: Math.round(before), now: Math.round(now) } : null;
}

/** Frågan om hur träningen känns ställs sällan: minst tre veckor mellan gångerna och minst sex pass däremellan. */
export function askFeeling(dates: string[], since: string, lastAsked: string | null, today: string): boolean {
  const from = lastAsked ?? since;
  return daysBetween(from, today) >= 21 && dates.filter((d) => d >= from && d <= today).length >= 6;
}
