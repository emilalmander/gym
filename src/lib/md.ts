// =====================================================================
// MD-modellen (microdosing) – ren logik utan databas eller UI.
//
// Microdosing: styrke- och fysträningen fördelas på flera korta, täta pass
// mellan matcherna i stället för på få långa. Korta pass kan ändå vara tunga.
//
// MD = matchdag. VIKTIGT: MD+1, MD+2, MD-2 och MD-1 räknar GYMPASS, inte
// kalenderdagar:
//   MD+1  första passet efter förra matchen   – tung styrka, 30–45 min
//   MD+2  andra passet efter förra matchen    – power, 20–25 min
//   MD-2  näst sista passet före nästa match  – explosivt helkropp, ~15 min
//   MD-1  sista passet före nästa match       – toppning, ~10 min, 2–3 övningar
//
// Regler (se docs/PLAN.md och tests/unit/md.test.ts):
// 1. Matchdatumen bestämmer cykeln. Passen placeras relativt matcherna, inte
//    på fasta veckodagar.
// 2. Dagen efter en match är återhämtningsdag (standard, går att ändra med
//    `restAfterMatch`, se nedan). Den som spelade lite eller inte alls kan i
//    stället köra ett extra tungt pass den dagen (individuell justering,
//    cykeln för laget ändras inte).
// 3. Passdagar är dagar med planträning eller eget gympass. Har spelaren inte
//    lagt in någon träning mellan två matcher räknas alla dagar. Utan match
//    och utan inlagd träning räknas måndag, tisdag, torsdag och fredag.
//    Med `trainingDays: "available"` styr i stället gymtillgängligheten
//    (src/lib/gym-access.ts), och planträningar är bara belastning.
// 4. Bakifrån: sista passdagen före nästa match är MD-1, den näst sista MD-2.
//    Framifrån (efter återhämtningsdagen): MD+1 och MD+2. Räcker inte passen
//    till styr nästa match: 1 pass = MD-1, 2 = MD-2 och MD-1,
//    3 = MD+1, MD-2 och MD-1.
// 5. Pass däremellan (MD+3 …) blir korta extrapass med skadeförebyggande och
//    individuella svagheter. Vid långa uppehåll (minst 9 dagar mellan
//    matcherna) varvas tunga pass och kraftpass.
// 6. Utan match i närheten (försäsong, uppehåll) blir passen utvecklingspass
//    (UTV) som varvar tung styrka och kraft, med början varje vecka.
// 7. Tuff planträning samma dag som ett tungt pass → undvik tung underkropp.
// 8. Spelaren kan justera planen: dagar man inte kan träna (`blocked`) tas
//    bort och passen räknas om, och en enskild dag kan få en annan passtyp
//    (`overrides`).
//
// Vilodag efter match (`restAfterMatch`), som lag eller spelare väljer:
//   always  Ja – alltid vila dagen efter match (standard).
//   mostly  Oftast – vila, men vid tät matchning (högst 4 dagar till nästa
//           match) blir dagen efter en passdag, eftersom det är längst till nästa match.
//   no      Nej – dagen efter är en vanlig passdag om det är en träningsdag.
//   never   Nej, aldrig vila – dagen efter match är alltid MD+1.
// =====================================================================
import { rankGap } from "@/lib/cycle-planner";
import { addDays, daysBetween, weekStartISO } from "@/lib/dates";

export type DayType =
  | "match"
  | "recovery"
  | "compensation"
  | "heavy"
  | "power"
  | "extra"
  | "explosive"
  | "priming"
  | "rest";

export type FieldIntensity = "light" | "normal" | "hard";

/** playedLittle: spelade lite eller inte alls. Styr dagen efter matchen. */
export type MatchInput = { date: string; opponent?: string | null; playedLittle?: boolean | null };
/** Planträning med laget (team) eller ett eget gympass som spelaren planerat (gym). */
export type FieldInput = { date: string; intensity?: FieldIntensity; kind?: "team" | "gym" };

export type RestAfterMatch = "always" | "mostly" | "no" | "never";

