// GAMEPLAN GYM – demo 2. Samma funktioner som demo 1, ombyggd efter
// best practice för mobilappar:
//  - En sak i fokus per skärm, huvudknappen nere i tumzonen.
//  - Fem fasta flikar i bottenmenyn, ingen dold meny som byter betydelse.
//  - Passet loggas en övning i taget, med vilotimer, i stället för en lång lista.
//  - Inställningar som korta grupper som öppnas i ark, inte ett långt formulär.
//  - Tydliga tomma lägen, snabb feedback (toast med Ångra) och demokontroller
//    samlade i en egen panel så att de inte blandas med appen.
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import {
  canDo,
  type Level,
  CATEGORY_LABEL,
  CATEGORY_ORDER,
  EQUIPMENT_LABEL,
  EXERCISES,
  PREVENTION_BLOCKS,
  alternativesFor,
  getExercise,
  type Equipment,
  type PreventionKey,
} from "@/content/ovningar";
import { addDays, daysBetween, formatDate, isoWeekNumber, todayISO, weekStartISO } from "@/lib/dates";
import { EXPERIENCE, FOCUS, FOCUS_KEYS, POSITIONS, maxLevelFor, type ExperienceKey, type FocusKey } from "@/lib/focus";
import { DAY_TYPES, REST_AFTER_MATCH, dayPurpose, mdSortKey, planDays, type DayType, type FieldInput, type MatchInput, type MdDay, type RestAfterMatch } from "@/lib/md";
import { progressionHint, quickPick, varySession, VARIATION, type ProgressionHint, type VariationKey } from "@/lib/variation";
import { CoachQuestions, Concept, DayEditor, ExerciseForm, RestQuestion, VideoLink, type Team } from "./extras";
import { describePrescription, QUALITY_TIP, suggestSession, type Prescription, type Wellness } from "@/lib/suggest";
import type { TemplateItem } from "@/lib/templates";
import { Ball, HealthCard, HealthForm, HealthHistory, InjuryNudge, InjuryScreen, MatchCycle, RehabCard, RehabDetail, RehabScreen, seedHealth, seedInjuries, seedRehab, type HealthEntry, type HealthLog, type Injury, type RehabProgram } from "./health";
import { CoachTemplates, MyTemplates, SEED_COACH, SEED_MINE, type DemoTemplate } from "./templates";

const TODAY = todayISO();
const MON = weekStartISO(TODAY);
const WD = ["Mån", "Tis", "Ons", "Tor", "Fre", "Lör", "Sön"];

export const TYPE_COLOR: Record<DayType, string> = {
  match: "#ff3346",
  heavy: "#ff5a5f",
  compensation: "#ff9aa8",
  power: "#ff8a3d",
  extra: "#d9dde6",
  explosive: "#ffc247",
  priming: "#fff07a",
  recovery: "#5cc8ff",
  rest: "rgb(255 255 255 / .1)",
};

type Scenario = "vanlig" | "tva" | "cup" | "ingen" | "glest";
const SCENARIO_NAME: Record<Scenario, string> = { vanlig: "En match i veckan", tva: "Två i veckan", cup: "Cuphelg", glest: "Var tionde dag", ingen: "Uppehåll" };

// Kalendern visar hela innevarande och nästa år. Matcherna följer schemat hela
// säsongen, med sommaruppehåll mitt i juni till mitten av augusti.
export const CAL_FROM = `${TODAY.slice(0, 4)}-01-01`;
export const CAL_TO = `${Number(TODAY.slice(0, 4)) + 1}-12-31`;
const CAL_DAYS = daysBetween(CAL_FROM, CAL_TO) + 1;
const inBreak = (d: string) => d.slice(5) >= "06-15" && d.slice(5) <= "08-15";
const OPP = ["IK Norrsken", "HK Vågen", "Lugi", "Redbergslid", "Kärra", "Önnered", "Kroppskultur", "Ystad", "Skövde", "Alingsås"];
const WK_FROM = Math.floor(daysBetween(MON, CAL_FROM) / 7) - 1;
const WK_TO = Math.ceil(daysBetween(MON, CAL_TO) / 7) + 1;

function scenarioMatches(s: Scenario): MatchInput[] {
  if (s === "ingen") return [];
  if (s === "glest") return gapMatches(10);
  const out: MatchInput[] = [];
  const w = (week: number, day: number, opponent: string) => {
    const date = addDays(MON, week * 7 + day);
    if (!inBreak(date)) out.push({ date, opponent });
  };
  for (let wk = WK_FROM; wk <= WK_TO; wk++) {
    const opp = OPP[(((wk + 1) % OPP.length) + OPP.length) % OPP.length];
    if (s === "cup" && wk === 0) {
      w(0, 4, "Cup: Kroppskultur");
      w(0, 5, "Cup: Önnered");
      w(0, 5, "Cup: Kärra");
      w(0, 6, "Cup: final");
      continue;
    }
    if (s === "tva" && wk % 2 === 0) w(wk, 2, OPP[(((wk + 5) % OPP.length) + OPP.length) % OPP.length]);
    w(wk, 5, opp);
  }
  return out;
}
/** Matcher med ett bestämt antal dagar emellan, för att se hur planen reagerar. */
function gapMatches(gap: number): MatchInput[] {
  const out: MatchInput[] = [];
  let i = 0;
  for (let d = addDays(MON, -2); d >= CAL_FROM; d = addDays(d, -gap)) if (!inBreak(d)) out.unshift({ date: d, opponent: "" });
  for (let d = addDays(MON, -2 + gap); d <= CAL_TO; d = addDays(d, gap)) if (!inBreak(d)) out.push({ date: d, opponent: "" });
  return out.map((m) => ({ ...m, opponent: `Match ${++i}` }));
}

// Laget tränar måndag, tisdag (tuff), torsdag och fredag, utom på sommaren.
const SAMPLE_FIELD: FieldInput[] = Array.from({ length: WK_TO - WK_FROM + 1 }, (_, k) => WK_FROM + k).flatMap((wk) =>
  [0, 1, 3, 4]
    .map((d) => ({ date: addDays(MON, wk * 7 + d), intensity: d === 1 ? ("hard" as const) : ("normal" as const), kind: "team" as const }))
    .filter((f) => !inBreak(f.date)),
);
const intensityName = (i: FieldInput["intensity"]) => (i === "hard" ? "tuff" : i === "light" ? "lätt" : "normal");

type Profile = {
  name: string;
  position: string;
  experience: ExperienceKey;
  equipment: Equipment;
  main: FocusKey;
  complements: FocusKey[];
  role: "spelare" | "tranare";
  restAfterMatch: RestAfterMatch | "team";
  variation: VariationKey;
  progression: "auto" | "ask" | "off";
};

type LoggedSet = { kg: string; reps: string; rir: number | null; done: boolean };
type WorkoutState = { date: string; label: string; type: DayType; items: Prescription[]; sets: LoggedSet[][] };
type Summary = { label: string; type: DayType; sets: number; total: number; minutes: number; volume: number; exercises: number };
type Screen = "idag" | "anpassa" | "skador" | "rehab" | "kalender" | "pass" | "klar" | "utveckling" | "bibliotek" | "profil" | "om" | "laget";
type Tab = "idag" | "kalender" | "pass" | "utveckling" | "bibliotek" | "laget" | "om";
type Toast = { text: string; undo?: () => void; id: number };

const TAB_OF: Record<Screen, Tab> = {
  idag: "idag",
  anpassa: "idag",
  profil: "idag",
  skador: "idag",
  rehab: "idag",
  kalender: "kalender",
  pass: "pass",
  klar: "pass",
  utveckling: "utveckling",
  bibliotek: "bibliotek",
  laget: "laget",
  om: "om",
};

// ------------------------------------------------------------------ Ikoner
const I = {
  today: "M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z",
  cal: "M4 6h16v14H4zM4 10h16M8 3v4m8-4v4M9 14h2m4 0h2m-10 3h2",
  bolt: "M2.5 12h19M6 7.5v9M9 9v6M18 7.5v9M15 9v6",
  chart: "M4 20V10m6 10V4m6 16v-7m4 7H3",
  book: "M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM4 21V5M8 7h7",
  info: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v5M12 8h.01",
  team: "M16 19v-1a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1M9.5 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM21 19v-1a4 4 0 0 0-3-3.87M16 4.13a3 3 0 0 1 0 5.74",
  list: "M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01",
  play: "M7 4.5v15l12-7.5z",
  chev: "m9 6 6 6-6 6",
  back: "m15 6-6 6 6 6",
  dots: "M5 12h.01M12 12h.01M19 12h.01",
  dice: "M5 4h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zM8.5 8.5h.01M15.5 15.5h.01M12 12h.01",
  swap: "M7 7h12l-3-3M17 17H5l3 3",
  x: "M6 6l12 12M18 6 6 18",
  plus: "M12 5v14M5 12h14",
  user: "M20 21v-1a5 5 0 0 0-5-5H9a5 5 0 0 0-5 5v1M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z",
  flask: "M9 3h6M10 3v6L4.5 18.5A1.7 1.7 0 0 0 6 21h12a1.7 1.7 0 0 0 1.5-2.5L14 9V3M7 15h10",
};
function Icon({ d, size = 22 }: { d: string; size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={d} />
    </svg>
  );
}

function Md({ day, big = false }: { day: Pick<MdDay, "label" | "type">; big?: boolean }) {
  return (
    <span
      className="md"
      style={{ ["--c" as string]: TYPE_COLOR[day.type], ...(day.type === "rest" ? { color: "var(--faint)" } : {}), ...(big ? { height: 34, minWidth: 72, fontSize: 20, borderRadius: 11 } : {}) }}
    >
      {day.label || "–"}
    </span>
  );
}

function Empty({ icon, title, text, action }: { icon: string; title: string; text: string; action?: ReactNode }) {
  return (
    <div className="empty glass">
      <span className="empty-ico" aria-hidden>
        <Icon d={icon} size={26} />
      </span>
      <b>{title}</b>
      <p className="small muted">{text}</p>
      {action}
    </div>
  );
}

/** Sektionen som syns ovanför bottenmenyn: skärmens huvudknapp, i tumzonen. */
function Dock({ children }: { children: ReactNode }) {
  return <div className="dockbar">{children}</div>;
}


// ------------------------------------------------------------------ App
/** Visa handbollsmarkeringen (inställning i Profil). Sätts av App varje rendering. */
let showBallGlobal = true;

