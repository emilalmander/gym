// =====================================================================
// MD-modellen (matchdagsperiodisering) – ren logik utan databas eller UI.
//
// MD = matchdag. MD-1 är dagen före match, MD+1 dagen efter. Varje dag får
// en etikett och en föreslagen passtyp utifrån spelarens matcher och
// planträningar. Allt räknas i hela dagar (svensk tid, "YYYY-MM-DD").
//
// Regler (se även docs/PLAN.md och tests/unit/md.test.ts):
// 1. Matchdag → MD, inget gympass.
// 2. Tätt mellan matcher (högst 4 dagar mellan två matcher) → bara
//    återhämtning och aktivering. Nästa match styr etiketten.
// 3. Annars, i den här ordningen: MD-1 aktivering, MD-2 kraft, MD+1
//    återhämtning, MD+2 måttlig belastning, MD-3/MD-4 huvudpass.
//    "När två etiketter krockar styr nästa match": MD-1/MD-2 vinner över
//    MD+1/MD+2.
// 4. Längre från match (och veckor utan match) → utvecklingsdagar enligt
//    ett fast veckomönster.
// 5. Aldrig två tunga dagar (huvudpass/utveckling) i rad. Den dag som har
//    tuff planträning får ge vika, annars den senare.
// 6. Tuff planträning samma dag → undvik tung underkropp.
// =====================================================================
import { addDays, daysBetween, weekStartISO } from "@/lib/dates";

export type DayType = "match" | "recovery" | "reload" | "main" | "power" | "activation" | "development";

export type FieldIntensity = "light" | "normal" | "hard";

export type MatchInput = { date: string; opponent?: string | null };
export type FieldInput = { date: string; intensity: FieldIntensity };

export type MdDay = {
  date: string;
  /** "MD", "MD-2", "MD+1" eller "UTV" (utvecklingsdag utan match i närheten). */
  label: string;
  /** Den andra etiketten när två krockar, t.ex. "MD+1" när dagen också är MD-1. */
  extraLabel: string | null;
  type: DayType;
  /** Dagar till nästa match (0 på matchdagen), null om ingen inom horisonten. */
  dNext: number | null;
  /** Dagar sedan förra matchen, null om ingen inom horisonten. */
  dPrev: number | null;
  /** Tätt mellan matcher (högst 4 dagar). */
  compressed: boolean;
  /** Motstånd den här dagen (flera vid dubbelmatch). */
  opponents: string[];
  /** Hårdaste planträningen den här dagen. */
  field: FieldIntensity | null;
  /** Tuff planträning samma dag: föreslå inte tung underkropp. */
  avoidHeavyLowerBody: boolean;
  /** Passtypen sänktes för att undvika två tunga dagar i rad. */
  eased: boolean;
};

/** Högst så här många dagar mellan två matcher räknas som tätt. */
export const COMPRESSED_GAP = 4;
/** Så långt bakåt och framåt letar vi efter matcher. */
const HORIZON = 14;
/** Etiketten MD±n visas bara inom en vecka från en match. */
const LABEL_RANGE = 7;

export const DAY_TYPES: Record<DayType, { name: string; short: string; heavy: boolean; gym: boolean }> = {
  match: { name: "Matchdag", short: "Match", heavy: false, gym: false },
  recovery: { name: "Återhämtning", short: "Återhämtning", heavy: false, gym: true },
  reload: { name: "Måttlig styrka", short: "Måttlig", heavy: false, gym: true },
  main: { name: "Huvudpass", short: "Huvudpass", heavy: true, gym: true },
  power: { name: "Kraft och explosivitet", short: "Kraft", heavy: false, gym: true },
  activation: { name: "Kort aktivering", short: "Aktivering", heavy: false, gym: true },
  development: { name: "Utvecklingspass", short: "Utveckling", heavy: true, gym: true },
};

/** Fast mönster för utvecklingsdagar (måndag = 0). Tunga dagar varvas med måttliga. */
const DEVELOPMENT_WEEK: DayType[] = ["development", "reload", "development", "reload", "development", "reload", "recovery"];

const FIELD_RANK: Record<FieldIntensity, number> = { light: 0, normal: 1, hard: 2 };

function weekdayIndex(iso: string): number {
  return daysBetween(weekStartISO(iso), iso);
}

function uniqueSorted(dates: string[]): string[] {
  return [...new Set(dates.map((d) => d.slice(0, 10)))].sort();
}