export const REST_AFTER_MATCH: Record<RestAfterMatch, { name: string; text: string }> = {
  always: { name: "Ja", text: "Alltid vila dagen efter match." },
  mostly: { name: "Oftast", text: "Vila, men när matcherna ligger tätt (högst 4 dagar) blir dagen efter en passdag – det är då längst till nästa match." },
  no: { name: "Nej", text: "Dagen efter match är en vanlig passdag om ni tränar då." },
  never: { name: "Nej, aldrig", text: "Dagen efter match är alltid tung styrka (MD+1)." },
};

/** Spelarens egna justeringar av planen. */
export type PlanOptions = {
  /**
   * Vilka dagar som kan få gympass.
   *   planned    Dagar med planträning eller eget gympass, om det finns några (standard).
   *   available  Alla dagar utom `blocked`. Planträningar räknas bara som belastning.
   */
  trainingDays?: "planned" | "available";
  /**
   * Dagarna mellan MD+2 och MD-2.
   *   fill   Alla passdagar får ett pass (standard).
   *   roles  MD+3, MD-4, MD-3 och vilodagar enligt src/lib/cycle-planner.ts.
   */
  extras?: "fill" | "roles";
  restAfterMatch?: RestAfterMatch;
  /** Dagar spelaren inte kan träna. */
  blocked?: string[];
  /** Annan passtyp en enskild dag. */
  overrides?: Record<string, DayType>;
};

export type MdDay = {
  date: string;
  /** "MD", "MD+1", "MD+2", "MD+3", "MD-2", "MD-1", "UTV", "Vila", "Extra" eller "" (ingen etikett). */
  label: string;
  type: DayType;
  /** Har dagen ett gympass? */
  session: boolean;
  /** Dagar till nästa match, null om ingen. */
  dNext: number | null;
  /** Dagar sedan förra matchen, null om ingen. */
  dPrev: number | null;
  /** Färre än fyra passdagar mellan matcherna. */
  compressed: boolean;
  opponents: string[];
  /** Hårdaste planträningen den här dagen. */
  field: FieldIntensity | null;
  /** Eget gympass inlagt den här dagen. */
  plannedGym: boolean;
  /** Tuff planträning samma dag som ett tungt pass. */
  avoidHeavyLowerBody: boolean;
  /** Spelaren kan inte träna den här dagen. */
  blocked: boolean;
  /** Spelaren har själv valt passtyp den här dagen. */
  overridden: boolean;
};

export const DAY_TYPES: Record<DayType, { name: string; short: string; minutes: string | null; session: boolean; heavy: boolean }> = {
  match: { name: "Matchdag", short: "Match", minutes: null, session: false, heavy: false },
  recovery: { name: "Återhämtning", short: "Vila", minutes: null, session: false, heavy: false },
  compensation: { name: "Extra tung styrka", short: "Extra", minutes: "30–45 min", session: true, heavy: true },
  heavy: { name: "Tung styrka", short: "Tung", minutes: "30–45 min", session: true, heavy: true },
  power: { name: "Power", short: "Power", minutes: "20–25 min", session: true, heavy: false },
  extra: { name: "Extrapass", short: "Extra", minutes: "15–20 min", session: true, heavy: false },
  explosive: { name: "Explosivt helkropp", short: "Explosivt", minutes: "ca 15 min", session: true, heavy: false },
  priming: { name: "Toppning", short: "Toppning", minutes: "ca 10 min", session: true, heavy: false },
  rest: { name: "Inget gympass", short: "–", minutes: null, session: false, heavy: false },
};

/** Minst så här många dagar mellan matcherna räknas som ett långt uppehåll. */
export const LONG_GAP = 9;
/** Längre än så här mellan matcherna: passen i mitten heter UTV i stället för MD+n. */
export const LABEL_GAP = 14;

const FIELD_RANK: Record<FieldIntensity, number> = { light: 0, normal: 1, hard: 2 };

type Plan = { label: string; type: DayType; compressed?: boolean };

function range(from: string, to: string): string[] {
  const out: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
  return out;
}

