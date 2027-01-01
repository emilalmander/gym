// Förslag, godkännande och egna ändringar av matchcykeln – ren logik.
//
// Det som visas är appens cykel (planWithAccess) med spelarens sparade cykler
// ovanpå. En sparad cykel hör till två matcher: ändras någon av dem försvinner
// den, och med den spelarens egna ändringar. Gymtillgängligheten sparas för sig
// och påverkas inte.
//
// Dagar som redan har varit ändras aldrig, och ett missat pass ändrar inget
// förrän spelaren själv flyttar det eller ber om en ny cykel.
import { gapAllowed, gapScore, type GapRole } from "@/lib/cycle-planner";
import { addDays, daysBetween } from "@/lib/dates";
import { isGymAvailable, planWithAccess, weekdayOf, type CycleInput, type GymAccess } from "@/lib/gym-access";
import { DAY_TYPES, LABEL_GAP, type DayType, type MdDay } from "@/lib/md";

export const ROLES = ["MD+1", "MD+2", "MD+3", "MD-4", "MD-3", "MD-2", "MD-1"] as const;
export type Role = (typeof ROLES)[number];
export type Choice = Role | "rest";

const ROLE_TYPE: Record<Role, DayType> = {
  "MD+1": "heavy",
  "MD+2": "power",
  "MD+3": "extra",
  "MD-4": "heavy",
  "MD-3": "power",
  "MD-2": "explosive",
  "MD-1": "priming",
};
/** Grundpassen går alltid före extrapassen, i samma ordning som i md.ts när dagarna inte räcker till. */
const WEIGHT: Record<Role, number> = { "MD-1": 1000, "MD-2": 900, "MD+1": 800, "MD+2": 700, "MD+3": 600, "MD-4": 0, "MD-3": 0 };
/** Större än alla poäng för extrapass och vila tillsammans. Per ledig dag som skjuter ett pass bort från sin match. */
const SHIFT = 50;
/** I den här ordningen får passen plats. Ett förslag hoppar aldrig över ett viktigare pass. */
const PRIORITY: Role[] = ["MD-1", "MD-2", "MD+1", "MD+2", "MD+3"];
const MAX_OPTIONS = 5;
const HORIZON = 42;

export type Facts = CycleInput & { access: GymAccess };
export type PlannedDay = { label: string; type: DayType };
export type SavedCycle = { days: Record<string, PlannedDay>; locks: Record<string, Choice>; ok: boolean };
export type SavedCycles = Record<string, SavedCycle>;
export type Cycle = { key: string; prev: string | null; next: string | null };

const keyOf = (prev: string | null, next: string | null) => `${prev ?? ""}|${next ?? ""}`;
const matchDates = (f: Pick<Facts, "matches">) => [...new Set(f.matches.map((m) => m.date.slice(0, 10)))].sort();

/** Cykeln som en dag hör till. En matchdag avslutar sin cykel. */
export function cycleAt(facts: Pick<Facts, "matches">, date: string): Cycle {
  const dates = matchDates(facts);
  const next = dates.find((d) => d >= date) ?? null;
  const prev = dates.filter((d) => d < date).at(-1) ?? null;
  return { key: keyOf(prev, next), prev, next };
}

/** Matchcykeln som spelaren ser den. */
export function showPlan(from: string, count: number, facts: Facts, saved: SavedCycles): MdDay[] {
  return planWithAccess(from, count, facts, facts.access).map((d) => {
    const own = d.type === "match" ? undefined : saved[cycleAt(facts, d.date).key]?.days[d.date];
    if (!own) return d;
    const { session, heavy } = DAY_TYPES[own.type];
    return { ...d, ...own, session, avoidHeavyLowerBody: d.field === "hard" && heavy, overridden: own.type !== d.type || own.label !== d.label };
  });
}

const between = (c: Cycle): string[] => {
  if (!c.prev || !c.next) return [];
  return Array.from({ length: daysBetween(c.prev, c.next) - 1 }, (_, i) => addDays(c.prev!, i + 1));
};

/** Kan cykeln planeras med alternativ? Gäller mellan två matcher med högst 14 dagar emellan. */
export const canPlan = (c: Cycle) => Boolean(c.prev && c.next) && daysBetween(c.prev!, c.next!) <= LABEL_GAP && between(c).length > 0;

