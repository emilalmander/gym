// Träningsmängd – ren logik. Spelaren väljer ett normalt antal gympass per
// vecka (måndag–söndag) och kan ändra en enskild vecka utan att det normala ändras.
//
// Antalet är ett tak. Matchcykeln räknas som vanligt, och ryms den inte under
// taket blir de minst viktiga passen vilodagar. Övriga pass ligger kvar på sina
// dagar med sina etiketter. Matchcykeln fyller aldrig på med pass för att nå antalet.
//
// Varje val gäller från ett datum, så dagar som redan har varit ändras aldrig.
import { addDays, weekStartISO } from "@/lib/dates";
import type { MdDay } from "@/lib/md";

/** Vilka extrapass som går först när alla inte får plats. Kommer från det viktigaste utvecklingsmålet. */
export type ExtraFirst = "strength" | "power" | "core";
export type NormalRule = { from: string; /** null = så många som matchcykeln ger. */ n: number | null; first?: ExtraFirst };
/** En enskild vecka: ett annat antal, egna valda pass eller null = som vanligt igen. */
export type WeekChoice = { n: number } | { only: string[] } | null;
export type WeekRule = { from: string; choice: WeekChoice };
export type TrainingAmount = { normal: NormalRule[]; weeks: Record<string, WeekRule[]> };

export const NO_LIMIT: TrainingAmount = { normal: [], weeks: {} };

const latest = <T extends { from: string }>(rules: T[], date: string): T | undefined => rules.filter((r) => r.from <= date).sort((a, b) => a.from.localeCompare(b.from)).at(-1);
const put = <T extends { from: string }>(rules: T[], rule: T): T[] => [...rules.filter((r) => r.from < rule.from), rule];

export const normalAt = (a: TrainingAmount, date: string): NormalRule => latest(a.normal, date) ?? { from: "", n: null };
export const weekChoiceAt = (a: TrainingAmount, date: string): WeekChoice => latest(a.weeks[weekStartISO(date)] ?? [], date)?.choice ?? null;

/** Nytt normalt antal från och med `from`. Veckor med ett eget val påverkas inte. */
export function setNormal(a: TrainingAmount, from: string, n: number | null, first?: ExtraFirst): TrainingAmount {
  return { ...a, normal: put(a.normal, { from, n, ...(first ? { first } : {}) }) };
}

/** Val för en enskild vecka. Dagar före `start` ändras inte. */
export function setWeek(a: TrainingAmount, monday: string, start: string, choice: WeekChoice): TrainingAmount {
  const from = start > monday ? start : monday;
  return { ...a, weeks: { ...a.weeks, [monday]: put(a.weeks[monday] ?? [], { from, choice }) } };
}

/** Högst går först. Grundpassen har samma ordning som i md.ts när dagarna inte räcker till. */
const BASE: Record<string, number> = { "MD-1": 100, "MD-2": 90, "MD+1": 80, "MD+2": 70, Extra: 60 };
const EXTRAS: Record<ExtraFirst, string[]> = {
  strength: ["MD-4", "MD-3", "MD+3"],
  power: ["MD-3", "MD-4", "MD+3"],
  core: ["MD+3", "MD-4", "MD-3"],
};

type Entry = { day: MdDay; key: string; weight: number };

/** Veckans pass med en nyckel som är densamma även om passet flyttas. */
function entriesOf(week: MdDay[], first: ExtraFirst): Entry[] {
  const seen = new Map<string, number>();
  const sessions = week.filter((d) => d.session);
  const utv = sessions.filter((d) => d.label === "UTV");
  return sessions.map((day) => {
    const n = (seen.get(day.label) ?? 0) + 1;
    seen.set(day.label, n);
    const i = utv.indexOf(day);
    // Utvecklingspass: först och sist i veckan går före, så att det blir både tung styrka och power med vila emellan.
    const weight = i >= 0 ? (i === 0 ? 55 : i === utv.length - 1 ? 54 : 40 + i) : (BASE[day.label] ?? 30 - (EXTRAS[first].indexOf(day.label) + 1 || 9));
    return { day, key: n > 1 ? `${day.label}#${n}` : day.label, weight };
  });
}

/** Det som redan är bestämt för en dag och inte får tas bort av antalet. */
export type Held = { fixed: (date: string) => boolean; locked: (date: string) => boolean; /** Pass som spelaren lagt till på en ledig dag. De tar ingen plats från andra pass. */ added: (date: string) => boolean };

export type WeekPass = { key: string; date: string; label: string; type: MdDay["type"]; kept: boolean };

/** Passen i en hel vecka och vilka av dem som ryms. */
export function weekPasses(week: MdDay[], amount: TrainingAmount, held: Held): WeekPass[] {
  const monday = week[0].date;
  const sunday = week[week.length - 1].date;
  const turns = [...amount.normal, ...(amount.weeks[monday] ?? [])].map((r) => r.from).filter((d) => d > monday && d <= sunday);
  let kept = new Map<string, boolean>();
  for (const from of [monday, ...new Set(turns.sort())]) {
    const { n, first = "strength" } = normalAt(amount, from);
    const choice = weekChoiceAt(amount, from);
    const entries = entriesOf(week, first);
    const next = new Map<string, boolean>();
    const open: Entry[] = [];
    let used = 0;
    for (const e of entries) {
      const { date, label } = e.day;
      if (date < from || held.fixed(date)) {
        const was = date < from ? (kept.get(date) ?? true) : true;
        next.set(date, was);
        // Ett missat pass som har lagts in igen senare i veckan räknas bara en gång.
        if (was && !entries.some((x) => x.day.date > date && x.day.label === label && label !== "UTV") && !held.added(date)) used++;
      } else if (held.locked(date)) {
        next.set(date, true);
        if (!held.added(date)) used++;
      } else open.push(e);
    }
    if (choice && "only" in choice) for (const e of open) next.set(e.day.date, choice.only.includes(e.key));
    else {
      const room = Math.max(0, (choice ? choice.n : (n ?? Infinity)) - used);
      [...open].sort((a, b) => b.weight - a.weight || a.day.date.localeCompare(b.day.date)).forEach((e, i) => next.set(e.day.date, i < room));
    }
    kept = next;
  }
  return entriesOf(week, "strength").map(({ day, key }) => ({ key, date: day.date, label: day.label, type: day.type, kept: kept.get(day.date)! }));
}

/** Hela veckor in, samma dagar ut: pass som inte ryms blir vilodagar. */
export function applyAmount(days: MdDay[], amount: TrainingAmount, held: Held): MdDay[] {
  const out: MdDay[] = [];
  for (let i = 0; i < days.length; i += 7) {
    const week = days.slice(i, i + 7);
    const drop = new Set(weekPasses(week, amount, held).filter((p) => !p.kept).map((p) => p.date));
    out.push(...week.map((d): MdDay => (drop.has(d.date) ? { ...d, label: "Vila", type: "recovery", session: false, avoidHeavyLowerBody: false } : d)));
  }
  return out;
}

export const hasAmount = (a?: TrainingAmount): a is TrainingAmount => Boolean(a && (a.normal.length || Object.keys(a.weeks).length));
export const weekEnd = (date: string) => addDays(weekStartISO(date), 6);