/** Utvecklingspass: tung styrka och kraft varvas, med början på veckans första passdag. */
function alternate(days: string[]): DayType[] {
  let week = "";
  let i = 0;
  return days.map((d) => {
    const w = weekStartISO(d);
    if (w !== week) {
      week = w;
      i = 0;
    }
    return i++ % 2 === 0 ? "heavy" : "power";
  });
}

/**
 * Dagarna mellan MD+2 och MD-2 med bestämda roller: MD+3 först, sedan MD-4,
 * MD-3 och vila. Vid mycket långa uppehåll (över 14 dagar) blir det i stället
 * utvecklingspass måndag, tisdag, torsdag och fredag, med vila dagen före MD-2.
 */
function planMiddle(middle: string[], gap: number, tailStart: string, field: Map<string, FieldIntensity>): Map<string, Plan> {
  const rest: Plan = { label: "Vila", type: "recovery" };
  const out = new Map<string, Plan>(middle.map((d) => [d, rest]));
  if (middle.length === 0) return out;
  if (gap > LABEL_GAP) {
    const days = middle.filter((d) => [0, 1, 3, 4].includes(daysBetween(weekStartISO(d), d)) && daysBetween(d, tailStart) > 1);
    alternate(days).forEach((type, i) => out.set(days[i], { label: "UTV", type }));
    return out;
  }
  out.set(middle[0], { label: "MD+3", type: "extra" });
  const open = new Set(middle);
  const window = range(addDays(middle[0], 1), addDays(tailStart, -1)).map((date) => ({ date, gym: open.has(date), field: field.get(date) }));
  const best = rankGap(window)[0];
  best?.roles.forEach((role, i) => {
    if (role !== "rest") out.set(window[i].date, { label: role, type: role === "MD-4" ? "heavy" : "power" });
  });
  return out;
}

/** Passdagarna i ett segment. `prev`/`next` är null när det saknas match på den sidan. */
function planSegment(candidates: string[], prev: string | null, next: string | null, roles?: Map<string, FieldIntensity>): Map<string, Plan> {
  const out = new Map<string, Plan>();
  const n = candidates.length;
  if (!prev && !next) {
    alternate(candidates).forEach((type, i) => out.set(candidates[i], { label: "UTV", type }));
    return out;
  }

  const gap = prev && next ? daysBetween(prev, next) : Infinity;
  const compressed = Boolean(prev && next) && n < 4;

  // Bakifrån: MD-2 och MD-1 före nästa match.
  const tailPlans: Plan[] = next ? [{ label: "MD-2", type: "explosive" }, { label: "MD-1", type: "priming" }] : [];
  const tail = tailPlans.slice(tailPlans.length - Math.min(n, tailPlans.length));
  const rest = candidates.slice(0, n - tail.length);
  // Framifrån: MD+1 och MD+2 efter förra matchen.
  const headPlans: Plan[] = prev ? [{ label: "MD+1", type: "heavy" }, { label: "MD+2", type: "power" }] : [];
  const head = headPlans.slice(0, Math.min(rest.length, headPlans.length));
  const middle = rest.slice(head.length);

  head.forEach((p, i) => out.set(rest[i], { ...p, compressed }));
  tail.forEach((p, i) => out.set(candidates[n - tail.length + i], { ...p, compressed }));

  if (roles && prev && next && middle.length > 0) {
    for (const [d, p] of planMiddle(middle, gap, candidates[n - tail.length], roles)) out.set(d, p);
    return out;
  }

  const label = (i: number) => (!prev || gap > LABEL_GAP ? "UTV" : `MD+${head.length + i + 1}`);
  if (gap >= LONG_GAP) {
    // Långt uppehåll: varva tungt och kraft. Sista passet före MD-2 är ett lätt extrapass.
    // Efter MD+2 (kraft) kommer ett tungt pass, sedan kraft, och så vidare.
    const types: DayType[] = prev ? middle.map((_, i) => (i % 2 === 0 ? "heavy" : "power")) : alternate(middle);
    middle.forEach((d, i) => out.set(d, { label: label(i), type: next && i === middle.length - 1 ? "extra" : types[i] }));
  } else {
    middle.forEach((d, i) => out.set(d, { label: label(i), type: "extra" }));
  }
  return out;
}