const planned = (d: MdDay): PlannedDay => ({ label: d.label, type: d.type });
const restDay = (gym: boolean): PlannedDay => (gym ? { label: "Vila", type: "recovery" } : { label: "", type: "rest" });
const isRole = (l: string): l is Role => (ROLES as readonly string[]).includes(l);

type SearchInput = {
  facts: Facts;
  cycle: Cycle;
  /** Första dagen som får ändras. */
  start: string;
  /** Dagarna före `start`, som de visades. */
  past: Record<string, PlannedDay>;
  /** Pass från början av cykeln som inte ska läggas in igen. */
  done: Set<string>;
  locks: Record<string, Choice>;
};

/** Alla rimliga sätt att lägga resten av cykeln, bäst först. */
export function searchCycle({ facts, cycle, start, past, done, locks }: SearchInput, limit = MAX_OPTIONS): Record<string, PlannedDay>[] {
  const all = between(cycle);
  const base = planWithAccess(all[0], all.length, facts, facts.access);
  const fieldOf = new Map(base.map((d) => [d.date, d.field]));
  // Dagen efter match är vila eller extra tungt pass, om spelaren inte själv valt något annat.
  const afterMatch = !DAY_TYPES[base[0].type].session || base[0].type === "compensation" ? all[0] : null;
  const fixedFirst = afterMatch && afterMatch >= start && !locks[afterMatch] ? afterMatch : null;
  const days = all.filter((d) => d >= start && d !== fixedFirst);
  const gym = days.map((d) => isGymAvailable(facts.access, d));
  const lockedRoles = new Set(Object.entries(locks).filter(([d]) => d >= start).map(([, c]) => c));
  const head = (["MD+1", "MD+2", "MD+3"] as Role[]).filter((r) => !done.has(r) || lockedRoles.has(r));
  const open = (r: Role) => r === "MD-2" || r === "MD-1" || !done.has(r) || lockedRoles.has(r);

  let streakBefore = 0;
  for (const d of all.filter((x) => x < start).reverse()) {
    if (!past[d] || !DAY_TYPES[past[d].type].session) break;
    streakBefore++;
  }

  const found: { roles: (Role | null)[]; score: number; tie: string; skipped: number; base: number }[] = [];
  const pick: (Role | null)[] = [];
  const score = () => {
    const at = (r: Role) => pick.indexOf(r);
    let sum = 0;
    let rests = 0;
    pick.forEach((r, i) => {
      if (!r) {
        if (gym[i] && locks[days[i]] !== "rest") rests++;
        return;
      }
      sum += WEIGHT[r];
      if (head.includes(r)) sum -= SHIFT * rests;
    });
    rests = 0;
    for (let i = pick.length - 1; i >= 0; i--) {
      if (!pick[i]) {
        if (gym[i] && locks[days[i]] !== "rest") rests++;
      } else if (pick[i] === "MD-2" || pick[i] === "MD-1") sum -= SHIFT * rests;
    }
    // Extrapassen mellan MD+3 och MD-2.
    const from = at("MD+3") + 1;
    const to = at("MD-2") < 0 ? pick.length : at("MD-2");
    const window = pick.slice(from, to).map((r): GapRole => (r === "MD-4" || r === "MD-3" ? r : "rest"));
    const extras = window.some((r) => r !== "rest");
    const own = lockedRoles.has("MD-4") || lockedRoles.has("MD-3");
    if (extras && !own) {
      if (from === 0 && !done.has("MD+3")) return null;
      if (!gapAllowed(from === 0 && window[0] === "MD-3" && streakBefore === 0 ? ["rest", ...window] : window)) return null;
    }
    if (window.length && (extras || at("MD-2") >= 0))
      sum += gapScore(
        days.slice(from, to).map((date, i) => ({ date, gym: gym[from + i], field: fieldOf.get(date) })),
        window,
        { before: from === 0 ? streakBefore : 3, after: 2 },
      );
    const wanted = PRIORITY.filter((r) => !done.has(r) || at(r) >= 0 || r === "MD-1" || r === "MD-2");
    const last = wanted.reduce((m, r, i) => (at(r) >= 0 ? i : m), -1);
    const skipped = wanted.slice(0, last + 1).reduce((n, r) => n + (at(r) < 0 ? WEIGHT[r] : 0), 0);
    return { score: sum, tie: window.join(), skipped, base: wanted.filter((r) => at(r) >= 0).length };
  };
  const walk = (i: number, nextRole: number) => {
    if (i === days.length) {
      const s = score();
      if (s) found.push({ roles: [...pick], ...s });
      return;
    }
    const lock = locks[days[i]];
    if (!lock || lock === "rest") {
      pick.push(null);
      walk(i + 1, nextRole);
      pick.pop();
    }
    if (!gym[i] || lock === "rest") return;
    for (let r = nextRole; r < ROLES.length; r++) {
      if (lock ? ROLES[r] !== lock : !open(ROLES[r])) continue;
      pick.push(ROLES[r]);
      walk(i + 1, r + 1);
      pick.pop();
    }
  };
  walk(0, 0);

  found.sort((a, b) => b.score - a.score || a.tie.localeCompare(b.tie));
  // Alternativen får vara ett grundpass kortare än det bästa, men inte prioritera annorlunda.
  const good = found.filter((f) => f.skipped <= found[0].skipped && f.base >= found[0].base - 1);
  return good.slice(0, limit).map(({ roles }) => {
    const out: Record<string, PlannedDay> = {};
    for (const d of all) if (d < start && past[d]) out[d] = past[d];
    if (fixedFirst) out[fixedFirst] = planned(base[0]);
    days.forEach((d, i) => (out[d] = roles[i] ? { label: roles[i]!, type: ROLE_TYPE[roles[i]!] } : restDay(gym[i])));
    return out;
  });
}