function App() {
  const [screen, setScreen] = useState<Screen>("idag");
  const scrolls = useRef<Partial<Record<Screen, number>>>({});
  const [startedAt, setStartedAt] = useState(0);
  const [scenario, setScenario] = useState<Scenario>("vanlig");
  const [extraMatches, setExtraMatches] = useState<MatchInput[]>([]);
  const [field, setField] = useState<FieldInput[]>(SAMPLE_FIELD);
  const [selected, setSelected] = useState(TODAY);
  const [profile, setProfile] = useState<Profile>({
    name: "Alex",
    position: "V9",
    experience: "intermediate",
    equipment: "gym",
    main: "explosivitet",
    complements: ["axelstabilitet", "lopstyrka"],
    role: "spelare",
    restAfterMatch: "team",
    variation: "little",
    progression: "auto",
  });
  const [team, setTeam] = useState<Team>({ name: "F15 Testlaget", level: "ungdom", sessions: 4, restAfterMatch: "always" });
  const [blocked, setBlocked] = useState<string[]>([]);
  const [overrides, setOverrides] = useState<Record<string, DayType>>({});
  const [gap, setGap] = useState<number | null>(null);
  const [reroll, setReroll] = useState<Record<string, number>>({});
  const [, setExVersion] = useState(0);
  const isCoach = profile.role === "tranare";
  const restAfterMatch = profile.restAfterMatch === "team" ? team.restAfterMatch : profile.restAfterMatch;
  const [health, setHealth] = useState<HealthLog>(seedHealth);
  const [injuries, setInjuries] = useState<Injury[]>(seedInjuries);
  const [rehab, setRehab] = useState<RehabProgram[]>(seedRehab);
  const [showBall, setShowBall] = useState(true);
  const backTo = useRef<Screen>("idag");
  showBallGlobal = showBall;
  const [little, setLittle] = useState<string[]>([]);
  const [blocks, setBlocks] = useState<PreventionKey[]>([]);
  const [swaps, setSwaps] = useState<Record<number, string>>({});
  const [workout, setWorkout] = useState<WorkoutState | null>(null);
  const [done, setDone] = useState<{ date: string; label: string; type: DayType }[]>([]);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [online, setOnline] = useState(true);
  const [queue, setQueue] = useState(0);
  const [fresh, setFresh] = useState(false);
  const [sheet, setSheet] = useState<{ title?: string; body: ReactNode } | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);
  const [pendingStart, setPendingStart] = useState(false);
  const [goal, setGoal] = useState(3);
  const [mine, setMine] = useState<DemoTemplate[]>(SEED_MINE);
  const [coachT, setCoachT] = useState(SEED_COACH);
  const shared = coachT
    .filter((t) => t.share.mode === "all" || (t.share.mode === "some" && t.share.members.includes(profile.name)))
    .map((t) => ({ ...t, personal: t.share.mode === "some" }));

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4500);
    return () => clearTimeout(t);
  }, [toast]);
  const say = (text: string, undo?: () => void) => setToast({ text, undo, id: Date.now() });

  const matches = useMemo(
    () => (fresh ? extraMatches : [...(gap ? gapMatches(gap) : scenarioMatches(scenario)), ...extraMatches]).map((m) => ({ ...m, playedLittle: little.includes(m.date) })),
    [scenario, gap, extraMatches, little, fresh],
  );
  const fieldUsed = useMemo(() => (fresh ? field.filter((f) => !SAMPLE_FIELD.includes(f)) : field), [fresh, field]);
  const weeks = useMemo(() => planDays(addDays(MON, -7), 28, matches, fieldUsed, { restAfterMatch, blocked, overrides }), [matches, fieldUsed, restAfterMatch, blocked, overrides]);
  const autoWeeks = useMemo(() => planDays(addDays(MON, -7), 28, matches, fieldUsed, { restAfterMatch, blocked }), [matches, fieldUsed, restAfterMatch, blocked]);
  const day = useMemo(
    () => weeks.find((d) => d.date === selected) ?? planDays(selected, 1, matches, fieldUsed, { restAfterMatch, blocked, overrides })[0],
    [weeks, selected, matches, fieldUsed, restAfterMatch, blocked, overrides],
  );
  const histDays = useMemo(() => planDays(addDays(MON, -77), 84, matches, fieldUsed, { restAfterMatch }), [matches, fieldUsed, restAfterMatch]);
  const heat = useMemo(
    () => histDays.map((d) => ({ ...d, done: (!fresh && d.date < TODAY && d.session && hash01(d.date) < 0.82) || done.some((x) => x.date === d.date) })),
    [histDays, fresh, done],
  );
  const sessions = useMemo(() => [...heat.filter((d) => d.done && d.date < TODAY).map((d) => ({ date: d.date, label: d.label, type: d.type })), ...done], [heat, done]);
  const stats = weekStats(sessions);
  const onCal = screen === "kalender";
  const cal = useMemo(() => (onCal ? planDays(CAL_FROM, CAL_DAYS, matches, fieldUsed, { restAfterMatch, blocked, overrides }) : []), [onCal, matches, fieldUsed, restAfterMatch, blocked, overrides]);
  const calAuto = useMemo(() => (onCal ? planDays(CAL_FROM, CAL_DAYS, matches, fieldUsed, { restAfterMatch, blocked }) : []), [onCal, matches, fieldUsed, restAfterMatch, blocked]);
  const todayDay = weeks.find((d) => d.date === TODAY)!;

  // Hälsokollen styr passet: återhämtning och besvär räknas om till ömhet (1 = inte öm, 5 = mycket öm).
  const hToday = health[TODAY];
  const w: Wellness | null = hToday ? ({ sleep: hToday.sleep, energy: hToday.energy, soreness: Math.max(6 - hToday.recovery, hToday.pain) } as Wellness) : null;
  const cycle = useMemo(() => planDays(TODAY, 14, matches, fieldUsed, { restAfterMatch, blocked, overrides }), [matches, fieldUsed, restAfterMatch, blocked, overrides]);
  const suggestion = useMemo(
    () =>
      suggestSession({
        type: day.type,
        experience: profile.experience,
        equipment: profile.equipment,
        mainFocus: profile.main,
        complements: profile.complements,
        position: profile.position,
        avoidHeavyLowerBody: day.avoidHeavyLowerBody,
        wellness: w,
        completedWorkouts: 12 + done.length,
        extraBlocks: blocks,
        field: day.field,
        compressed: day.compressed,
      }),
    [day, profile, w, done.length, blocks],
  );
  const level = maxLevelFor(profile.experience);
  const varied = useMemo(
    () =>
      varySession(suggestion.items, {
        seed: `${weekStartISO(day.date)}-${day.type}-${reroll[day.date] ?? 0}`,
        amount: reroll[day.date] ? 1 : VARIATION[profile.variation].amount,
        equipment: profile.equipment,
        maxLevel: level,
        keepSources: PREVENTION_BLOCKS.map((b) => b.key),
      }),
    [suggestion.items, day.date, day.type, reroll, profile.variation, profile.equipment, level],
  );
  const items = varied.map((p, i) => (swaps[i] ? { ...p, slug: swaps[i] } : p));

  useEffect(() => {
    if (pendingStart && selected === TODAY) {
      setPendingStart(false);
      startWorkout();
    }
  });

  /** Byter skärm och kommer ihåg var man var i listan på förra skärmen. */
  const go = (target: Screen, opts: { keepDay?: boolean } = {}) => {
    scrolls.current[screen] = window.scrollY;
    setSheet(null);
    if (target === "idag" && !opts.keepDay) {
      setSelected(TODAY);
      setSwaps({});
    }
    setScreen(target);
    requestAnimationFrame(() => window.scrollTo({ top: target === screen ? 0 : scrolls.current[target] ?? 0 }));
  };
  /** Trycker man på fliken man redan är på hoppar man till toppen / tillbaka till fliken. */
  const tabTo = (tab: Tab) => {
    const root: Screen = tab === "pass" ? (workout ? "pass" : summary ? "klar" : "pass") : (tab as Screen);
    if (TAB_OF[screen] === tab && screen === root) {
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    if (tab === "pass" && !workout && !summary) return openStart();
    go(root);
  };
  const bump = () => setExVersion((v) => v + 1);

  function editDay(date: string) {
    const d = cal.find((x) => x.date === date) ?? weeks.find((x) => x.date === date)!;
    const auto = calAuto.find((x) => x.date === date) ?? autoWeeks.find((x) => x.date === date)!;
    setSheet({
      body: (
        <DayEditor
          key={date + JSON.stringify(overrides[date]) + blocked.includes(date)}
          day={d}
          auto={auto}
          blocked={blocked.includes(date)}
          override={overrides[date]}
          onBlocked={(v) => {
            const prev = blocked;
            setBlocked(v ? [...blocked, date] : blocked.filter((x) => x !== date));
            setSheet(null);
            say(v ? "Markerad: kan inte träna. Passen räknades om." : "Dagen är öppen igen.", () => setBlocked(prev));
          }}
          onOverride={(t) => {
            const prev = overrides;
            const next = { ...overrides };
            if (t) next[date] = t;
            else delete next[date];
            setOverrides(next);
            setSheet(null);
            say(t ? `Ändrat till ${DAY_TYPES[t].name.toLowerCase()}.` : "Tillbaka till appens förslag.", () => setOverrides(prev));
          }}
          onOpen={() => pick(date)}
          showBall={showBall}
          ball={hasBall(date)}
          onBall={() => {
            toggleBall(date);
            setSheet(null);
          }}
        />
      ),
    });
  }

  function quick(i: number) {
    const p = quickPick(items[i].slug, items.map((x) => x.slug), profile.equipment, level);
    if (!p) return say("Hittade ingen annan övning som passar.");
    const prev = swaps;
    setSwaps({ ...swaps, [i]: p.slug });
    say(`Bytte till ${p.name}.`, () => setSwaps(prev));
  }

  function applyHint(i: number, hint: ProgressionHint) {
    if (!workout) return;
    if (hint.kind === "weight") {
      setWorkout({ ...workout, sets: workout.sets.map((row, j) => (j === i ? row.map((x) => (x.done ? x : { ...x, kg: String(hint.to).replace(".", ",") })) : row)) });
    } else if (hint.kind === "set") {
      setWorkout({
        ...workout,
        items: workout.items.map((p, j) => (j === i ? { ...p, sets: p.sets + 1 } : p)),
        sets: workout.sets.map((row, j) => (j === i ? [...row, { kg: "", reps: "", rir: null, done: false }] : row)),
      });
    } else {
      setWorkout({ ...workout, items: workout.items.map((p, j) => (j === i ? { ...p, reps: p.reps.replace(/\d+$/, (n) => String(Number(n) + 2)) } : p)) });
    }
  }
  const pick = (date: string) => {
    setSelected(date);
    setSwaps({});
    setBlocks([]);
    go("anpassa", { keepDay: true });
  };

  function begin(wo: WorkoutState) {
    setWorkout(wo);
    setSummary(null);
    setStartedAt(Date.now());
    go("pass");
  }
  function startWorkout() {
    begin({ date: day.date, label: day.label, type: day.type, items, sets: items.map((p) => Array.from({ length: p.sets }, () => ({ kg: "", reps: "", rir: null, done: false }))) });
  }
  function startTemplate(t: { type: DayType; items: TemplateItem[] }) {
    const its: Prescription[] = t.items.map((i) => ({ ...i, source: "bas" }));
    begin({ date: TODAY, label: todayDay.session && todayDay.label ? todayDay.label : "Extra", type: t.type, items: its, sets: its.map((p) => Array.from({ length: p.sets }, () => ({ kg: "", reps: "", rir: null, done: false }))) });
  }
  /** Snabbstart från Bibliotek: ett nytt pass av en viss typ. */
  function startType(type: DayType) {
    const sug = suggestSession({
      type,
      experience: profile.experience,
      equipment: profile.equipment,
      mainFocus: profile.main,
      complements: profile.complements,
      position: profile.position,
      avoidHeavyLowerBody: false,
      wellness: w,
      completedWorkouts: 12 + done.length,
      extraBlocks: [],
      field: null,
      compressed: false,
    });
    const its = varySession(sug.items, { seed: String(Math.random()), amount: 0.6, equipment: profile.equipment, maxLevel: level, keepSources: PREVENTION_BLOCKS.map((b) => b.key) });
    begin({ date: TODAY, label: QUICK_MD[type] ?? "Extra", type, items: its, sets: its.map((p) => Array.from({ length: p.sets }, () => ({ kg: "", reps: "", rir: null, done: false }))) });
  }

  function finish() {
    if (!workout) return;
    const flat = workout.sets.flat();
    const ok = flat.filter((s) => s.done);
    const volume = Math.round(ok.reduce((sum, s) => sum + (parseFloat(s.kg.replace(",", ".")) || 0) * (parseInt(s.reps) || 0), 0));
    setDone([...done, { date: workout.date, label: workout.label, type: workout.type }]);
    setSummary({ label: workout.label, type: workout.type, sets: ok.length, total: flat.length, minutes: Math.max(1, Math.round((Date.now() - startedAt) / 60000)), volume, exercises: workout.items.length });
    setWorkout(null);
    go("klar");
  }

  /** Mittenknappen: väljer vad man vill köra, i stället för att starta direkt. */
  function openStart() {
    const t = todayDay;
    setSheet({
      title: "Vad vill du köra?",
      body: (
        <div className="list">
          {t.session ? (
            <button
              className="glass row tap"
              onClick={() => {
                setSelected(TODAY);
                setSwaps({});
                setPendingStart(true);
              }}
            >
              <Md day={t} />
              <span className="grow">
                <b>Dagens pass</b>
                <span className="small muted">{DAY_TYPES[t.type].name} · {DAY_TYPES[t.type].minutes}</span>
              </span>
              <Icon d={I.chev} />
            </button>
          ) : (
            <div className="glass row">
              <Md day={t} />
              <span className="grow">
                <b>Inget pass planerat idag</b>
                <span className="small muted">{dayPurpose(t)}</span>
              </span>
            </div>
          )}
          <button className="glass row tap" onClick={() => go("bibliotek")}>
            <span className="plus">★</span>
            <span className="grow">
              <b>Ett sparat pass</b>
              <span className="small muted">{mine.length} egna · {shared.length} från tränaren</span>
            </span>
            <Icon d={I.chev} />
          </button>
          <button
            className="glass row tap"
            onClick={() => {
              setSelected(TODAY);
              setReroll({ ...reroll, [TODAY]: (reroll[TODAY] ?? 0) + 1 });
              go("anpassa", { keepDay: true });
            }}
          >
            <span className="plus"><Icon d={I.dice} size={18} /></span>
            <span className="grow">
              <b>Slumpa ett pass</b>
              <span className="small muted">Samma typ som idag, andra övningar</span>
            </span>
            <Icon d={I.chev} />
          </button>
        </div>
      ),
    });
  }

  function swap(i: number) {
    const current = items[i].slug;
    const alts = alternativesFor(current, profile.equipment, maxLevelFor(profile.experience));
    setSheet({
      title: `Byt ${getExercise(current)?.name}`,
      body: (
        <>
          {alts.length === 0 && <p className="muted">Ingen annan övning med samma rörelse passar din utrustning.</p>}
          <div className="list">
            {alts.map((a) => (
              <button
                key={a.slug}
                className="glass row tap"
                onClick={() => {
                  const prev = swaps;
                  setSwaps({ ...swaps, [i]: a.slug });
                  setSheet(null);
                  say(`Bytte till ${a.name}.`, () => setSwaps(prev));
                }}
              >
                <span className="grow">
                  <b>{a.name}</b>
                  <span className="small muted">{EQUIPMENT_LABEL[a.needs]}</span>
                </span>
                <Icon d={I.chev} />
              </button>
            ))}
          </div>
        </>
      ),
    });
  }

  function exerciseActions(i: number) {
    const e = getExercise(items[i].slug)!;
    setSheet({
      title: e.name,
      body: (
        <div className="list">
          <button className="glass row tap" onClick={() => swap(i)}>
            <span className="plus"><Icon d={I.swap} size={18} /></span>
            <span className="grow"><b>Välj en annan övning</b><span className="small muted">Samma rörelse, din utrustning</span></span>
          </button>
          <button className="glass row tap" onClick={() => { setSheet(null); quick(i); }}>
            <span className="plus"><Icon d={I.dice} size={18} /></span>
            <span className="grow"><b>Quick pick</b><span className="small muted">Slumpa en ny övning direkt</span></span>
          </button>
          <button className="glass row tap" onClick={() => showExercise(e.slug)}>
            <span className="plus"><Icon d={I.info} size={18} /></span>
            <span className="grow"><b>Så gör du</b><span className="small muted">Instruktion, vanliga fel{e.video ? " och film" : ""}</span></span>
          </button>
        </div>
      ),
    });
  }

  function showExercise(slug: string) {
    const e = getExercise(slug)!;
    setSheet({
      title: e.name,
      body: (
        <>
          <div className="chips">
            <span className="tag" style={{ background: CAT_COLOR[e.category], color: "#140306" }}>{CATEGORY_LABEL[e.category]}</span>
            <span className="tag">{EQUIPMENT_LABEL[e.needs]}</span>
            <span className="tag">Nivå {e.level}</span>
            {e.perSide && <span className="tag">Per sida</span>}
          </div>
          <p>{e.instruction}</p>
          <p className="small" style={{ fontWeight: 700, marginBottom: 4 }}>Vanliga fel</p>
          <ul className="muted small" style={{ marginTop: 0 }}>
            {e.mistakes.map((m) => (
              <li key={m}>{m}</li>
            ))}
          </ul>
          {e.why && (
            <>
              <p className="small" style={{ fontWeight: 700, marginBottom: 4 }}>Därför hjälper den dig</p>
              <p className="muted small" style={{ marginTop: 0 }}>{e.why}</p>
            </>
          )}
          <VideoLink url={e.video} />
          {alternativesFor(slug, "gym", 3).length > 0 && (
            <>
              <p className="small" style={{ fontWeight: 700, margin: "14px 0 6px" }}>Liknande övningar</p>
              <div className="chips">
                {alternativesFor(slug, "gym", 3).slice(0, 6).map((a) => (
                  <button key={a.slug} className="chip" onClick={() => showExercise(a.slug)}>{a.name}</button>
                ))}
              </div>
            </>
          )}
          {isCoach && (
            <button className="btn glass" style={{ width: "100%", marginTop: 8 }} onClick={() => editExercise(slug)}>
              Ändra övningen
            </button>
          )}
        </>
      ),
    });
  }

  function editExercise(slug?: string) {
    setSheet({
      body: (
        <ExerciseForm
          exercise={slug ? getExercise(slug) : undefined}
          onDone={(e) => {
            bump();
            say(slug ? "Övningen är sparad för hela laget." : "Ny övning tillagd i banken.");
            showExercise(e.slug);
          }}
        />
      ),
    });
  }

  function openHealth() {
    setSheet({
      title: "Hälsokollen",
      body: (
        <HealthForm
          value={health[TODAY]}
          onSave={(e) => {
            setHealth({ ...health, [TODAY]: e });
            setSheet(null);
            say(e.pain >= 4 || e.recovery <= 2 ? "Sparat. Dagens pass är lättare." : "Sparat. Passet tar hänsyn till svaren.");
          }}
          onSkip={() => setSheet(null)}
        />
      ),
    });
  }
  const hasBall = (date: string) => field.some((f) => f.date === date && f.kind !== "gym") && fieldUsed.some((f) => f.date === date && f.kind !== "gym");
  function toggleBall(date: string) {
    const on = hasBall(date);
    setField(on ? field.filter((f) => !(f.date === date && f.kind !== "gym")) : [...field, { date, intensity: "normal", kind: "team" }]);
    say(on ? "Handbollsträning borttagen. Passen räknades om." : "Handbollsträning markerad. Passen räknades om.");
  }
  function toggleRehab(id: string) {
    const p = rehab.find((x) => x.id === id)!;
    const on = !p.done[TODAY];
    setRehab(rehab.map((x) => (x.id === id ? { ...x, done: { ...x.done, [TODAY]: on } } : x)));
    if (on) say(`Rehab genomförd: ${p.name}.`);
  }
  function openRehab(id: string) {
    const p = rehab.find((x) => x.id === id)!;
    setSheet({
      title: p.name,
      body: (
        <RehabDetail
          p={p}
          onToggle={() => {
            toggleRehab(id);
            setSheet(null);
          }}
          onNote={(t) => setRehab((all) => all.map((x) => (x.id === id ? { ...x, notes: { ...x.notes, [TODAY]: t } } : x)))}
        />
      ),
    });
  }
  const push = (s: Screen) => {
    backTo.current = screen === "anpassa" || screen === "skador" || screen === "rehab" || screen === "profil" ? (screen === "profil" ? "profil" : "idag") : screen;
    go(s, { keepDay: true });
  };

  function openDemo() {
    setSheet({
      title: "Demopanel",
      body: (
        <DemoPanel
          scenario={scenario}
          gap={gap}
          online={online}
          fresh={fresh}
          coach={isCoach}
          onScenario={(s) => {
            setScenario(s);
            setGap(null);
            setExtraMatches([]);
            setFresh(false);
            say(`Matchschema: ${SCENARIO_NAME[s].toLowerCase()}.`);
          }}
          onGap={(g) => {
            setGap(g);
            setExtraMatches([]);
            setFresh(false);
            say(`Match var ${g}:e dag.`);
          }}
          onOnline={(v) => {
            setOnline(v);
            if (v) setQueue(0);
            say(v ? "Nätet är tillbaka. Allt är sparat." : "Offline. Set sparas på telefonen tills nätet är tillbaka.");
          }}
          onFresh={(v) => {
            setFresh(v);
            setDone([]);
            setMine(v ? [] : SEED_MINE);
            setHealth(v ? {} : seedHealth());
            setInjuries(v ? [] : seedInjuries());
            setRehab(v ? [] : seedRehab());
            setExtraMatches([]);
            say(v ? "Visar appen som för en ny användare." : "Exempeldata är tillbaka.");
          }}
          rehab={rehab.some((p) => p.active)}
          onRehab={(v) => {
            setRehab(v ? seedRehab() : []);
            say(v ? "Spelaren har nu ett rehabprogram. Det syns under dagens pass." : "Ingen rehab. Rutan försvinner från Idag.");
          }}
          onRole={(r) => {
            setProfile({ ...profile, role: r });
            setSheet(null);
            setScreen(r === "tranare" ? "laget" : "idag");
            window.scrollTo({ top: 0 });
          }}
          onClose={() => setSheet(null)}
        />
      ),
    });
  }

  const initial = profile.name.slice(0, 1).toUpperCase() || "?";
  const tab = TAB_OF[screen];
  const progress = workout ? { done: workout.sets.flat().filter((x) => x.done).length, total: workout.sets.flat().length } : null;
  const titles: Partial<Record<Screen, string>> = {
    kalender: "Kalender",
    utveckling: "Utveckling",
    bibliotek: "Bibliotek",
    profil: "Profil",
    skador: "Skadeuppföljning",
    rehab: "Rehab",
    om: "Om upplägget",
    laget: team.name || "Laget",
  };
  const pushed = screen === "anpassa" || screen === "profil" || screen === "skador" || screen === "rehab";

  return (
    <div className="shell">
      <header className="top">
        {pushed ? (
          <button className="iconbtn" aria-label="Tillbaka" onClick={() => go(screen === "skador" || screen === "rehab" ? backTo.current : "idag", { keepDay: true })}>
            <Icon d={I.back} />
          </button>
        ) : (
          <span className="logo" aria-label="Gameplan Gym">
            <svg viewBox="0 0 32 32" aria-hidden width="26" height="26"><rect width="32" height="32" rx="9" fill="#ff3346" /><path d="M6 20h20" stroke="#14040a" strokeWidth="2.6" strokeLinecap="round" /><path d="M9 16v8M23 16v8" stroke="#14040a" strokeWidth="3.2" strokeLinecap="round" /><path d="M16 15V6m0 0-3.2 3.2M16 6l3.2 3.2" fill="none" stroke="#14040a" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </span>
        )}
        <span className="toptitle">{screen === "anpassa" ? "Anpassa passet" : screen === "pass" || screen === "klar" ? "" : titles[screen] ?? ""}</span>
        <button className="demo-pill" onClick={openDemo}>
          <Icon d={I.flask} size={15} /> Demo
        </button>
        {!isCoach && (
          <button className="avatar" onClick={() => go("profil")} aria-label="Profil och inställningar">
            {initial}
          </button>
        )}
      </header>

      <main key={screen} className={`screen${workout && screen !== "pass" && !isCoach ? " has-live" : ""}`}>
        {screen === "idag" && (
          <Home
            name={profile.name}
            day={day}
            todayDay={todayDay}
            selected={selected}
            onSelect={(d) => {
              setSelected(d);
              setSwaps({});
            }}
            workout={workout}
            progress={progress}
            items={items}
            minutes={suggestion.minutes}
            cycle={cycle}
            showBall={showBall}
            health={health[TODAY]}
            onHealth={openHealth}
            rehab={rehab}
            onRehabToggle={toggleRehab}
            onRehabOpen={openRehab}
            onRehabManage={() => push("rehab")}
            injuries={injuries}
            onInjuries={() => push("skador")}
            nextMatch={[...matches].sort((a, b) => a.date.localeCompare(b.date)).find((m) => m.date >= TODAY) ?? null}
            fresh={fresh}
            onStart={startWorkout}
            onCustomize={() => go("anpassa", { keepDay: true })}
            onContinue={() => go("pass")}
            onCalendar={() => go("kalender")}
            onConcept={() => go("om")}
          />
        )}
        {screen === "anpassa" && (
          <Customize
            showBall={showBall}
            ball={hasBall(day.date)}
            onBall={() => toggleBall(day.date)}
            day={day}
            suggestion={suggestion}
            items={items}
            little={day.dPrev === 1 ? little.includes(addDays(day.date, -1)) : null}
            setLittle={(v) => {
              const d = addDays(day.date, -1);
              setLittle(v ? [...little, d] : little.filter((x) => x !== d));
            }}
            onAddGym={() => {
              setField([...field, { date: day.date, kind: "gym" }]);
              say("Gympass inlagt. Veckan räknades om.");
            }}
            blocks={blocks}
            setBlocks={setBlocks}
            onActions={exerciseActions}
            onInfo={showExercise}
            onReroll={() => {
              setReroll({ ...reroll, [day.date]: (reroll[day.date] ?? 0) + 1 });
              setSwaps({});
            }}
            rerolled={Boolean(reroll[day.date])}
            onBack={() => {
              const next = { ...reroll };
              delete next[day.date];
              setReroll(next);
              setSwaps({});
            }}
            variation={VARIATION[profile.variation].name}
            onConcept={() => go("om")}
            hasWorkout={Boolean(workout)}
            onStart={startWorkout}
            onContinue={() => go("pass")}
          />
        )}
        {screen === "kalender" && (
          <Calendar
            days={cal}
            fresh={fresh && matches.length === 0}
            onPick={editDay}
            adjustments={blocked.length + Object.keys(overrides).length}
            onReset={() => {
              const pb = blocked;
              const po = overrides;
              setBlocked([]);
              setOverrides({});
              say("Kalendern är återställd.", () => {
                setBlocked(pb);
                setOverrides(po);
              });
            }}
            onAdd={() =>
              setSheet({
                title: "Lägg till",
                body: (
                  <AddForm
                    onMatch={(m) => {
                      setExtraMatches([...extraMatches, m]);
                      setSheet(null);
                      say(`Match mot ${m.opponent} inlagd. Passen räknades om.`);
                    }}
                    onField={(f) => {
                      setField([...field, f]);
                      setSheet(null);
                      say(f.kind === "gym" ? "Eget gympass inlagt." : "Handbollsträning inlagd.");
                    }}
                  />
                ),
              })
            }
          />
        )}
        {screen === "pass" && (
          <Workout
            workout={workout}
            online={online}
            queue={queue}
            onSet={(i, j, s) => {
              if (!workout) return;
              const sets = workout.sets.map((row) => row.slice());
              sets[i][j] = s;
              setWorkout({ ...workout, sets });
              if (!online && s.done) setQueue(queue + 1);
            }}
            onInfo={showExercise}
            progression={profile.progression}
            onApply={applyHint}
            onFinish={finish}
            onToday={() => go("idag")}
            onStartSheet={openStart}
            startedAt={startedAt}
          />
        )}
        {screen === "klar" && summary && <Done s={summary} week={done.length} onProgress={() => go("utveckling")} onHome={() => { setSummary(null); go("idag"); }} />}
        {screen === "utveckling" && <Progress health={health} sessions={sessions} heat={heat} goal={goal} fresh={fresh} onStart={() => go("idag")} onGoal={() => go("profil")} />}
        {screen === "bibliotek" && (
          <Library
            admin={isCoach}
            equipment={profile.equipment}
            maxLevel={level}
            onInfo={showExercise}
            onNew={() => editExercise()}
            onQuick={startType}
            hasWorkout={Boolean(workout)}
            renderTemplates={(top) => (
              <MyTemplates
                top={top}
                mine={mine}
                setMine={setMine}
                shared={shared}
                equipment={profile.equipment}
                maxLevel={maxLevelFor(profile.experience)}
                hasWorkout={Boolean(workout)}
                onStart={startTemplate}
                onContinue={() => go("pass")}
              />
            )}
          />
        )}
        {screen === "profil" && (
          <ProfileView
            profile={profile}
            setProfile={setProfile}
            team={team}
            openSheet={(title, body) => setSheet({ title, body })}
            closeSheet={() => setSheet(null)}
            onConcept={() => go("om")}
            onCoachView={() =>
              setSheet({
                title: "Det här ser tränaren",
                body: <Coach profile={profile} done={done.length} team={team.name} rehab={rehab} />,
              })
            }
            stats={stats}
            showBall={showBall}
            setShowBall={setShowBall}
            onInjuries={() => push("skador")}
            onRehab={() => push("rehab")}
            injuries={injuries.filter((i) => !i.archived).length}
            rehabCount={rehab.filter((p) => p.active).length}
            goal={goal}
            setGoal={setGoal}
            onRole={() => {
              setProfile({ ...profile, role: "tranare" });
              setScreen("laget");
              say("Du är i tränarläge. Byt tillbaka i Demo eller Profil.");
            }}
            say={say}
          />
        )}
        {screen === "om" && <Concept />}
        {screen === "skador" && <InjuryScreen injuries={injuries} setInjuries={setInjuries} say={say} openSheet={(title, body) => setSheet({ title, body })} closeSheet={() => setSheet(null)} />}
        {screen === "rehab" && <RehabScreen programs={rehab} setPrograms={setRehab} say={say} openSheet={(title, body) => setSheet({ title, body })} closeSheet={() => setSheet(null)} />}
        {screen === "laget" && (
          <Coach profile={{ ...profile, name: "Alex" }} done={done.length} team={team.name} rehab={rehab}>
            <CoachTemplates templates={coachT} setTemplates={setCoachT} members={["Alex", "Vera", "Sam"]} />
            <h3>Lagets inställningar</h3>
            <div className="glass card">
              <CoachQuestions team={team} setTeam={setTeam} />
              <button
                className="btn glass"
                style={{ width: "100%" }}
                onClick={() => {
                  setProfile({ ...profile, role: "spelare" });
                  go("idag");
                }}
              >
                Byt till spelarläge
              </button>
            </div>
          </Coach>
        )}
      </main>

      {workout && !isCoach && screen !== "pass" && (
        <button className="livebar" onClick={() => go("pass")}>
          <span className="dot-live" />
          <span className="grow">
            <b>Pass pågår · {workout.label}</b>
            <span className="small muted">{progress!.done} av {progress!.total} set</span>
          </span>
          <span className="go">Fortsätt</span>
        </button>
      )}

      {isCoach ? (
        <nav className="tabs four" aria-label="Huvudmeny">
          <TabBtn label="Laget" d={I.team} on={tab === "laget"} click={() => tabTo("laget")} />
          <TabBtn label="Kalender" d={I.cal} on={tab === "kalender"} click={() => tabTo("kalender")} />
          <TabBtn label="Övningar" d={I.list} on={tab === "bibliotek"} click={() => tabTo("bibliotek")} />
          <TabBtn label="Upplägget" d={I.info} on={tab === "om"} click={() => tabTo("om")} />
        </nav>
      ) : (
        <nav className="tabs" aria-label="Huvudmeny">
          <TabBtn label="Idag" d={I.today} on={tab === "idag"} click={() => tabTo("idag")} />
          <TabBtn label="Kalender" d={I.cal} on={tab === "kalender"} click={() => tabTo("kalender")} />
          <button className="tab center" onClick={() => tabTo("pass")} aria-current={tab === "pass" ? "page" : undefined}>
            <span className="orb">
              {progress ? (
                <Ring value={progress.total ? progress.done / progress.total : 0} />
              ) : (
                <Icon d={I.play} size={24} />
              )}
            </span>
            <span>{workout ? "Passet" : "Träna"}</span>
          </button>
          <TabBtn label="Utveckling" d={I.chart} on={tab === "utveckling"} click={() => tabTo("utveckling")} />
          <TabBtn label="Bibliotek" d={I.book} on={tab === "bibliotek"} click={() => tabTo("bibliotek")} />
        </nav>
      )}

      {sheet && (
        <div className="sheet" onClick={() => setSheet(null)} role="presentation">
          <div className="sheet-body" role="dialog" aria-modal="true" aria-label={sheet.title ?? "Ark"} onClick={(e) => e.stopPropagation()}>
            <span className="handle" aria-hidden />
            <div className="sheet-head">
              {sheet.title ? <h3 style={{ margin: 0 }}>{sheet.title}</h3> : <span />}
              <button className="iconbtn" aria-label="Stäng" onClick={() => setSheet(null)}>
                <Icon d={I.x} />
              </button>
            </div>
            {sheet.body}
          </div>
        </div>
      )}

      {toast && !sheet && (
        <div className={`toast${workout && screen !== "pass" ? " up" : ""}`} role="status" key={toast.id}>
          <span className="grow">{toast.text}</span>
          {toast.undo && (
            <button
              onClick={() => {
                toast.undo!();
                setToast(null);
              }}
            >
              Ångra
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function TabBtn({ label, d, on, click }: { label: string; d: string; on: boolean; click: () => void }) {
  return (
    <button className="tab" onClick={click} aria-current={on ? "page" : undefined}>
      <Icon d={d} />
      <span>{label}</span>
    </button>
  );
}

function Ring({ value }: { value: number }) {
  const r = 20;
  const c = 2 * Math.PI * r;
  return (
    <svg viewBox="0 0 48 48" width="44" height="44" aria-hidden>
      <circle cx="24" cy="24" r={r} fill="none" stroke="rgb(255 255 255/.3)" strokeWidth="4" />
      <circle cx="24" cy="24" r={r} fill="none" stroke="#fff" strokeWidth="4" strokeDasharray={c} strokeDashoffset={c * (1 - value)} strokeLinecap="round" transform="rotate(-90 24 24)" />
      <text x="24" y="28.5" textAnchor="middle" fontSize="13" fontWeight="800" fill="#fff">{Math.round(value * 100)}%</text>
    </svg>
  );
}

// ------------------------------------------------------------------ Idag
function WeekStrip({ week, selected, onPick }: { week: MdDay[]; selected: string; onPick: (d: string) => void }) {
  return (
    <div className="week">
      {week.map((d, i) => (
        <button key={d.date} className="day" aria-current={d.date === selected ? "date" : undefined} aria-label={`${WD[i]} ${Number(d.date.slice(8))}, ${DAY_TYPES[d.type].name}`} onClick={() => onPick(d.date)}>
          <span className="wd">{WD[i]}</span>
          <span className={d.date === TODAY ? "dn today" : "dn"}>{Number(d.date.slice(8))}</span>
          {d.blocked ? <span className="md blocked">✕</span> : <span className={d.overridden ? "ovr" : undefined}><Md day={d} /></span>}
          <span className="bslot">{d.field && showBallGlobal ? <Ball size={12} /> : null}</span>
        </button>
      ))}
    </div>
  );
}

function Home(props: {
  name: string;
  day: MdDay;
  todayDay: MdDay;
  selected: string;
  onSelect: (d: string) => void;
  workout: WorkoutState | null;
  progress: { done: number; total: number } | null;
  items: Prescription[];
  minutes: number;
  cycle: MdDay[];
  showBall: boolean;
  health?: HealthEntry;
  onHealth: () => void;
  rehab: RehabProgram[];
  onRehabToggle: (id: string) => void;
  onRehabOpen: (id: string) => void;
  onRehabManage: () => void;
  injuries: Injury[];
  onInjuries: () => void;
  nextMatch: MatchInput | null;
  fresh: boolean;
  onStart: () => void;
  onCustomize: () => void;
  onContinue: () => void;
  onCalendar: () => void;
  onConcept: () => void;
}) {
  const { day, workout } = props;
  const hour = new Date().getHours();
  const hello = hour < 10 ? "God morgon" : hour < 18 ? "Hej" : "God kväll";
  const isToday = day.date === TODAY;
  const names = props.items.map((p) => getExercise(p.slug)?.name).filter(Boolean) as string[];

  return (
    <>
      <div className="greet">
        <p className="eyebrow">{formatDate(TODAY, { weekday: "long", day: "numeric", month: "long" })}</p>
        <h1>{hello}, {props.name}</h1>
      </div>

      {props.fresh && !props.nextMatch && (
        <button className="glass row tap firstrun" onClick={props.onCalendar}>
          <span className="plus"><Icon d={I.cal} size={18} /></span>
          <span className="grow">
            <b>Lägg in lagets första match</b>
            <span className="small muted">Då räknar appen ut MD-passen. Tills dess får du utvecklingspass.</span>
          </span>
          <Icon d={I.chev} />
        </button>
      )}
      <MatchCycle days={props.cycle} selected={props.selected} onPick={props.onSelect} onCalendar={props.onCalendar} showBall={props.showBall} md={(d) => <Md day={d} />} />

      {workout && props.progress ? (
        <section className="glass hero live">
          <p className="eyebrow" style={{ color: "var(--red)", display: "flex", alignItems: "center", gap: 8 }}>
            <span className="dot-live" /> Pass pågår
          </p>
          <p className="type">{DAY_TYPES[workout.type].name}</p>
          <div className="pbar"><i style={{ width: `${(props.progress.done / Math.max(1, props.progress.total)) * 100}%` }} /></div>
          <p className="small muted" style={{ margin: "6px 0 0" }}>{props.progress.done} av {props.progress.total} set · {workout.items.length} övningar</p>
        </section>
      ) : (
        <section className="glass hero" style={{ ["--accent" as string]: TYPE_COLOR[day.type] }}>
          <div className="hero-top">
            <Md day={day} big />
            <span className="small muted">{isToday ? "Idag" : formatDate(day.date, { weekday: "long", day: "numeric" })}</span>
            {DAY_TYPES[day.type].minutes && <span className="tag" style={{ marginLeft: "auto" }}>{DAY_TYPES[day.type].minutes}</span>}
          </div>
          <p className="type" style={{ color: day.type === "rest" ? "var(--muted)" : TYPE_COLOR[day.type] }}>{DAY_TYPES[day.type].name}</p>
          <p className="muted clamp" style={{ margin: 0 }}>{dayPurpose(day)}</p>
          {day.session && names.length > 0 && (
            <button className="preview" onClick={props.onCustomize}>
              <span className="grow">
                <b>{names.length} övningar · ca {props.minutes} min</b>
                <span className="small muted clamp1">{names.join(" · ")}</span>
              </span>
              <span className="small" style={{ color: "#ff8592", fontWeight: 700 }}>Anpassa</span>
            </button>
          )}
          {!day.session && (
            <button className="more" onClick={props.onConcept}>Varför inget pass?</button>
          )}
        </section>
      )}

      <RehabCard programs={props.rehab} onToggle={props.onRehabToggle} onOpen={props.onRehabOpen} onManage={props.onRehabManage} />
      <HealthCard entry={props.health} onOpen={props.onHealth} />
      <InjuryNudge injuries={props.injuries} onOpen={props.onInjuries} />

      {workout ? (
        <Dock>
          <button className="btn red lg" onClick={props.onContinue}>Fortsätt passet</button>
        </Dock>
      ) : day.session ? (
        <Dock>
          <button className="btn red lg" onClick={props.onStart}>
            <Icon d={I.play} size={18} /> Starta {isToday ? "dagens pass" : "passet"}
          </button>
        </Dock>
      ) : null}
    </>
  );
}

function Customize(props: {
  showBall: boolean;
  ball: boolean;
  onBall: () => void;
  day: MdDay;
  suggestion: ReturnType<typeof suggestSession>;
  items: Prescription[];
  little: boolean | null;
  setLittle: (v: boolean) => void;
  onAddGym: () => void;
  blocks: PreventionKey[];
  setBlocks: (b: PreventionKey[]) => void;
  onActions: (i: number) => void;
  onInfo: (slug: string) => void;
  onReroll: () => void;
  onBack: () => void;
  rerolled: boolean;
  variation: string;
  onConcept: () => void;
  hasWorkout: boolean;
  onStart: () => void;
  onContinue: () => void;
}) {
  const { day, suggestion, items } = props;
  const notes = [...suggestion.notes, ...suggestion.tips.filter((t) => t !== QUALITY_TIP)];
  const [showNotes, setShowNotes] = useState(false);
  return (
    <>
      <div className="hero-top" style={{ marginBottom: 6 }}>
        <Md day={day} big />
        <span className="small muted">{day.date === TODAY ? "Idag" : formatDate(day.date, { weekday: "long", day: "numeric", month: "long" })}</span>
      </div>
      <h1 style={{ color: day.type === "rest" ? "var(--muted)" : TYPE_COLOR[day.type] }}>{DAY_TYPES[day.type].name}</h1>
      <div className="chips" style={{ marginTop: 8 }}>
        {day.opponents.length > 0 && <span className="tag">{day.opponents.join(" · ")}</span>}
        {day.field && <span className="tag">Handbollsträning ({intensityName(day.field)})</span>}
        {day.plannedGym && <span className="tag">Eget gympass</span>}
        {day.overridden && <span className="tag">Egen passtyp</span>}
      </div>
      <p className="muted" style={{ margin: "8px 0 0" }}>{dayPurpose(day)}</p>
      <div style={{ display: "flex", gap: 14, flexWrap: "wrap" }}>
        <button className="more" onClick={props.onConcept}>Varför det här passet?</button>
        {notes.length > 0 && (
          <button className="more" onClick={() => setShowNotes(!showNotes)}>
            {showNotes ? "Dölj tips" : `${notes.length} tips för dagen`}
          </button>
        )}
      </div>
      {showNotes && notes.map((n) => <p key={n} className="notice" style={{ margin: "0 0 8px" }}>{n}</p>)}
      {props.showBall && day.type !== "match" && (
        <label className="toggle balltoggle">
          <Ball size={22} />
          <span className="grow">
            <b>Handbollsträning den här dagen</b>
            <span className="small muted">Frivilligt. Passet anpassas efter träningen.</span>
          </span>
          <input type="checkbox" role="switch" checked={props.ball} onChange={props.onBall} />
        </label>
      )}
      {props.little !== null && (
        <button className="chip" style={{ marginTop: 8 }} aria-pressed={props.little} onClick={() => props.setLittle(!props.little)}>
          {props.little ? "✓ " : ""}Jag spelade lite eller inte alls igår
        </button>
      )}

      {day.type === "rest" && (
        <Empty
          icon={I.plus}
          title="Inget gympass den här dagen"
          text="Vill du ändå träna kan du lägga in ett eget pass. Veckan räknas om."
          action={<button className="btn red" onClick={props.onAddGym}>+ Gympass den här dagen</button>}
        />
      )}

      {items.length > 0 && (
        <>
          <div className="sechead">
            <h3 style={{ margin: 0 }}>{day.type === "match" ? "Uppvärmning" : day.type === "recovery" ? "Om du vill" : "Övningar"}</h3>
            <span className="small muted">ca {suggestion.minutes} min</span>
          </div>
          <div className="list">
            {items.map((p, i) => {
              const e = getExercise(p.slug)!;
              return (
                <div key={i} className="glass row">
                  <span className="num">{i + 1}</span>
                  <button className="grow plain" onClick={() => props.onInfo(p.slug)}>
                    <b>{e.name}</b>
                    <span className="small muted">
                      {describePrescription(p, e.perSide)}
                      {p.superset ? ` · superset ${p.superset}` : ""}
                    </span>
                    {p.source !== "bas" && (
                      <span className={p.source === "fokus" ? "tag focus" : "tag block"} style={{ display: "inline-block", marginTop: 4 }}>
                        {p.source === "fokus" ? "Fokus" : PREVENTION_BLOCKS.find((b) => b.key === p.source)?.name}
                      </span>
                    )}
                  </button>
                  <button className="iconbtn" aria-label={`Ändra ${e.name}`} onClick={() => props.onActions(i)}>
                    <Icon d={I.dots} />
                  </button>
                </div>
              );
            })}
          </div>
          {day.session && (
            <div className="reroll">
              <button className="btn glass sm" onClick={props.onReroll}><Icon d={I.dice} size={16} /> Slumpa nytt pass</button>
              {props.rerolled ? (
                <button className="more" style={{ padding: 0 }} onClick={props.onBack}>Tillbaka till veckans pass</button>
              ) : (
                <span className="small faint">Variation: {props.variation.toLowerCase()}</span>
              )}
            </div>
          )}
        </>
      )}

      {day.session && (
        <>
          <div className="sechead">
            <h3 style={{ margin: 0 }}>Lägg till skadeförebyggande</h3>
            <span className="opt">frivilligt</span>
          </div>
          <div className="chips">
            {PREVENTION_BLOCKS.map((b) => {
              const on = props.blocks.includes(b.key);
              return (
                <button key={b.key} className="chip" aria-pressed={on} onClick={() => props.setBlocks(on ? props.blocks.filter((x) => x !== b.key) : [...props.blocks, b.key])}>
                  {on ? "✓ " : "+ "}
                  {b.name}
                </button>
              );
            })}
          </div>
          <Dock>
            {props.hasWorkout ? (
              <button className="btn red lg" onClick={props.onContinue}>Fortsätt passet som pågår</button>
            ) : (
              <button className="btn red lg" onClick={props.onStart}>
                <Icon d={I.play} size={18} /> Starta passet
              </button>
            )}
          </Dock>
        </>
      )}
    </>
  );
}

// ------------------------------------------------------------------ Kalender
const MONTHS = ["Januari", "Februari", "Mars", "April", "Maj", "Juni", "Juli", "Augusti", "September", "Oktober", "November", "December"];
const ym = (d: string) => d.slice(0, 7);
function monthGrid(month: string): string[] {
  // Måndag före den första till söndag efter den sista, hela veckor.
  const first = `${month}-01`;
  const [y, m] = month.split("-").map(Number);
  const last = `${month}-${String(new Date(Date.UTC(y, m, 0)).getUTCDate()).padStart(2, "0")}`;
  const out: string[] = [];
  for (let d = weekStartISO(first); d <= addDays(weekStartISO(last), 6); d = addDays(d, 1)) out.push(d);
  return out;
}
function shiftMonth(month: string, n: number) {
  const [y, m] = month.split("-").map(Number);
  const t = (y * 12 + (m - 1) + n);
  return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, "0")}`;
}
/** Det man ser på en dag i kalendern, i ord. */
function dayLine(d: MdDay): string {
  const parts: string[] = [];
  if (d.opponents.length) parts.push(d.opponents.join(" · "));
  if (d.blocked) parts.push("Kan inte träna");
  if (d.field && showBallGlobal) parts.push(`Handbollsträning, ${intensityName(d.field)}`);
  if (d.plannedGym) parts.push("Eget gympass");
  if (d.overridden) parts.push("Egen passtyp");
  return parts.join(" · ");
}

type CalView = "vecka" | "manad" | "ar";

function Calendar(props: { days: MdDay[]; fresh: boolean; onPick: (d: string) => void; adjustments: number; onReset: () => void; onAdd: () => void }) {
  const [view, setView] = useState<CalView>("vecka");
  const [week, setWeek] = useState(MON);
  const [month, setMonth] = useState(ym(TODAY));
  const [year, setYear] = useState(Number(TODAY.slice(0, 4)));
  const byDate = useMemo(() => new Map(props.days.map((d) => [d.date, d])), [props.days]);
  const get = (d: string) => byDate.get(d);
  const minYear = Number(CAL_FROM.slice(0, 4));
  const maxYear = Number(CAL_TO.slice(0, 4));

  let title = "";
  let canPrev = true;
  let canNext = true;
  let isNow = true;
  let move = (_n: number) => {};
  let toNow = () => {};
  if (view === "vecka") {
    const end = addDays(week, 6);
    title = `Vecka ${isoWeekNumber(week)} · ${Number(week.slice(8))}${week.slice(5, 7) !== end.slice(5, 7) ? ` ${formatDate(week, { month: "short" }).replace(".", "")}` : ""}–${formatDate(end, { day: "numeric", month: "short" }).replace(".", "")}`;
    canPrev = addDays(week, -1) >= CAL_FROM;
    canNext = addDays(week, 7) <= CAL_TO;
    isNow = week === MON;
    move = (n) => setWeek(addDays(week, 7 * n));
    toNow = () => setWeek(MON);
  } else if (view === "manad") {
    const [y, m] = month.split("-").map(Number);
    title = `${MONTHS[m - 1]} ${y}`;
    canPrev = shiftMonth(month, -1) >= ym(CAL_FROM);
    canNext = shiftMonth(month, 1) <= ym(CAL_TO);
    isNow = month === ym(TODAY);
    move = (n) => setMonth(shiftMonth(month, n));
    toNow = () => setMonth(ym(TODAY));
  } else {
    title = String(year);
    canPrev = year > minYear;
    canNext = year < maxYear;
    isNow = year === Number(TODAY.slice(0, 4));
    move = (n) => setYear(year + n);
    toNow = () => setYear(Number(TODAY.slice(0, 4)));
  }

  return (
    <>
      <div className="seg" role="tablist" aria-label="Visa kalendern som" style={{ marginBottom: 12 }}>
        {(
          [
            ["vecka", "Vecka"],
            ["manad", "Månad"],
            ["ar", "År"],
          ] as const
        ).map(([k, l]) => (
          <button key={k} role="tab" aria-selected={view === k} aria-pressed={view === k} onClick={() => setView(k)}>
            {l}
          </button>
        ))}
      </div>

      <div className="calnav">
        <button className="iconbtn" aria-label="Föregående" disabled={!canPrev} onClick={() => move(-1)}>
          <Icon d={I.back} />
        </button>
        <b>{title}</b>
        {!isNow && (
          <button className="btn glass sm" onClick={toNow}>
            Idag
          </button>
        )}
        <button className="iconbtn" aria-label="Nästa" disabled={!canNext} onClick={() => move(1)}>
          <Icon d={I.chev} />
        </button>
      </div>

      {props.fresh && (
        <Empty icon={I.cal} title="Inga matcher än" text="Lägg in lagets matcher så räknar appen ut när du ska köra styrka, power, explosivt och toppning." action={<button className="btn red" onClick={props.onAdd}>+ Lägg in match</button>} />
      )}

      {props.adjustments > 0 && (
        <div className="glass row" style={{ marginBottom: 10 }}>
          <span className="grow">
            <b>{props.adjustments === 1 ? "1 egen ändring" : `${props.adjustments} egna ändringar`}</b>
            <span className="small muted">✕ = kan inte träna · ring = egen passtyp</span>
          </span>
          <button className="btn glass sm" onClick={props.onReset}>Återställ</button>
        </div>
      )}

      {view === "vecka" && (
        <div className="agenda">
          {Array.from({ length: 7 }, (_, i) => addDays(week, i)).map((date, i) => {
            const d = get(date);
            if (!d) return null;
            const line = dayLine(d);
            const isToday = date === TODAY;
            return (
              <button key={date} className={`aday glass${isToday ? " now" : ""}${d.type === "match" ? " match" : ""}`} onClick={() => props.onPick(date)}>
                <span className="adate">
                  <span>{WD[i]}</span>
                  <b>{Number(date.slice(8))}</b>
                </span>
                <span className="grow">
                  <span className="atype">
                    {d.blocked ? <span className="md blocked">✕</span> : <span className={d.overridden ? "ovr" : undefined}><Md day={d} /></span>}
                    <b style={{ color: d.type === "rest" ? "var(--faint)" : undefined }}>{d.blocked ? "Ingen träning" : d.type === "rest" ? "Inget gympass" : DAY_TYPES[d.type].name}</b>
                    {DAY_TYPES[d.type].minutes && !d.blocked && <span className="small faint">{DAY_TYPES[d.type].minutes}</span>}
                    {d.field && showBallGlobal && <span style={{ marginLeft: "auto" }}><Ball size={16} /></span>}
                  </span>
                  {line && <span className="small muted clamp1">{line}</span>}
                </span>
                <Icon d={I.chev} size={18} />
              </button>
            );
          })}
        </div>
      )}

      {view === "manad" && (
        <>
          <section className="glass month">
            {WD.map((w) => (
              <span key={w} className="mwd">{w.slice(0, 1)}</span>
            ))}
            {monthGrid(month).map((date) => {
              const d = get(date);
              const out = ym(date) !== month;
              return (
                <button
                  key={date}
                  className={`mday${out ? " out" : ""}${date === TODAY ? " now" : ""}`}
                  disabled={!d}
                  aria-label={d ? `${formatDate(date, { weekday: "long", day: "numeric", month: "long" })}: ${d.blocked ? "kan inte träna" : DAY_TYPES[d.type].name}${dayLine(d) ? ", " + dayLine(d) : ""}` : undefined}
                  onClick={() => props.onPick(date)}
                >
                  <span className="mnum">{Number(date.slice(8))}</span>
                  {d && (d.blocked ? <span className="mtag blocked">✕</span> : d.type !== "rest" && <span className={`mtag${d.overridden ? " ovr" : ""}`} style={{ ["--c" as string]: TYPE_COLOR[d.type] }}>{d.label}</span>)}
                  {d?.field && showBallGlobal && <span className="mball"><Ball size={11} /></span>}
                </button>
              );
            })}
          </section>
          <MonthSummary days={props.days.filter((d) => ym(d.date) === month)} onPick={props.onPick} />
        </>
      )}

      {view === "ar" && (
        <div className="year">
          {MONTHS.map((name, mi) => {
            const mo = `${year}-${String(mi + 1).padStart(2, "0")}`;
            const days = props.days.filter((d) => ym(d.date) === mo);
            const nMatch = days.filter((d) => d.type === "match").length;
            const nPass = days.filter((d) => d.session).length;
            return (
              <button
                key={mo}
                className={`ymonth glass${mo === ym(TODAY) ? " now" : ""}`}
                onClick={() => {
                  setMonth(mo);
                  setView("manad");
                }}
              >
                <span className="yname">{name.slice(0, 3)}</span>
                <span className="ygrid">
                  {monthGrid(mo).map((date) => {
                    const d = ym(date) === mo ? get(date) : undefined;
                    return <i key={date} className={!d ? "e" : date === TODAY ? "t" : undefined} style={d && d.type !== "rest" ? { background: TYPE_COLOR[d.type] } : undefined} />;
                  })}
                </span>
                <span className="small faint">{nMatch ? `${nMatch} matcher, ${nPass} pass` : nPass ? `${nPass} pass` : "Uppehåll"}</span>
              </button>
            );
          })}
        </div>
      )}

      <div className="legend">
        {(
          [
            ["match", "Match"],
            ["heavy", "Styrka"],
            ["power", "Power"],
            ["explosive", "Explosivt"],
            ["priming", "Toppning"],
            ["recovery", "Vila"],
          ] as [DayType, string][]
        ).map(([t, l]) => (
          <span key={t}>
            <i style={{ background: TYPE_COLOR[t] }} />
            {l}
          </span>
        ))}
        {view !== "ar" && showBallGlobal && (
          <span>
            <Ball size={12} />
            Handbollsträning
          </span>
        )}
      </div>
      <p className="small faint" style={{ textAlign: "center", margin: "6px 0 0" }}>
        {view === "ar" ? "Tryck på en månad för att se den." : "Tryck på en dag för att ändra den. Passen runt omkring räknas om."}
      </p>
      <Dock>
        <button className="btn red lg" onClick={props.onAdd}>
          <Icon d={I.plus} size={18} /> Lägg till match eller träning
        </button>
      </Dock>
    </>
  );
}

function MonthSummary({ days, onPick }: { days: MdDay[]; onPick: (d: string) => void }) {
  const matches = days.filter((d) => d.type === "match");
  const pass = days.filter((d) => d.session).length;
  return (
    <>
      <div className="kpis" style={{ margin: "12px 0" }}>
        <div className="glass"><b>{matches.length}</b><span>matcher</span></div>
        <div className="glass"><b>{pass}</b><span>gympass</span></div>
        <div className="glass"><b>{days.filter((d) => d.field).length}</b><span>handbollsträningar</span></div>
      </div>
      {matches.length > 0 && (
        <div className="list">
          {matches.map((d) => (
            <button key={d.date} className="glass row tap" onClick={() => onPick(d.date)}>
              <span className="md" style={{ ["--c" as string]: TYPE_COLOR.match }}>MD</span>
              <span className="grow">
                <b>{d.opponents.join(" · ") || "Match"}</b>
                <span className="small muted">{formatDate(d.date, { weekday: "long", day: "numeric", month: "long" })}</span>
              </span>
              <Icon d={I.chev} size={18} />
            </button>
          ))}
        </div>
      )}
    </>
  );
}

function AddForm({ onMatch, onField }: { onMatch: (m: MatchInput) => void; onField: (f: FieldInput) => void }) {
  const [form, setForm] = useState<"match" | "field" | "gym">("match");
  const [date, setDate] = useState(addDays(TODAY, 3));
  const [opp, setOpp] = useState("");
  const [intensity, setIntensity] = useState<FieldInput["intensity"]>("normal");
  const [err, setErr] = useState(false);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (form === "match") {
          if (!opp.trim()) return setErr(true);
          onMatch({ date, opponent: opp.trim() });
        } else onField(form === "gym" ? { date, kind: "gym" } : { date, intensity, kind: "team" });
      }}
    >
      <div className="seg" style={{ marginBottom: 14 }}>
        {(
          [
            ["match", "Match"],
            ["field", "Handboll"],
            ["gym", "Gympass"],
          ] as const
        ).map(([k, l]) => (
          <button type="button" key={k} aria-pressed={form === k} onClick={() => setForm(k)}>
            {l}
          </button>
        ))}
      </div>
      <div className="field">
        <label htmlFor="d">Datum</label>
        <input id="d" className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
      </div>
      {form === "match" && (
        <div className="field">
          <label htmlFor="o">Motstånd</label>
          <input id="o" className="input" placeholder="Vilket lag möter ni?" value={opp} aria-invalid={err} onChange={(e) => { setOpp(e.target.value); setErr(false); }} />
          {err && <span className="small warn">Skriv vilket lag ni möter.</span>}
        </div>
      )}
      {form === "field" && (
        <div className="field">
          <label>Hur tuff?</label>
          <div className="seg">
            {(["light", "normal", "hard"] as const).map((k) => (
              <button type="button" key={k} aria-pressed={intensity === k} onClick={() => setIntensity(k)}>
                {k === "light" ? "Lätt" : k === "normal" ? "Normal" : "Tuff"}
              </button>
            ))}
          </div>
        </div>
      )}
      <button className="btn red lg" type="submit" style={{ marginTop: 4 }}>
        Spara
      </button>
    </form>
  );
}

// ------------------------------------------------------------------ Passet: en övning i taget
function restFor(type: DayType) {
  return type === "heavy" || type === "compensation" ? 120 : type === "power" ? 90 : 60;
}

function Workout(props: {
  workout: WorkoutState | null;
  online: boolean;
  queue: number;
  onSet: (i: number, j: number, s: LoggedSet) => void;
  onInfo: (slug: string) => void;
  progression: "auto" | "ask" | "off";
  onApply: (i: number, hint: ProgressionHint) => void;
  onFinish: () => void;
  onToday: () => void;
  onStartSheet: () => void;
  startedAt: number;
}) {
  const wo = props.workout;
  const [handled, setHandled] = useState<number[]>([]);
  const firstOpen = wo ? Math.max(0, wo.sets.findIndex((row) => row.some((x) => !x.done))) : 0;
  const [idx, setIdx] = useState(firstOpen);
  const [restUntil, setRestUntil] = useState<number | null>(null);
  const [now, setNow] = useState(Date.now());
  const [overview, setOverview] = useState(false);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    if (restUntil && now >= restUntil) {
      setRestUntil(null);
      navigator.vibrate?.(200);
    }
  }, [now, restUntil]);

  if (!wo) {
    return (
      <Empty
        icon={I.play}
        title="Inget pass pågår"
        text="Starta dagens pass, ett sparat pass eller slumpa ett nytt."
        action={<button className="btn red" onClick={props.onStartSheet}>Välj pass</button>}
      />
    );
  }
  const total = wo.sets.flat().length;
  const ticked = wo.sets.flat().filter((s) => s.done).length;
  const strength = ["heavy", "compensation", "extra"].includes(wo.type);
  const hints = wo.items.map((p) => (props.progression === "off" || !strength ? null : progressionHint(lastSets(p), p, getExercise(p.slug)!)));
  const handle = (i: number, apply: boolean) => {
    if (apply) props.onApply(i, hints[i]!);
    setHandled([...handled, i]);
  };
  const i = Math.min(idx, wo.items.length - 1);
  const p = wo.items[i];
  const e = getExercise(p.slug)!;
  const rowDone = wo.sets[i].every((x) => x.done);
  const last = i === wo.items.length - 1;
  const left = restUntil ? Math.max(0, Math.ceil((restUntil - now) / 1000)) : 0;
  const mins = Math.max(0, Math.round((now - props.startedAt) / 60000));
  const showHint = hints[i] && !handled.includes(i) && props.progression !== "off";
  const prev = lastSets(p);

  return (
    <>
      <div className="wo-head">
        <span className="md" style={{ ["--c" as string]: TYPE_COLOR[wo.type] }}>{wo.label || "–"}</span>
        <b>{DAY_TYPES[wo.type].name}</b>
        <span className="small muted" style={{ marginLeft: "auto" }}>{mins} min</span>
        {props.online ? <span className="pill ok">✓ Sparat</span> : <span className="pill warn">{props.queue} i kö</span>}
      </div>
      <div className="steps" role="tablist" aria-label="Övningar i passet">
        {wo.items.map((x, k) => {
          const complete = wo.sets[k].every((s) => s.done);
          const some = wo.sets[k].some((s) => s.done);
          return (
            <button
              key={k}
              role="tab"
              aria-selected={k === i}
              aria-label={`Övning ${k + 1}: ${getExercise(x.slug)?.name}`}
              className={complete ? "step done" : some ? "step some" : "step"}
              onClick={() => setIdx(k)}
            >
              {complete ? "✓" : k + 1}
            </button>
          );
        })}
        <button className="step list" aria-label="Visa alla övningar" aria-pressed={overview} onClick={() => setOverview(!overview)}>
          <Icon d={I.list} size={16} />
        </button>
      </div>
      <div className="pbar thin"><i style={{ width: `${(ticked / Math.max(1, total)) * 100}%` }} /></div>

      {overview ? (
        <div className="list" style={{ marginTop: 14 }}>
          {wo.items.map((x, k) => {
            const ex = getExercise(x.slug)!;
            const d = wo.sets[k].filter((s) => s.done).length;
            return (
              <button key={k} className="glass row tap" onClick={() => { setIdx(k); setOverview(false); }}>
                <span className={d === wo.sets[k].length ? "num done" : k === i ? "num now" : "num"}>{d === wo.sets[k].length ? "✓" : k + 1}</span>
                <span className="grow"><b>{ex.name}</b><span className="small muted">{describePrescription(x, ex.perSide)}</span></span>
                <span className="small muted">{d}/{wo.sets[k].length}</span>
              </button>
            );
          })}
        </div>
      ) : (
        <section className="glass card focus-card">
          <p className="eyebrow">Övning {i + 1} av {wo.items.length}</p>
          <button className="plain" style={{ width: "100%" }} onClick={() => props.onInfo(p.slug)}>
            <span className="exname">{e.name} <span className="info-i" aria-hidden>i</span></span>
            <span className="muted">{describePrescription(p, e.perSide)}</span>
          </button>
          {prev.length > 0 && e.loadable && prev[0].weight && (
            <p className="small faint" style={{ margin: "6px 0 0" }}>Förra gången: {String(prev[0].weight).replace(".", ",")} kg × {prev[0].reps}</p>
          )}
          {showHint && (
            <div className="hint">
              <span className="grow">{props.progression === "ask" ? "Dags att utmana dig lite? " : "↑ "}{hints[i]!.text}</span>
              <button className="btn sm red" onClick={() => handle(i, true)}>{props.progression === "ask" ? "Ja" : hints[i]!.kind === "weight" ? "Använd" : "Lägg till"}</button>
              {props.progression === "ask" && <button className="btn sm glass" onClick={() => handle(i, false)}>Inte nu</button>}
            </div>
          )}
          <div className="labels">
            <span>Set</span>
            <span>{e.loadable ? "Kg" : "—"}</span>
            <span>{e.unit === "reps" ? "Reps" : e.unit === "sek" ? "Sek" : "Min"}</span>
            <span>Klart</span>
          </div>
          {wo.sets[i].map((s, j) => (
            <div key={j}>
              <div className={s.done ? "set isdone" : "set"}>
                <span className="n">{j + 1}</span>
                <input inputMode="decimal" aria-label={`Vikt set ${j + 1}`} placeholder={e.loadable ? (prev[0]?.weight ? String(prev[0].weight) : "kg") : "–"} disabled={!e.loadable} value={s.kg} onChange={(ev) => props.onSet(i, j, { ...s, kg: ev.target.value })} />
                <input inputMode="numeric" aria-label={`Reps set ${j + 1}`} placeholder={p.reps.replace(/ (s|min)$/, "")} value={s.reps} onChange={(ev) => props.onSet(i, j, { ...s, reps: ev.target.value })} />
                <button
                  className="check"
                  aria-pressed={s.done}
                  aria-label={`Set ${j + 1} klart`}
                  onClick={() => {
                    const nowDone = !s.done;
                    props.onSet(i, j, {
                      ...s,
                      done: nowDone,
                      reps: s.reps || p.reps.split(/[–\s]/)[0],
                      kg: s.kg || (e.loadable && prev[0]?.weight ? String(prev[0].weight).replace(".", ",") : s.kg),
                    });
                    if (nowDone) {
                      navigator.vibrate?.(15);
                      const lastSetOfAll = wo.sets.flat().filter((x) => !x.done).length === 1;
                      if (!lastSetOfAll) setRestUntil(Date.now() + restFor(wo.type) * 1000);
                    }
                  }}
                >
                  ✓
                </button>
              </div>
              {s.done && p.rir !== null && (
                <div className="rir">
                  <span className="small faint">Reps kvar</span>
                  {[0, 1, 2, 3, 4].map((n) => (
                    <button key={n} aria-pressed={s.rir === n} onClick={() => props.onSet(i, j, { ...s, rir: n })}>
                      {n === 4 ? "4+" : n}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}
          <p className="small faint" style={{ margin: "12px 0 0" }}>{QUALITY_TIP}</p>
        </section>
      )}

      <Dock>
        {restUntil ? (
          <div className="rest">
            <span className="grow">
              <span className="eyebrow">Vila</span>
              <b className="clock">{Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}</b>
            </span>
            <button className="btn glass sm" onClick={() => setRestUntil((r) => (r ? r + 30000 : r))}>+30 s</button>
            <button className="btn red sm" onClick={() => setRestUntil(null)}>Klar</button>
          </div>
        ) : (
          <div className="duo">
            <button className="btn glass lg" disabled={i === 0} onClick={() => setIdx(i - 1)} aria-label="Föregående övning">
              <Icon d={I.back} size={18} />
            </button>
            {last && (rowDone || ticked === total) ? (
              <button className="btn red lg" onClick={props.onFinish}>Avsluta passet</button>
            ) : last ? (
              <button className="btn glass lg" onClick={props.onFinish}>Avsluta passet</button>
            ) : (
              <button className={rowDone ? "btn red lg" : "btn glass lg"} onClick={() => setIdx(i + 1)}>
                Nästa: {getExercise(wo.items[i + 1].slug)?.name}
              </button>
            )}
          </div>
        )}
      </Dock>
    </>
  );
}

function Done({ s, week, onProgress, onHome }: { s: Summary; week: number; onProgress: () => void; onHome: () => void }) {
  return (
    <div className="done">
      <div className="burst" aria-hidden>
        <span className="md" style={{ ["--c" as string]: TYPE_COLOR[s.type], height: 44, minWidth: 92, fontSize: 26, borderRadius: 14 }}>{s.label || "–"}</span>
      </div>
      <h1>Bra jobbat!</h1>
      <p className="muted" style={{ marginTop: 4 }}>{DAY_TYPES[s.type].name} klart. Det är sparat i din historik.</p>
      <div className="kpis">
        <div className="glass"><b>{s.sets}</b><span>set</span></div>
        <div className="glass"><b>{s.minutes}</b><span>min</span></div>
        <div className="glass"><b>{s.volume > 0 ? s.volume.toLocaleString("sv-SE") : s.exercises}</b><span>{s.volume > 0 ? "kg totalt" : "övningar"}</span></div>
      </div>
      <p className="small muted">{s.sets < s.total ? `${s.total - s.sets} set hoppades över – helt okej. Kvalitet före mängd.` : "Alla set klara."} {week} pass den här veckan.</p>
      <Dock>
        <div className="duo wide">
          <button className="btn glass lg" onClick={onHome}>Klar</button>
          <button className="btn red lg" onClick={onProgress}>Se utvecklingen</button>
        </div>
      </Dock>
    </div>
  );
}

function lastSets(p: Prescription): { weight: number | null; reps: number | null; rir: number | null }[] {
  const e = getExercise(p.slug);
  if (!e || e.unit !== "reps") return [];
  let h = 0;
  for (const c of p.slug) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const top = Math.max(...(p.reps.match(/\d+/g)?.map(Number) ?? [8]));
  const easy = h % 3 !== 0;
  const base: Partial<Record<string, number>> = { knaboj: 60, hoft: 70, enben: 16, press: 30, drag: 40, komplex: 24, snabblyft: 40 };
  const weight = e.loadable ? (base[e.pattern] ?? 12) : null;
  return Array.from({ length: p.sets }, () => ({ weight, reps: easy ? top : Math.max(1, top - 2), rir: easy ? 3 : 1 }));
}

// ------------------------------------------------------------------ Utveckling
type DoneEntry = { date: string; label: string; type: DayType };
function weekStats(sessions: DoneEntry[]) {
  const thisWeek = sessions.filter((s) => s.date >= MON).length;
  const weeksBack = (n: number) => sessions.filter((s) => s.date >= addDays(MON, -7 * n) && s.date < addDays(MON, -7 * (n - 1))).length;
  let streak = thisWeek > 0 ? 1 : 0;
  for (let n = 1; n < 60 && weeksBack(n) > 0; n++) streak++;
  return { thisWeek, streak, total: sessions.length };
}
const LIFTS: { key: string; name: string; unit: string; start: number; end: number; step: number; note: string }[] = [
  { key: "knaboj", name: "Knäböj", unit: "kg", start: 40, end: 65, step: 2.5, note: "Bästa set, 5 reps med 2 kvar" },
  { key: "mark", name: "Marklyft", unit: "kg", start: 55, end: 85, step: 2.5, note: "Bästa set, 5 reps med 2 kvar" },
  { key: "press", name: "Hantelpress", unit: "kg", start: 12, end: 20, step: 1, note: "Per hand, 8 reps" },
  { key: "hopp", name: "Hopp upp på låda", unit: "cm", start: 55, end: 72, step: 1, note: "Högsta låda med bra landning" },
];
const hash01 = (s: string) => {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  return (h % 1000) / 1000;
};
/** 52 veckors exempelkurva som går uppåt med små dippar. */
function liftSeries(l: (typeof LIFTS)[number]): number[] {
  return Array.from({ length: 52 }, (_, i) => {
    const t = i / 51;
    const raw = l.start + (l.end - l.start) * Math.pow(t, 0.9) - (i < 51 && hash01(l.key + i) < 0.18 ? l.step : 0);
    return Math.max(l.start, Math.round(raw / l.step) * l.step);
  });
}

function LiftChart({ values, unit, weeks }: { values: number[]; unit: string; weeks: number }) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 320;
  const H = 170;
  const lo = Math.floor(Math.min(...values) * 0.95);
  const hi = Math.ceil(Math.max(...values) * 1.03);
  const x = (i: number) => 8 + (i * (W - 16)) / Math.max(1, values.length - 1);
  const y = (v: number) => H - 22 - ((v - lo) / Math.max(1, hi - lo)) * (H - 40);
  const line = values.map((v, i) => `${x(i)},${y(v)}`).join(" ");
  const sel = hover ?? values.length - 1;
  const ticks = [lo, Math.round((lo + hi) / 2), hi];
  const fmt = (v: number) => String(v).replace(".", ",");
  return (
    <div className="chart">
      <div className="chartval">
        <b>{fmt(values[sel])} {unit}</b>
        <span className="small muted">{sel === values.length - 1 ? "Senaste" : `För ${values.length - 1 - sel} v sedan`}</span>
      </div>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={`Kurva över ${weeks} veckor, från ${fmt(values[0])} till ${fmt(values.at(-1)!)} ${unit}`}
        onPointerMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          const i = Math.round((((e.clientX - r.left) / r.width) * W - 8) / ((W - 16) / Math.max(1, values.length - 1)));
          setHover(Math.max(0, Math.min(values.length - 1, i)));
        }}
        onPointerLeave={() => setHover(null)}
      >
        <defs>
          <linearGradient id="fillg" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="#ff3346" stopOpacity=".35" />
            <stop offset="1" stopColor="#ff3346" stopOpacity="0" />
          </linearGradient>
        </defs>
        {ticks.map((t) => (
          <g key={t}>
            <line x1="0" x2={W} y1={y(t)} y2={y(t)} stroke="rgb(255 255 255/.08)" />
            <text x={W - 2} y={y(t) - 4} textAnchor="end" fontSize="10" fill="rgb(255 255 255/.45)">{t}</text>
          </g>
        ))}
        <polygon points={`${x(0)},${H - 22} ${line} ${x(values.length - 1)},${H - 22}`} fill="url(#fillg)" />
        <polyline points={line} fill="none" stroke="#ff3346" strokeWidth="2.5" strokeLinejoin="round" />
        <line x1={x(sel)} x2={x(sel)} y1="8" y2={H - 22} stroke="rgb(255 255 255/.25)" strokeDasharray="3 3" />
        <circle cx={x(sel)} cy={y(values[sel])} r="5" fill="#fff" stroke="#ff3346" strokeWidth="3" />
        <text x="8" y={H - 6} fontSize="10" fill="rgb(255 255 255/.45)">{weeks === 52 ? "För ett år sedan" : `${weeks} v sedan`}</text>
        <text x={W - 8} y={H - 6} textAnchor="end" fontSize="10" fill="rgb(255 255 255/.45)">Nu</text>
      </svg>
    </div>
  );
}

function Progress(props: { health: HealthLog; sessions: DoneEntry[]; heat: (MdDay & { done: boolean })[]; goal: number; fresh: boolean; onStart: () => void; onGoal: () => void }) {
  const [lift, setLift] = useState(LIFTS[0].key);
  const [period, setPeriod] = useState<8 | 26 | 52>(8);
  const { sessions, fresh } = props;
  if (fresh && sessions.length === 0) {
    return (
      <Empty
        icon={I.chart}
        title="Din utveckling börjar här"
        text="Efter ditt första pass ser du veckomålet, kurvor för styrka, dina rekord och vilka MD-pass du kör."
        action={<button className="btn red" onClick={props.onStart}>Till dagens pass</button>}
      />
    );
  }
  const { thisWeek, streak } = weekStats(sessions);
  const pct = Math.min(1, thisWeek / Math.max(1, props.goal));
  const l = LIFTS.find((x) => x.key === lift)!;
  const series = liftSeries(l).slice(-period);
  const gain = series.at(-1)! - series[0];
  const perMd: Record<string, number> = {};
  for (const s of sessions) if (s.label) perMd[s.label] = (perMd[s.label] ?? 0) + 1;
  const mdRows = Object.entries(perMd).sort((a, b) => mdSortKey(a[0]) - mdSortKey(b[0]));
  const maxMd = Math.max(1, ...mdRows.map((r) => r[1]));
  const recent = [...sessions].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);
  const heatWeeks = Array.from({ length: props.heat.length / 7 }, (_, w) => props.heat.slice(w * 7, w * 7 + 7));
  const r = 30;
  const c = 2 * Math.PI * r;

  return (
    <>
      <section className="glass goal">
        <svg viewBox="0 0 76 76" width="84" height="84" aria-hidden>
          <circle cx="38" cy="38" r={r} fill="none" stroke="rgb(255 255 255/.1)" strokeWidth="8" />
          <circle cx="38" cy="38" r={r} fill="none" stroke={pct >= 1 ? "#9ff0c4" : "#ff3346"} strokeWidth="8" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - pct)} transform="rotate(-90 38 38)" />
          <text x="38" y="44" textAnchor="middle" fontSize="18" fontWeight="800" fill="#fff">{thisWeek}/{props.goal}</text>
        </svg>
        <div className="grow">
          <span className="eyebrow">Veckans mål</span>
          <b className="goalt">{pct >= 1 ? "Målet nått!" : `${props.goal - thisWeek} pass kvar`}</b>
          <span className="small muted">{streak > 1 ? `${streak} veckor i rad med träning` : "Kör ett pass i veckan för att starta en svit"}</span>
          <button className="more" style={{ padding: "4px 0 0" }} onClick={props.onGoal}>Ändra mål</button>
        </div>
      </section>

      <div className="kpis">
        <div className="glass"><b>{sessions.length}</b><span>pass totalt</span></div>
        <div className="glass"><b>{streak}</b><span>veckor i rad</span></div>
        <div className="glass"><b className="up">{fresh ? "–" : `+${String(liftSeries(LIFTS[0]).at(-1)! - liftSeries(LIFTS[0])[0]).replace(".", ",")}`}</b><span>kg knäböj, 1 år</span></div>
      </div>

      <div className="sechead"><h3 style={{ margin: 0 }}>Styrka och hopp</h3></div>
      {fresh ? (
        <Empty icon={I.chart} title="Ingen kurva än" text="Logga vikt i ett styrkepass så ritas kurvan här." />
      ) : (
        <section className="glass card">
          <div className="chips scroll" style={{ margin: "0 -16px 12px", padding: "0 16px" }}>
            {LIFTS.map((x) => (
              <button key={x.key} className="chip" aria-pressed={lift === x.key} onClick={() => setLift(x.key)}>{x.name}</button>
            ))}
          </div>
          <LiftChart values={series} unit={l.unit} weeks={period} />
          <div className="chartfoot">
            <span className="small" style={{ color: gain > 0 ? "#9ff0c4" : "var(--muted)", fontWeight: 700 }}>
              {gain > 0 ? "+" : ""}{String(gain).replace(".", ",")} {l.unit} på {period === 52 ? "ett år" : `${period} veckor`}
            </span>
            <div className="seg mini">
              {([8, 26, 52] as const).map((p) => (
                <button key={p} aria-pressed={period === p} onClick={() => setPeriod(p)}>{p === 8 ? "8 v" : p === 26 ? "6 mån" : "1 år"}</button>
              ))}
            </div>
          </div>
          <p className="small faint" style={{ margin: "8px 0 0" }}>{l.note}. Dra fingret över kurvan för att se varje vecka.</p>
        </section>
      )}

      {!fresh && (
        <>
          <div className="sechead"><h3 style={{ margin: 0 }}>Personliga rekord</h3></div>
          <div className="prs">
            {LIFTS.map((x) => {
              const s = liftSeries(x);
              const best = Math.max(...s);
              const isNew = s.at(-1) === best && s.at(-2)! < best;
              return (
                <div key={x.key} className="glass pr">
                  <span className="small muted">{x.name}</span>
                  <b>{String(best).replace(".", ",")} <small>{x.unit}</small></b>
                  {isNew ? <span className="tag focus">Nytt rekord</span> : <span className="small faint">{s.length - 1 - s.lastIndexOf(best)} v sedan</span>}
                </div>
              );
            })}
          </div>
        </>
      )}

      <div className="sechead">
        <h3 style={{ margin: 0 }}>Hälsokollen</h3>
        <span className="small muted">14 dagar</span>
      </div>
      <HealthHistory log={props.health} />

      <div className="sechead">
        <h3 style={{ margin: 0 }}>Senaste 12 veckorna</h3>
        <span className="small muted">{props.heat.filter((d) => d.done).length} pass</span>
      </div>
      <section className="glass card heat" aria-label="Träningskarta, en ruta per dag">
        <div className="heatgrid">
          {WD.map((w, i) => (
            <span key={w} className="hwd" style={{ gridRow: i + 1 }}>{i % 2 === 0 ? w.slice(0, 1) : ""}</span>
          ))}
          {heatWeeks.map((wk, wi) =>
            wk.map((d, di) => (
              <i
                key={d.date}
                title={`${d.date}${d.done ? ` · ${d.label}` : ""}`}
                className={d.date > TODAY ? "fut" : d.date === TODAY ? "today" : undefined}
                style={{ gridColumn: wi + 2, gridRow: di + 1, ...(d.done ? { background: TYPE_COLOR[d.type] } : d.type === "match" ? { boxShadow: "inset 0 0 0 1.5px #ff3346" } : {}) }}
              />
            )),
          )}
        </div>
        <p className="small faint" style={{ margin: "10px 0 0" }}>Fylld ruta = pass du körde, i MD-färgen. Röd ring = match.</p>
      </section>

      {mdRows.length > 0 && (
        <>
          <div className="sechead"><h3 style={{ margin: 0 }}>Pass per MD-dag</h3></div>
          <section className="glass card bars">
            {mdRows.map(([label, n]) => (
              <div className="bar" key={label}>
                <span className="faint">{label}</span>
                <span><i style={{ width: `${(n / maxMd) * 100}%`, ["--c" as string]: "#ff8a3d" }} /></span>
                <span>{n}</span>
              </div>
            ))}
          </section>
        </>
      )}

      <div className="sechead"><h3 style={{ margin: 0 }}>Senaste passen</h3></div>
      <div className="list">
        {recent.map((s, i) => (
          <div key={s.date + i} className="glass row">
            <span className="md" style={{ ["--c" as string]: TYPE_COLOR[s.type] }}>{s.label || "–"}</span>
            <span className="grow">
              <b>{DAY_TYPES[s.type].name}</b>
              <span className="small muted">{s.date === TODAY ? "Idag" : formatDate(s.date, { weekday: "long", day: "numeric", month: "short" })}</span>
            </span>
            <span className="small faint">{DAY_TYPES[s.type].minutes?.replace("ca ", "")}</span>
          </div>
        ))}
      </div>
    </>
  );
}

// ------------------------------------------------------------------ Bibliotek
const CAT_COLOR: Record<string, string> = {
  underkropp: "#ff5a5f",
  overkropp: "#ff8a3d",
  bal: "#ffc247",
  explosivt: "#fff07a",
  rorlighet: "#9ff0c4",
  kondition: "#5cc8ff",
  skadeforebyggande: "#c9a7ff",
};
const QUICK_TYPES: DayType[] = ["heavy", "power", "explosive", "priming"];
const QUICK_MD: Partial<Record<DayType, string>> = { heavy: "MD+1", power: "MD+2", explosive: "MD-2", priming: "MD-1" };

function Library(props: {
  admin: boolean;
  equipment: Equipment;
  maxLevel: Level;
  onInfo: (slug: string) => void;
  onNew: () => void;
  onQuick: (t: DayType) => void;
  hasWorkout: boolean;
  renderTemplates: (top: ReactNode) => ReactNode;
}) {
  const [view, setView] = useState<"pass" | "ovningar">(props.admin ? "ovningar" : "pass");
  const quick = (
    <>
      <div className="sechead" style={{ marginTop: 0 }}>
        <h3 style={{ margin: 0 }}>Snabbstart</h3>
        <span className="small muted">Ett nytt pass direkt</span>
      </div>
      <div className="quick">
        {QUICK_TYPES.map((t) => (
          <button key={t} className="glass qcard" style={{ ["--accent" as string]: TYPE_COLOR[t] }} disabled={props.hasWorkout} onClick={() => props.onQuick(t)}>
            <span className="md" style={{ ["--c" as string]: TYPE_COLOR[t] }}>{QUICK_MD[t]}</span>
            <b>{DAY_TYPES[t].name}</b>
            <span className="small muted">{DAY_TYPES[t].minutes}</span>
          </button>
        ))}
      </div>
      {props.hasWorkout && <p className="small faint" style={{ margin: "6px 0 0" }}>Avsluta passet som pågår för att starta ett nytt.</p>}
      <div className="sechead"><h3 style={{ margin: 0 }}>Sparade pass</h3></div>
    </>
  );
  return (
    <>
      {!props.admin && (
        <div className="toptabs" role="tablist">
          <button aria-pressed={view === "pass"} onClick={() => setView("pass")}>Pass</button>
          <button aria-pressed={view === "ovningar"} onClick={() => setView("ovningar")}>Övningar</button>
        </div>
      )}
      {view === "pass" ? props.renderTemplates(quick) : <Bank equipment={props.equipment} maxLevel={props.maxLevel} onInfo={props.onInfo} admin={props.admin} onNew={props.onNew} />}
    </>
  );
}

function Bank({ equipment, maxLevel, onInfo, admin, onNew }: { equipment: Equipment; maxLevel: Level; onInfo: (slug: string) => void; admin: boolean; onNew: () => void }) {
  const [cat, setCat] = useState<string>("alla");
  const [q, setQ] = useState("");
  const [mineOnly, setMineOnly] = useState(!admin);
  const list = EXERCISES.filter(
    (e) => (cat === "alla" || e.category === cat) && e.name.toLowerCase().includes(q.trim().toLowerCase()) && (!mineOnly || canDo(e, equipment, maxLevel)),
  );
  const groups = cat === "alla" && !q.trim() ? CATEGORY_ORDER.map((c) => [c, list.filter((e) => e.category === c)] as const).filter(([, l]) => l.length) : [[cat, list] as const];
  return (
    <>
      <div className="stickysearch">
        <div className="search">
          <Icon d="M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4" size={18} />
          <input type="search" placeholder={`Sök bland ${EXERCISES.length} övningar`} value={q} onChange={(e) => setQ(e.target.value)} aria-label="Sök övning" />
        </div>
        <div className="chips scroll" style={{ marginTop: 10 }}>
          {["alla", ...CATEGORY_ORDER, "block"].map((c) => (
            <button key={c} className="chip" aria-pressed={cat === c} onClick={() => setCat(c)}>
              {c !== "alla" && c !== "block" && <i className="cdot" style={{ background: CAT_COLOR[c] }} />}
              {c === "alla" ? "Alla" : c === "block" ? "Färdiga block" : CATEGORY_LABEL[c as keyof typeof CATEGORY_LABEL]}
            </button>
          ))}
        </div>
      </div>
      {cat !== "block" && (
        <label className="toggle">
          <span className="grow">
            <b>Bara det jag kan köra</b>
            <span className="small muted">{EQUIPMENT_LABEL[equipment]}, din nivå</span>
          </span>
          <input type="checkbox" role="switch" checked={mineOnly} onChange={(e) => setMineOnly(e.target.checked)} />
        </label>
      )}
      {admin && <p className="small muted">Som tränare ändrar du namn, beskrivning, taggar och filmlänk. Tryck på en övning.</p>}
      {cat === "block" ? (
        <div className="list">
          <p className="small muted" style={{ margin: 0 }}>Skadeförebyggande block som du kan lägga till i ett pass.</p>
          {PREVENTION_BLOCKS.map((b) => (
            <details key={b.key} className="glass card block">
              <summary>
                <span className="grow">
                  <b>{b.name}</b>
                  <span className="small muted">{b.aim}</span>
                </span>
                <span className="small faint">{b.items.length} övn.</span>
              </summary>
              <p className="small muted">{b.dose}</p>
              <div className="list">
                {b.items.map((i) => (
                  <button key={i.slug} className="row tap glass" onClick={() => onInfo(i.slug)}>
                    <span className="grow"><b>{getExercise(i.slug)?.name}</b><span className="small muted">{i.sets} × {i.reps}</span></span>
                    <Icon d={I.chev} size={16} />
                  </button>
                ))}
              </div>
              <p className="small faint">Källor: {b.sources.map((s) => s.split(".")[0] + " m.fl.").join(" · ")}</p>
            </details>
          ))}
        </div>
      ) : list.length === 0 ? (
        <Empty
          icon={I.list}
          title={q ? `Ingen övning heter "${q}"` : "Inga övningar här"}
          text={mineOnly ? "Prova att visa alla övningar, inte bara de du kan köra." : "Prova ett kortare ord, eller välj Alla."}
          action={<button className="btn glass" onClick={() => { setQ(""); setCat("alla"); setMineOnly(false); }}>Visa alla</button>}
        />
      ) : (
        groups.map(([c, l]) => (
          <div key={c}>
            {groups.length > 1 && (
              <p className="grouplabel bank">
                <i className="cdot" style={{ background: CAT_COLOR[c] }} />
                {CATEGORY_LABEL[c as keyof typeof CATEGORY_LABEL]} <span>{l.length}</span>
              </p>
            )}
            <div className="group glass">
              {l.map((e) => (
                <button key={e.slug} className="setting" onClick={() => onInfo(e.slug)}>
                  <span className="exico" style={{ ["--c" as string]: CAT_COLOR[e.category] }}>{e.name.slice(0, 1)}</span>
                  <span className="grow">
                    <b>{e.name}</b>
                    <span className="small muted clamp1">{EQUIPMENT_LABEL[e.needs]}{e.loadable ? " · med vikt" : ""}</span>
                  </span>
                  {e.video && <span className="tag block">▶</span>}
                  {e.slug.startsWith("egen-") && <span className="tag focus">Egen</span>}
                  {!canDo(e, equipment, maxLevel) && <span className="tag">{e.needs === "gym" && equipment !== "gym" ? "Gym" : "Svårare"}</span>}
                  <Icon d={I.chev} size={16} />
                </button>
              ))}
            </div>
          </div>
        ))
      )}
      {admin && (
        <Dock>
          <button className="btn red lg" onClick={onNew}><Icon d={I.plus} size={18} /> Ny övning</button>
        </Dock>
      )}
    </>
  );
}

// ------------------------------------------------------------------ Profil
function ProfileView(props: {
  profile: Profile;
  setProfile: (p: Profile) => void;
  team: Team;
  openSheet: (title: string, body: ReactNode) => void;
  closeSheet: () => void;
  onConcept: () => void;
  onCoachView: () => void;
  onRole: () => void;
  say: (t: string) => void;
  stats: { total: number; streak: number; thisWeek: number };
  showBall: boolean;
  setShowBall: (v: boolean) => void;
  onInjuries: () => void;
  onRehab: () => void;
  injuries: number;
  rehabCount: number;
  goal: number;
  setGoal: (n: number) => void;
}) {
  const { profile, setProfile } = props;
  const [notify, setNotify] = useState({ days: true, coach: true });
  const pos = POSITIONS.find((p) => p.code === profile.position)?.name ?? profile.position;
  const exp = EXPERIENCE.find((x) => x.key === profile.experience)?.name;
  const rest = profile.restAfterMatch === "team" ? `Som laget (${REST_AFTER_MATCH[props.team.restAfterMatch].name.toLowerCase()})` : REST_AFTER_MATCH[profile.restAfterMatch].name;
  const prog = { auto: "Visa förslag", ask: "Fråga mig ibland", off: "Av" }[profile.progression];
  const edit = (title: string, part: "om" | "fokus" | "traning") =>
    props.openSheet(
      title,
      <ProfileSheet
        part={part}
        profile={profile}
        team={props.team}
        onSave={(p) => {
          setProfile(p);
          props.closeSheet();
          props.say("Sparat. Passen följer dina nya val.");
        }}
      />,
    );
  const P = {
    id: "M20 21v-1a5 5 0 0 0-5-5H9a5 5 0 0 0-5 5v1M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z",
    gym: I.bolt,
    target: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 12h.01",
    rest: "M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z",
    shuffle: "M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5",
    up: "M12 19V5m-6 6 6-6 6 6",
    bell: "M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.9 1.9 0 0 0 3.4 0",
    down: "M12 3v12m-5-5 5 5 5-5M5 21h14",
    swapr: I.team,
    trash: "M3 6h18M8 6V4h8v2m-9 0 1 14h8l1-14",
    out: "M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9",
  };
  return (
    <>
      <section className="glass profcard">
        <span className="avatar xl">{profile.name.slice(0, 1).toUpperCase() || "?"}</span>
        <div className="grow">
          <h1>{profile.name || "Namnlös"}</h1>
          <p className="small muted" style={{ margin: "2px 0 0" }}>{pos} · {props.team.name}</p>
        </div>
        <button className="btn glass sm" style={{ alignSelf: "flex-start" }} onClick={() => edit("Om dig", "om")}>Ändra</button>
        <div className="chips">
          <span className="tag focus">{FOCUS[profile.main].name}</span>
          {profile.complements.map((c) => <span key={c} className="tag">{FOCUS[c].name}</span>)}
        </div>
      </section>

      <div className="kpis">
        <div className="glass"><b>{props.stats.total}</b><span>pass totalt</span></div>
        <div className="glass"><b>{props.stats.streak}</b><span>veckor i rad</span></div>
        <div className="glass"><b>{props.stats.thisWeek}/{props.goal}</b><span>den här veckan</span></div>
      </div>

      <section className="glass stepper">
        <span className="setico" style={{ ["--c" as string]: "#ff3346" }}><Icon d={P.target} size={18} /></span>
        <span className="grow">
          <b>Veckomål</b>
          <span className="small muted">Laget tränar {props.team.sessions} gånger i veckan</span>
        </span>
        <button className="iconbtn round" aria-label="Färre pass" disabled={props.goal <= 1} onClick={() => props.setGoal(props.goal - 1)}>−</button>
        <b className="stepval" aria-live="polite">{props.goal}</b>
        <button className="iconbtn round" aria-label="Fler pass" disabled={props.goal >= 6} onClick={() => props.setGoal(props.goal + 1)}>+</button>
      </section>

      <p className="grouplabel">Om dig</p>
      <div className="group glass">
        <SettingRow icon={P.id} color="#ff8592" label="Namn, position och vana" value={`${profile.name} · ${pos} · ${exp}`} onClick={() => edit("Om dig", "om")} />
        <SettingRow icon={P.gym} color="#ff8a3d" label="Utrustning" value={EQUIPMENT_LABEL[profile.equipment]} onClick={() => edit("Om dig", "om")} />
        <SettingRow icon={P.target} color="#ffc247" label="Fokus" value={[FOCUS[profile.main].name, ...profile.complements.map((c) => FOCUS[c].name)].join(", ")} onClick={() => edit("Fokus", "fokus")} />
      </div>

      <p className="grouplabel">Träningen</p>
      <div className="group glass">
        <SettingRow icon={P.rest} color="#5cc8ff" label="Vilodag efter match" value={rest} onClick={() => edit("Träningen", "traning")} />
        <SettingRow icon={P.shuffle} color="#c9a7ff" label="Variation mellan veckor" value={VARIATION[profile.variation].name} onClick={() => edit("Träningen", "traning")} />
        <SettingRow icon={P.up} color="#9ff0c4" label="Förslag på progression" value={prog} onClick={() => edit("Träningen", "traning")} />
        <label className="setting">
          <span className="setico" style={{ ["--c" as string]: "#ff8a3d" }}><Ball size={18} /></span>
          <span className="grow"><b>Markera handbollsträning</b><span className="small muted">Visar en boll på dagar med träning. Helt frivilligt.</span></span>
          <input type="checkbox" role="switch" checked={props.showBall} onChange={(e) => props.setShowBall(e.target.checked)} />
        </label>
      </div>

      <p className="grouplabel">Hälsa</p>
      <div className="group glass">
        <SettingRow icon="M12 21s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 5.6-7 10-7 10z" color="#ff5a5f" label="Skadeuppföljning" value={props.injuries ? `${props.injuries} aktiv${props.injuries > 1 ? "a" : ""} · smärta 0–10 varje dag` : "Följ en skada med smärtskala 0–10"} onClick={props.onInjuries} />
        <SettingRow icon="M4 12h4l2-5 4 10 2-5h4" color="#9ff0c4" label="Rehab" value={props.rehabCount ? `${props.rehabCount} aktivt program · du styr delningen` : "Lägg in program från sjukgymnast eller fystränare"} onClick={props.onRehab} />
      </div>

      <p className="grouplabel">Notiser</p>
      <div className="group glass">
        <label className="setting">
          <span className="setico" style={{ ["--c" as string]: "#ffc247" }}><Icon d={P.bell} size={18} /></span>
          <span className="grow"><b>Påminnelse på passdagar</b><span className="small muted">Kl. 15, bara dagar med pass</span></span>
          <input type="checkbox" role="switch" checked={notify.days} onChange={(e) => setNotify({ ...notify, days: e.target.checked })} />
        </label>
        <label className="setting">
          <span className="setico" style={{ ["--c" as string]: "#5cc8ff" }}><Icon d={P.bell} size={18} /></span>
          <span className="grow"><b>När tränaren delar ett pass</b><span className="small muted">Med lagets namn i notisen</span></span>
          <input type="checkbox" role="switch" checked={notify.coach} onChange={(e) => setNotify({ ...notify, coach: e.target.checked })} />
        </label>
      </div>

      <p className="grouplabel">Det här ser tränaren</p>
      <section className="glass card privacy">
        <div>
          <span className="small" style={{ color: "#9ff0c4", fontWeight: 700 }}>Delas med {props.team.name}</span>
          <ul>
            <li>✓ Antal pass per vecka</li>
            <li>✓ Ditt fokus</li>
          </ul>
        </div>
        <div>
          <span className="small" style={{ color: "#ff8592", fontWeight: 700 }}>Delas aldrig</span>
          <ul>
            <li>✕ Hälsokollen och skador</li>
            <li>✕ Rehab, om du inte delar</li>
            <li>✕ Vikter och anteckningar</li>
          </ul>
        </div>
        <button className="btn glass" style={{ gridColumn: "1 / -1" }} onClick={props.onCoachView}>Se som tränaren</button>
      </section>

      <p className="grouplabel">Mer</p>
      <div className="group glass">
        <SettingRow icon={I.info} color="#ff8592" label="Om upplägget" value="Microdosing och MD-dagarna" onClick={props.onConcept} />
        <SettingRow icon={P.swapr} color="#5cc8ff" label="Jag är tränare" value="Byt till tränarläge" onClick={props.onRole} />
        <SettingRow icon={P.down} color="#9ff0c4" label="Ladda ner mina data" value="Allt du loggat, som fil" onClick={() => props.say("I appen laddas en fil ner här.")} />
        <SettingRow icon={P.out} color="#d9dde6" label="Logga ut" value="Ditt konto finns kvar" onClick={() => props.say("I appen loggas du ut här.")} />
      </div>
      <button className="more" style={{ color: "#ff8592", display: "block", margin: "14px auto 0" }} onClick={() => props.say("I appen får du bekräfta två gånger först.")}>Radera konto</button>
      <p className="small faint" style={{ textAlign: "center", margin: "4px 0 0" }}>Gameplan Gym · demo 2</p>
    </>
  );
}

function SettingRow({ label, value, onClick, danger, icon, color }: { label: string; value: string; onClick: () => void; danger?: boolean; icon?: string; color?: string }) {
  return (
    <button className="setting" onClick={onClick}>
      {icon && <span className="setico" style={{ ["--c" as string]: color ?? "#ff8592" }}><Icon d={icon} size={18} /></span>}
      <span className="grow">
        <b style={danger ? { color: "#ff8592" } : undefined}>{label}</b>
        <span className="small muted clamp1">{value}</span>
      </span>
      <Icon d={I.chev} size={18} />
    </button>
  );
}

function ProfileSheet({ part, profile, team, onSave }: { part: "om" | "fokus" | "traning"; profile: Profile; team: Team; onSave: (p: Profile) => void }) {
  const [p, setP] = useState(profile);
  const set = <K extends keyof Profile>(k: K, v: Profile[K]) => setP({ ...p, [k]: v });
  const toggleComplement = (f: FocusKey) => {
    if (f === p.main) return;
    const has = p.complements.includes(f);
    if (!has && p.complements.length >= 3) return;
    set("complements", has ? p.complements.filter((c) => c !== f) : [...p.complements, f]);
  };
  return (
    <>
      {part === "om" && (
        <>
          <div className="field">
            <label htmlFor="n">Namn</label>
            <input id="n" className="input" value={p.name} placeholder="Förnamn eller smeknamn" onChange={(e) => set("name", e.target.value)} />
          </div>
          <div className="field">
            <label>Position</label>
            <div className="chips">
              {POSITIONS.map((x) => (
                <button key={x.code} className="chip" aria-pressed={p.position === x.code} onClick={() => set("position", x.code)}>{x.name}</button>
              ))}
            </div>
          </div>
          <div className="field">
            <label>Vana av styrketräning</label>
            <div className="chips">
              {EXPERIENCE.map((x) => (
                <button key={x.key} className="chip" aria-pressed={p.experience === x.key} onClick={() => set("experience", x.key)}>{x.name}</button>
              ))}
            </div>
          </div>
          <div className="field">
            <label>Utrustning</label>
            <div className="seg">
              {(["gym", "hemma", "kroppsvikt"] as const).map((k) => (
                <button key={k} aria-pressed={p.equipment === k} onClick={() => set("equipment", k)}>{EQUIPMENT_LABEL[k]}</button>
              ))}
            </div>
          </div>
        </>
      )}
      {part === "fokus" && (
        <>
          <div className="field">
            <label>Huvudfokus</label>
            <div className="chips">
              {FOCUS_KEYS.map((f) => (
                <button key={f} className="chip" aria-pressed={p.main === f} onClick={() => setP({ ...p, main: f, complements: p.complements.filter((c) => c !== f) })}>{FOCUS[f].name}</button>
              ))}
            </div>
          </div>
          <div className="field">
            <label>Kompletterande fokus <span className="opt">{p.complements.length} av högst 3</span></label>
            <div className="chips">
              {FOCUS_KEYS.filter((f) => f !== p.main).map((f) => (
                <button key={f} className="chip" aria-pressed={p.complements.includes(f)} disabled={!p.complements.includes(f) && p.complements.length >= 3} onClick={() => toggleComplement(f)}>{FOCUS[f].name}</button>
              ))}
            </div>
          </div>
        </>
      )}
      {part === "traning" && (
        <>
          <RestQuestion label="Vilodag efter match" value={p.restAfterMatch} onChange={(v) => set("restAfterMatch", v)} team={team.restAfterMatch} />
          <div className="field">
            <label>Hur mycket ska passen ändras från vecka till vecka?</label>
            <div className="chips">
              {(Object.keys(VARIATION) as VariationKey[]).map((k) => (
                <button key={k} className="chip" aria-pressed={p.variation === k} onClick={() => set("variation", k)}>{VARIATION[k].name}</button>
              ))}
            </div>
            <p className="small muted" style={{ margin: 0 }}>{VARIATION[p.variation].text}</p>
          </div>
          <div className="field">
            <label>Förslag på progression</label>
            <div className="seg">
              {(
                [
                  ["auto", "Visa"],
                  ["ask", "Fråga ibland"],
                  ["off", "Av"],
                ] as const
              ).map(([k, l]) => (
                <button key={k} aria-pressed={p.progression === k} onClick={() => set("progression", k)}>{l}</button>
              ))}
            </div>
            <p className="small muted" style={{ margin: 0 }}>Gick alla set lätt förra gången föreslår appen mer vikt eller ett set till.</p>
          </div>
        </>
      )}
      <button className="btn red lg" style={{ marginTop: 6 }} onClick={() => onSave(p)}>Spara</button>
    </>
  );
}

// ------------------------------------------------------------------ Demopanel (inte en del av appen)
function DemoPanel(props: {
  scenario: Scenario;
  gap: number | null;
  online: boolean;
  fresh: boolean;
  coach: boolean;
  onScenario: (s: Scenario) => void;
  onGap: (g: number) => void;
  onOnline: (v: boolean) => void;
  onFresh: (v: boolean) => void;
  rehab: boolean;
  onRehab: (v: boolean) => void;
  onRole: (r: "spelare" | "tranare") => void;
  onClose: () => void;
}) {
  return (
    <>
      <p className="small muted" style={{ marginTop: 0 }}>Kontroller för att prova demon. De finns inte i den riktiga appen.</p>
      <div className="field">
        <label>Visa appen som</label>
        <div className="seg">
          <button aria-pressed={!props.coach} onClick={() => props.onRole("spelare")}>Spelare</button>
          <button aria-pressed={props.coach} onClick={() => props.onRole("tranare")}>Tränare</button>
        </div>
      </div>
      <div className="field">
        <label>Data</label>
        <div className="seg">
          <button aria-pressed={!props.fresh} onClick={() => props.onFresh(false)}>Med historik</button>
          <button aria-pressed={props.fresh} onClick={() => props.onFresh(true)}>Ny användare</button>
        </div>
        <p className="small faint" style={{ margin: 0 }}>Ny användare visar de tomma lägena.</p>
      </div>
      <div className="field">
        <label>Rehab</label>
        <div className="seg">
          <button aria-pressed={props.rehab} onClick={() => props.onRehab(true)}>Har rehab</button>
          <button aria-pressed={!props.rehab} onClick={() => props.onRehab(false)}>Ingen rehab</button>
        </div>
        <p className="small faint" style={{ margin: 0 }}>Utan rehab syns ingen rehabruta alls på Idag.</p>
      </div>
      <div className="field">
        <label>Matchschema</label>
        <div className="chips">
          {(Object.keys(SCENARIO_NAME) as Scenario[]).map((k) => (
            <button key={k} className="chip" aria-pressed={!props.fresh && !props.gap && props.scenario === k} onClick={() => props.onScenario(k)}>{SCENARIO_NAME[k]}</button>
          ))}
        </div>
      </div>
      <div className="field">
        <label>Dagar mellan matcherna</label>
        <div className="chips">
          {[2, 3, 4, 5, 6, 7, 10].map((g) => (
            <button key={g} className="chip" aria-pressed={!props.fresh && props.gap === g} onClick={() => props.onGap(g)}>{g}</button>
          ))}
        </div>
      </div>
      <div className="field">
        <label>Nätet</label>
        <div className="seg">
          <button aria-pressed={props.online} onClick={() => props.onOnline(true)}>Online</button>
          <button aria-pressed={!props.online} onClick={() => props.onOnline(false)}>Offline i gymmet</button>
        </div>
      </div>
      <button className="btn red lg" onClick={props.onClose}>Klar</button>
    </>
  );
}

// ------------------------------------------------------------------ Tränare
function Coach({ profile, done, team, children, rehab = [] }: { profile: Profile; done: number; team: string; children?: ReactNode; rehab?: RehabProgram[] }) {
  // Tränaren ser bara rehabprogram som spelaren själv valt att dela.
  const sharedRehab = rehab.filter((p) => p.active && p.share);
  const rows = [
    { name: profile.name, sessions: 3 + done, focus: [profile.main, ...profile.complements] as FocusKey[] },
    { name: "Vera", sessions: 2, focus: ["underkropp", "rorlighet"] as FocusKey[] },
    { name: "Sam", sessions: null, focus: null },
  ];
  return (
    <>
      {!children && <p className="small muted" style={{ marginTop: 0 }}>Så här ser tränaren gruppen i {team}. Bara det spelaren valt att dela syns.</p>}
      {children && <p className="notice">Bara det spelarna valt att dela syns här. Mående delas aldrig.</p>}
      <div className="list" style={{ marginTop: 12 }}>
        {rows.map((r) => (
          <div key={r.name} className="glass card">
            <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
              <b>{r.name}</b>
              <span className="small muted">{r.sessions === null ? "Delar inte pass" : `${r.sessions} pass den här veckan`}</span>
            </div>
            <div className="chips" style={{ marginTop: 8 }}>
              {r.focus ? r.focus.map((f, i) => <span key={f} className={i === 0 ? "tag focus" : "tag"}>{FOCUS[f].name}</span>) : <span className="small faint">Delar inte fokus</span>}
            </div>
            {r.name === profile.name &&
              sharedRehab.map((p) => {
                const planned = Array.from({ length: 7 }, (_, i) => addDays(TODAY, -i)).filter((d) => p.days.includes((new Date(`${d}T00:00:00Z`).getUTCDay() + 6) % 7));
                return (
                  <p key={p.id} className="small muted" style={{ margin: "8px 0 0" }}>
                    <b style={{ color: "#9ff0c4" }}>Rehab delad:</b> {p.name} · {planned.filter((d) => p.done[d]).length} av {planned.length} gjorda senaste veckan
                  </p>
                );
              })}
          </div>
        ))}
      </div>
      {children}
    </>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