/** Etikett och passtyp för en dag, utan hänsyn till dagarna runt omkring (regel 1–4). */
function baseDay(date: string, matchDates: string[]): Omit<MdDay, "opponents" | "field" | "avoidHeavyLowerBody" | "eased"> {
  let dNext: number | null = null;
  let dPrev: number | null = null;
  for (const m of matchDates) {
    const diff = daysBetween(date, m);
    if (diff >= 0 && diff <= HORIZON && (dNext === null || diff < dNext)) dNext = diff;
    if (diff <= 0 && -diff <= HORIZON && (dPrev === null || -diff < dPrev)) dPrev = -diff;
  }

  if (dNext === 0) {
    return { date, label: "MD", extraLabel: null, type: "match", dNext, dPrev: 0, compressed: false };
  }

  const nextLabel = dNext !== null ? `MD-${dNext}` : null;
  const prevLabel = dPrev !== null ? `MD+${dPrev}` : null;
  const compressed = dNext !== null && dPrev !== null && dNext + dPrev <= COMPRESSED_GAP;

  if (compressed) {
    return {
      date,
      label: nextLabel!,
      extraLabel: prevLabel,
      type: dNext === 1 ? "activation" : "recovery",
      dNext,
      dPrev,
      compressed,
    };
  }

  const near = (d: number | null, max: number) => d !== null && d <= max;
  let type: DayType;
  let label: string;
  let extraLabel: string | null = null;

  if (near(dNext, 2)) {
    type = dNext === 1 ? "activation" : "power";
    label = nextLabel!;
    if (near(dPrev, 2)) extraLabel = prevLabel;
  } else if (near(dPrev, 2)) {
    type = dPrev === 1 ? "recovery" : "reload";
    label = prevLabel!;
    if (near(dNext, 4)) extraLabel = nextLabel;
  } else if (near(dNext, 4)) {
    type = "main";
    label = nextLabel!;
  } else {
    type = DEVELOPMENT_WEEK[weekdayIndex(date)];
    label = near(dNext, LABEL_RANGE) ? nextLabel! : near(dPrev, LABEL_RANGE) ? prevLabel! : "UTV";
  }

  return { date, label, extraLabel, type, dNext, dPrev, compressed };
}

/**
 * MD-plan för `count` dagar från och med `from`. Matcher och planträningar
 * utanför perioden räknas också, så att etiketterna blir rätt vid kanterna.
 */
export function planDays(from: string, count: number, matches: MatchInput[], fieldSessions: FieldInput[] = []): MdDay[] {
  const matchDates = uniqueSorted(matches.map((m) => m.date));
  const opponentsByDate = new Map<string, string[]>();
  for (const m of matches) {
    const d = m.date.slice(0, 10);
    const list = opponentsByDate.get(d) ?? [];
    if (m.opponent) list.push(m.opponent);
    opponentsByDate.set(d, list);
  }
  const fieldByDate = new Map<string, FieldIntensity>();
  for (const f of fieldSessions) {
    const d = f.date.slice(0, 10);
    const prev = fieldByDate.get(d);
    if (!prev || FIELD_RANK[f.intensity] > FIELD_RANK[prev]) fieldByDate.set(d, f.intensity);
  }

  // Räkna med en marginal på en vecka åt båda hållen, så att regel 5 ger
  // samma svar oavsett vilket fönster man tittar på.
  const pad = 7;
  const start = addDays(from, -pad);
  const days: MdDay[] = [];
  for (let i = 0; i < count + pad * 2; i++) {
    const date = addDays(start, i);
    const base = baseDay(date, matchDates);
    const field = fieldByDate.get(date) ?? null;
    days.push({
      ...base,
      opponents: opponentsByDate.get(date) ?? [],
      field,
      avoidHeavyLowerBody: field === "hard" && DAY_TYPES[base.type].gym && base.type !== "recovery" && base.type !== "activation",
      eased: false,
    });
  }

  // Regel 5: aldrig två tunga dagar i rad.
  for (let i = 1; i < days.length; i++) {
    const a = days[i - 1];
    const b = days[i];
    if (!DAY_TYPES[a.type].heavy || !DAY_TYPES[b.type].heavy) continue;
    // Behåll den dag som inte har tuff planträning. Annars behålls den första.
    const ease = a.avoidHeavyLowerBody && !b.avoidHeavyLowerBody ? a : b;
    ease.type = "reload";
    ease.eased = true;
  }

  return days.slice(pad, pad + count);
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
      return "Inget gympass. Uppvärmning och aktivering inför matchen.";
    case "recovery":
      return day.compressed
        ? "Tätt mellan matcherna. Rörlighet och lätt cykel."
        : "Rörlighet och lätt cykel. Kompensationspass om du spelade lite.";
    case "reload":
      return day.eased ? "Måttlig styrka, så att du inte har två tunga dagar i rad." : "Måttlig styrka och teknik.";
    case "main":
      return "Veckans tyngsta pass: tung styrka och excentriskt.";
    case "power":
      return "Hopp, kast och snabba lyft. Måttlig volym.";
    case "activation":
      return day.compressed && day.dPrev === 1
        ? "Dagen efter och dagen före match: rörlighet och kort aktivering."
        : "Kort aktivering, ungefär 20 minuter. Inget tungt.";
    case "development":
      return "Ingen match nära. Utvecklingspass med mer belastning.";
  }
}

/** Sorteringsordning för statistik per MD-dag: MD-4 … MD-1, MD, MD+1, MD+2, övrigt. */
export function mdSortKey(label: string): number {
  if (label === "MD") return 0;
  const m = /^MD([+-])(\d+)$/.exec(label);
  if (!m) return 100;
  const n = Number(m[2]);
  return m[1] === "-" ? -n : 10 + n;
}