const sameDays = (a: Record<string, PlannedDay>, b: Record<string, PlannedDay>, from: string) =>
  Object.keys({ ...a, ...b }).every((d) => d < from || (a[d]?.label === b[d]?.label && a[d]?.type === b[d]?.type));

/** Cykeln så som den visas nu. */
function shownDays(facts: Facts, saved: SavedCycles, cycle: Cycle): Record<string, PlannedDay> {
  const days = between(cycle);
  return days.length ? Object.fromEntries(showPlan(days[0], days.length, facts, saved).map((d) => [d.date, planned(d)])) : {};
}

export type Proposal = {
  facts: Facts;
  saved: SavedCycles;
  cycle: Cycle;
  /** Förslagen för `cycle`, bäst först. Tom när cykeln inte har några alternativ. */
  options: Record<string, PlannedDay>[];
  locks: Record<string, Choice>;
};

/** Läget när något ändras: dagens datum, första dagen som får ändras, och det som gäller nu. */
export type Now = { today: string; start: string; facts: Facts; saved: SavedCycles };

const pastOf = (days: Record<string, PlannedDay>, start: string) => Object.fromEntries(Object.entries(days).filter(([d]) => d < start));
const labelsOf = (days: Record<string, PlannedDay>) => new Set(Object.values(days).map((d) => d.label));

/** De sparade cyklerna när förslag `index` väljs. */
export function savedWith(p: Proposal, index: number, ok = false): SavedCycles {
  const days = p.options[index] ?? p.saved[p.cycle.key]?.days;
  if (!days) return p.saved;
  return { ...p.saved, [p.cycle.key]: { days, locks: p.locks, ok } };
}

export type ProposalView = { days: MdDay[]; before: Record<string, MdDay>; later: boolean };

/** Vad ett förslag ändrar, från idag till matchen som avslutar cykeln. */
export function viewProposal(now: Now, p: Proposal, index: number): ProposalView {
  const a = showPlan(now.today, HORIZON, now.facts, now.saved);
  const b = showPlan(now.today, HORIZON, p.facts, savedWith(p, index));
  const before: Record<string, MdDay> = {};
  b.forEach((d, i) => {
    const same = !d.session && !a[i].session && (d.type === "match") === (a[i].type === "match");
    if (!same && (d.type !== a[i].type || d.label !== a[i].label)) before[d.date] = a[i];
  });
  const first = b.findIndex((d) => before[d.date]);
  const end = p.cycle.next ? daysBetween(now.today, p.cycle.next) : Math.max(13, first);
  const last = b[Math.min(end, b.length - 1)].date;
  return { days: b.filter((d) => d.date <= last), before, later: Object.keys(before).some((d) => d > last) };
}

/**
 * Något i förutsättningarna ändras: match, gymtillgänglighet eller handboll.
 * `proposal` är null när matchcykeln inte påverkas. Då ska spelaren inte
 * tillfrågas, och `saved` är det som ska sparas.
 */