/**
 * MD-plan för `count` dagar från och med `from`. Matcher och träningar
 * utanför perioden räknas också, så att etiketterna blir rätt vid kanterna.
 */
export function planDays(from: string, count: number, matches: MatchInput[], fieldSessions: FieldInput[] = [], options: PlanOptions = {}): MdDay[] {
  const to = addDays(from, count - 1);
  const restMode = options.restAfterMatch ?? "always";
  const blocked = new Set(options.blocked ?? []);
  const overrides = options.overrides ?? {};

  const matchDates = [...new Set(matches.map((m) => m.date.slice(0, 10)))].sort();
  const opponentsByDate = new Map<string, string[]>();
  const playedLittle = new Map<string, boolean>();
  for (const m of matches) {
    const d = m.date.slice(0, 10);
    const list = opponentsByDate.get(d) ?? [];
    if (m.opponent) list.push(m.opponent);
    opponentsByDate.set(d, list);
    // Dubbelmatch samma dag: räknas som "spelade lite" bara om det gäller båda.
    playedLittle.set(d, (playedLittle.get(d) ?? true) && Boolean(m.playedLittle));
  }

  const fieldByDate = new Map<string, FieldIntensity>();
  const gymDates = new Set<string>();
  for (const f of fieldSessions) {
    const d = f.date.slice(0, 10);
    if (f.kind === "gym") {
      gymDates.add(d);
      continue;
    }
    const intensity = f.intensity ?? "normal";
    const prev = fieldByDate.get(d);
    if (!prev || FIELD_RANK[intensity] > FIELD_RANK[prev]) fieldByDate.set(d, intensity);
  }
  const isTrainingDay = (d: string) => fieldByDate.has(d) || gymDates.has(d);

  // Segment: före första matchen, mellan varje par av matcher och efter sista.
  const bounds: [string | null, string | null][] = [];
  if (matchDates.length === 0) bounds.push([null, null]);
  else {
    bounds.push([null, matchDates[0]]);
    for (let i = 0; i < matchDates.length - 1; i++) bounds.push([matchDates[i], matchDates[i + 1]]);
    bounds.push([matchDates.at(-1)!, null]);
  }

  const plans = new Map<string, Plan>();
  for (const [prev, next] of bounds) {
    // Öppna segment börjar/slutar på hela veckor, så att varvningen blir densamma oavsett fönster.
    const segStart = prev ? addDays(prev, 1) : addDays(weekStartISO(from), -7);
    const segEnd = next ? addDays(next, -1) : addDays(weekStartISO(to), 13);
    if (segStart > segEnd || segEnd < from || segStart > to) continue;

    // Regel 2: dagen efter matchen.
    const gap = prev && next ? daysBetween(prev, next) : Infinity;
    const restDay = restMode === "always" || (restMode === "mostly" && gap > 4);
    const forceDayAfter = restMode === "never" || (restMode === "mostly" && gap <= 4);
    const afterMatch = (): Plan => (playedLittle.get(prev!) ? { label: "Extra", type: "compensation" } : { label: "Vila", type: "recovery" });
    let first = segStart;
    if (prev && restDay) {
      plans.set(segStart, afterMatch());
      first = addDays(segStart, 1);
    }
    if (first > segEnd) continue;

    // Regel 3: passdagar. Regel 8: dagar spelaren inte kan träna räknas inte.
    const days = range(first, segEnd).filter((d) => !blocked.has(d));
    const training = options.trainingDays === "available" ? [] : days.filter(isTrainingDay);
    // Utan inlagd träning: alla dagar mellan två matcher, annars mån, tis, tor och fre.
    let candidates =
      training.length > 0 ? training : prev && next ? days : days.filter((d) => [0, 1, 3, 4].includes(daysBetween(weekStartISO(d), d)));
    if (prev && !restDay && forceDayAfter && !blocked.has(segStart) && !candidates.includes(segStart)) candidates = [segStart, ...candidates];

    for (const [d, p] of planSegment(candidates, prev, next, options.extras === "roles" ? fieldByDate : undefined)) plans.set(d, p);
    // Dagen efter matchen utan pass är fortfarande en återhämtningsdag.
    if (prev && !restDay && !plans.has(segStart) && !blocked.has(segStart)) plans.set(segStart, afterMatch());
  }

  // Utan gym dagen efter match är det fortfarande återhämtning.
  const closedDay = (date: string): Plan => {
    const type = plans.get(date)?.type;
    const afterMatch = options.trainingDays === "available" && (type === "recovery" || type === "compensation");
    return afterMatch ? { label: "Vila", type: "recovery" } : { label: "", type: "rest" };
  };

  return range(from, to).map((date) => {
    let dNext: number | null = null;
    let dPrev: number | null = null;
    for (const m of matchDates) {
      const diff = daysBetween(date, m);
      if (diff >= 0 && (dNext === null || diff < dNext)) dNext = diff;
      if (diff <= 0 && (dPrev === null || -diff < dPrev)) dPrev = -diff;
    }
    let plan: Plan = dNext === 0 ? { label: "MD", type: "match" } : blocked.has(date) ? closedDay(date) : (plans.get(date) ?? { label: "", type: "rest" });
    const override = dNext !== 0 && !blocked.has(date) ? overrides[date] : undefined;
    if (override && override !== plan.type) {
      plan = override === "rest" ? { label: "", type: "rest" } : { label: DAY_TYPES[plan.type].session ? plan.label : "Extra", type: override };
    }
    const field = fieldByDate.get(date) ?? null;
    return {
      date,
      label: plan.label,
      type: plan.type,
      session: DAY_TYPES[plan.type].session,
      dNext,
      dPrev,
      compressed: Boolean(plan.compressed),
      opponents: opponentsByDate.get(date) ?? [],
      field,
      plannedGym: gymDates.has(date),
      avoidHeavyLowerBody: field === "hard" && DAY_TYPES[plan.type].heavy,
      blocked: blocked.has(date),
      overridden: Boolean(override && override !== plans.get(date)?.type),
    };
  });
}