export function proposeChange(now: Now, next: Facts): { proposal: Proposal | null; saved: SavedCycles } {
  const { today, start, facts, saved } = now;
  const oldKeys = new Set<string>();
  const cycles = new Map<string, Cycle>();
  for (let i = 0; i < HORIZON; i++) {
    oldKeys.add(cycleAt(facts, addDays(today, i)).key);
    const c = cycleAt(next, addDays(today, i));
    cycles.set(c.key, c);
  }
  const out: SavedCycles = {};
  for (const c of cycles.values()) {
    const known = oldKeys.has(c.key);
    const own = known ? saved[c.key] : undefined;
    const days = between(c);
    // Det som visades förut, även om cykeln slutade med en annan match.
    const shown: Record<string, PlannedDay> = days.length
      ? Object.fromEntries(showPlan(days[0], days.length, facts, saved).filter((d) => d.type !== "match").map((d) => [d.date, planned(d)]))
      : {};
    const past = pastOf(shown, start);
    const current = Object.keys(past).length > 0;
    if (!own && !current) continue;
    if (!canPlan(c)) {
      const keep = own ? Object.fromEntries(Object.entries(own.days).filter(([d, p]) => d < start || !DAY_TYPES[p.type].session || isGymAvailable(next.access, d))) : {};
      out[c.key] = { days: { ...keep, ...past }, locks: {}, ok: false };
      continue;
    }
    const locks = Object.fromEntries(Object.entries(own?.locks ?? {}).filter(([d, l]) => l === "rest" || isGymAvailable(next.access, d)));
    const input = { cycle: c, start, past, done: labelsOf(past) };
    const best = searchCycle({ ...input, facts: next, locks }, 1)[0];
    if (!best) continue;
    if (known) {
      const was = searchCycle({ ...input, facts, locks: own?.locks ?? {} }, 1)[0];
      const future = days.filter((d) => d >= start);
      const hit = future.some((d) => DAY_TYPES[shown[d].type].session && !isGymAvailable(next.access, d));
      const opened = future.some((d) => isGymAvailable(next.access, d) && !isGymAvailable(facts.access, d));
      const closed = future.some((d) => !isGymAvailable(next.access, d) && isGymAvailable(facts.access, d));
      // Att stänga en dag utan pass påverkar inte cykeln, även om den bästa cykeln hade sett annorlunda ut.
      if (!hit && ((closed && !opened) || !was || sameDays(was, best, start))) {
        out[c.key] = own ?? { days: shown, locks: {}, ok: false };
        continue;
      }
    }
    out[c.key] = { days: best, locks, ok: false };
  }
  // Framtida cykler utan sparade val följer appens cykel. Hitta den första som ändras.
  const draft: Proposal = { facts: next, saved: out, cycle: cycleAt(next, today), options: [], locks: {} };
  const changed = Object.keys(viewProposal(now, draft, 0).before).sort()[0];
  if (!changed) return { proposal: null, saved: out };
  const cycle = cycleAt(next, changed);
  const locks = out[cycle.key]?.locks ?? {};
  const was = shownDays(next, out, cycle);
  const past = pastOf(was, start);
  const options = canPlan(cycle) ? searchCycle({ facts: next, cycle, start, past, done: labelsOf(past), locks }) : [];
  return { proposal: { facts: next, saved: out, cycle, options, locks }, saved: out };
}

/** Behåll cykeln som den är fast förutsättningarna ändras, till exempel vid ny handbollsträning. */
export function keepShown(now: Now, next: Facts): SavedCycles {
  const out = { ...now.saved };
  const view = showPlan(now.today, HORIZON, next, now.saved);
  const shown = showPlan(now.today, HORIZON, now.facts, now.saved);
  view.forEach((d, i) => {
    if (d.label === shown[i].label && d.type === shown[i].type) return;
    const c = cycleAt(next, d.date);
    if (canPlan(c)) out[c.key] = { days: shownDays(now.facts, now.saved, c), locks: now.saved[c.key]?.locks ?? {}, ok: now.saved[c.key]?.ok ?? false };
  });
  return out;
}

/** Godkänn cykeln som den visas. */
export function approveShown(now: Now, cycle: Cycle): SavedCycles {
  const own = now.saved[cycle.key];
  return { ...now.saved, [cycle.key]: { days: { ...own?.days, ...shownDays(now.facts, now.saved, cycle) }, locks: own?.locks ?? {}, ok: true } };
}

/**
 * Andra förslag än det som visas. `logged` är etiketterna på loggade pass i
 * cykeln: ett missat pass kan alltså läggas in igen, men bara när spelaren ber om det.
 */
export function otherProposals(now: Now, cycle: Cycle, logged: string[]): Proposal | null {
  if (!canPlan(cycle)) return null;
  const shown = shownDays(now.facts, now.saved, cycle);
  const options = searchCycle({ facts: now.facts, cycle, start: now.start, past: pastOf(shown, now.start), done: new Set(logged), locks: {} }, MAX_OPTIONS + 1)
    .filter((o) => !sameDays(o, shown, now.start))
    .slice(0, MAX_OPTIONS);
  return options.length ? { facts: now.facts, saved: now.saved, cycle, options, locks: {} } : null;
}

/** Spelaren väljer själv vad en dag ska vara. Dagen låses och resten av cykeln planeras runt den. */
export function changeDay(now: Now, date: string, choice: Choice, base?: Proposal): Proposal {
  const facts = base?.facts ?? now.facts;
  const saved = base?.saved ?? now.saved;
  const cycle = cycleAt(facts, date);
  const shown = { ...shownDays(facts, saved, cycle) };
  if (!canPlan(cycle)) {
    const day: PlannedDay = choice === "rest" ? restDay(isGymAvailable(facts.access, date)) : { label: choice, type: ROLE_TYPE[choice] };
    const days = { ...saved[cycle.key]?.days, [date]: day };
    return { facts, saved: { ...saved, [cycle.key]: { days, locks: {}, ok: false } }, cycle, options: [days], locks: {} };
  }
  const past = pastOf(shown, now.start);
  const earlier = base?.cycle.key === cycle.key ? base.locks : (saved[cycle.key]?.locks ?? {});
  const input = { facts, cycle, start: now.start, past, done: labelsOf(past) };
  // Går de tidigare låsta dagarna inte ihop med den nya gäller den senaste ändringen.
  for (const locks of [{ ...earlier, [date]: choice }, { [date]: choice }]) {
    const options = searchCycle({ ...input, locks });
    if (options.length) return { facts, saved, cycle, options, locks };
  }
  return { facts, saved, cycle, options: [{ ...shown, [date]: restDay(true) }], locks: {} };
}

/** Flytta ett missat pass till en annan dag. Bara den dagen ändras. */
export function moveMissed(now: Now, from: string, to: string): Proposal | null {
  const cycle = cycleAt(now.facts, from);
  const shown = shownDays(now.facts, now.saved, cycle);
  const day = shown[from];
  if (!day || !shown[to] || to < now.start || !DAY_TYPES[day.type].session || !isGymAvailable(now.facts.access, to)) return null;
  const locks = { ...now.saved[cycle.key]?.locks, ...(isRole(day.label) ? { [to]: day.label } : {}) };
  return { facts: now.facts, saved: now.saved, cycle, options: [{ ...shown, [to]: day }], locks };
}

const WEEKDAYS = ["måndag", "tisdag", "onsdag", "torsdag", "fredag", "lördag", "söndag"];

/** En kort förklaring till förslaget, eller null när inget särskilt styr. */
export function explainProposal(p: Proposal, view: ProposalView): string | null {
  const name = (date: string) => WEEKDAYS[weekdayOf(date)];
  const inCycle = view.days.filter((d) => d.type !== "match" && cycleAt(p.facts, d.date).key === p.cycle.key);
  const locked = Object.keys(p.locks).filter((d) => inCycle.some((x) => x.date === d)).sort();
  if (locked.length) return `Du har själv bestämt ${locked.map(name).join(" och ")}. Resten är planerat runt det.`;
  const spared = inCycle.find((d) => d.field === "hard" && !d.session && !d.blocked && d.dPrev !== 1);
  if (spared) return `Vila på ${name(spared.date)}, eftersom du har tuff handboll då.`;
  const sessions = inCycle.filter((d) => d.session).map((d) => d.label);
  if (sessions.includes("MD-4") || sessions.includes("MD-3")) return "Det är gott om tid till matchen, så det ryms extra styrka eller power och ändå vila.";
  if (p.cycle.prev && inCycle.length > 0 && inCycle.length <= 3) return "Det är kort tid till matchen, så passen närmast matchen går först.";
  return null;
}