/** Måndag–söndag för veckan som innehåller `date`. */
export function planWeek(date: string, matches: MatchInput[], fieldSessions: FieldInput[] = []): MdDay[] {
  return planDays(weekStartISO(date), 7, matches, fieldSessions);
}

/** En enskild dag. */
export function mdForDate(date: string, matches: MatchInput[], fieldSessions: FieldInput[] = []): MdDay {
  return planDays(date, 1, matches, fieldSessions)[0];
}

/** Kort förklaring av dagen, för gränssnittet. */
export function dayPurpose(day: MdDay): string {
  switch (day.type) {
    case "match":
      return "Inget gympass. Uppvärmningen är en del av träningen: hopp och landning, aktivering och axel.";
    case "recovery":
      return "Återhämtningsdag. Rörlighet, rehab, massage eller lugn cykel.";
    case "compensation":
      return "Du spelade lite i matchen, så du kan köra ett extra tungt pass idag.";
    case "heavy":
      return "Tung helkroppsstyrka. Få men tunga set med hög kvalitet.";
    case "power":
      return "Explosiva lyft och kompletterande styrka. Fart och kvalitet i varje rep.";
    case "extra":
      return "Kort extrapass: skadeförebyggande och dina egna svagheter.";
    case "explosive":
      return "Laddade hopp, medicinboll och explosiva helkroppsrörelser. Ingen trötthet.";
    case "priming":
      return "Toppning: två–tre explosiva övningar med mycket låg volym. Väck nervsystemet inför matchen.";
    case "rest":
      return day.blocked ? "Du har markerat att du inte kan träna den här dagen. Passen runt omkring är omräknade." : "Inget gympass planerat.";
  }
}

/** Sorteringsordning för statistik per MD-dag: MD+1, MD+2, MD+3 …, MD-2, MD-1, Extra, UTV. */
export function mdSortKey(label: string): number {
  const m = /^MD([+-])(\d+)$/.exec(label);
  if (!m) return label === "Extra" ? 50 : label === "UTV" ? 60 : 100;
  const n = Number(m[2]);
  return m[1] === "+" ? n : 40 - n;
}
