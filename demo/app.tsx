// Klickbar demo av GAMEPLAN GYM. Använder appens riktiga MD-logik,
// övningsbank och passförslag (src/lib, src/content). Ingen databas:
// allt ligger i minnet och försvinner när sidan laddas om.
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import {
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
import { addDays, daysBetween, formatDate, todayISO, weekStartISO } from "@/lib/dates";
import { EXPERIENCE, FOCUS, FOCUS_KEYS, POSITIONS, maxLevelFor, type ExperienceKey, type FocusKey } from "@/lib/focus";
import { DAY_TYPES, dayPurpose, mdSortKey, planDays, type DayType, type FieldInput, type MatchInput, type MdDay } from "@/lib/md";
import { describePrescription, QUALITY_TIP, suggestSession, type Prescription, type Wellness } from "@/lib/suggest";
import type { TemplateItem } from "@/lib/templates";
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

type Scenario = "vanlig" | "tva" | "cup" | "ingen";

function scenarioMatches(s: Scenario): MatchInput[] {
  const w = (week: number, day: number, opponent: string) => ({ date: addDays(MON, week * 7 + day), opponent });
  switch (s) {
    case "vanlig":
      return [w(-1, 5, "IK Norrsken"), w(0, 5, "HK Vågen"), w(1, 5, "Lugi"), w(2, 5, "Redbergslid")];
    case "tva":
      return [w(-1, 5, "IK Norrsken"), w(0, 2, "HK Vågen"), w(0, 5, "Lugi"), w(1, 5, "Redbergslid"), w(2, 2, "Kärra"), w(2, 5, "Önnered")];
    case "cup":
      return [w(-1, 5, "IK Norrsken"), w(0, 4, "Cup: Kroppskultur"), w(0, 5, "Cup: Önnered"), w(0, 5, "Cup: Kärra"), w(0, 6, "Cup: final"), w(1, 5, "Lugi"), w(2, 5, "Redbergslid")];
    case "ingen":
      return [];
  }
}
// Laget tränar måndag, tisdag (tuff), torsdag och fredag.
const SAMPLE_FIELD: FieldInput[] = [-1, 0, 1, 2].flatMap((wk) =>
  [0, 1, 3, 4].map((d) => ({ date: addDays(MON, wk * 7 + d), intensity: d === 1 ? ("hard" as const) : ("normal" as const), kind: "team" as const })),
);
const intensityName = (i: FieldInput["intensity"]) => (i === "hard" ? "tuff" : i === "light" ? "lätt" : "normal");

type Profile = {
  name: string;
  position: string;
  experience: ExperienceKey;
  equipment: Equipment;
  main: FocusKey;
  complements: FocusKey[];
};

type LoggedSet = { kg: string; reps: string; rir: number | null; done: boolean };
type Screen = "hem" | "idag" | "kalender" | "pass" | "utveckling" | "ovningar" | "profil" | "tranare" | "minapass";

// ------------------------------------------------------------------ Ikoner
const I = {
  today: "M4 7h16M4 7v12h16V7M8 3v4m8-4v4m-8 6h3",
  cal: "M4 6h16v14H4zM4 10h16M9 14h2m4 0h2m-10 3h2",
  bolt: "M2.5 12h19M6 7.5v9M9 9v6M18 7.5v9M15 9v6",
  home: "M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z",
  grid: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z",
  chart: "M4 20V10m6 10V4m6 16v-7m4 7H3",
  list: "M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01",
  plan: "M6 3h9l4 4v14H6zM9 11h7M9 15h7M9 7h3",
};
function Icon({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={d} />
    </svg>
  );
}

function Md({ day, big = false }: { day: Pick<MdDay, "label" | "type">; big?: boolean }) {
  return (
    <span
      className="md"
      style={{ ["--c" as string]: TYPE_COLOR[day.type], ...(day.type === "rest" ? { color: "var(--faint)" } : {}), ...(big ? { height: 40, minWidth: 84, fontSize: 24 } : {}) }}
    >
      {day.label || "–"}
    </span>
  );
}

function Optional() {
  return <span className="opt">frivilligt</span>;
}

/** Visar tre och "Visa fler". */
function Three<T>({ items, render }: { items: T[]; render: (t: T, i: number) => ReactNode }) {
  const [all, setAll] = useState(false);
  const shown = all ? items : items.slice(0, 3);
  return (
    <>
      <div className="list">{shown.map(render)}</div>
      {items.length > 3 && (
        <button className="more" onClick={() => setAll(!all)}>
          {all ? "Visa färre" : `Visa ${items.length - 3} till`}
        </button>
      )}
    </>
  );
}

// ------------------------------------------------------------------ App
function App() {
  const [screen, setScreen] = useState<Screen>("hem");
  const [allOpen, setAllOpen] = useState(false);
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
  });
  const [wellness, setWellness] = useState<Partial<Wellness>>({});
  const [little, setLittle] = useState<string[]>([]);
  const [blocks, setBlocks] = useState<PreventionKey[]>([]);
  const [swaps, setSwaps] = useState<Record<number, string>>({});
  const [workout, setWorkout] = useState<{ date: string; label: string; type: DayType; items: Prescription[]; sets: LoggedSet[][] } | null>(null);
  const [done, setDone] = useState<{ date: string; label: string; type: DayType }[]>([]);
  const [online, setOnline] = useState(true);
  const [queue, setQueue] = useState(0);
  const [sheet, setSheet] = useState<ReactNode>(null);
  const [mine, setMine] = useState<DemoTemplate[]>(SEED_MINE);
  const [coachT, setCoachT] = useState(SEED_COACH);
  const shared = coachT
    .filter((t) => t.share.mode === "all" || (t.share.mode === "some" && t.share.members.includes(profile.name)))
    .map((t) => ({ ...t, personal: t.share.mode === "some" }));

  const matches = useMemo(
    () => [...scenarioMatches(scenario), ...extraMatches].map((m) => ({ ...m, playedLittle: little.includes(m.date) })),
    [scenario, extraMatches, little],
  );
  const weeks = useMemo(() => planDays(addDays(MON, -7), 28, matches, field), [matches, field]);
  const day = weeks.find((d) => d.date === selected) ?? weeks[7];

  const w: Wellness | null =
    wellness.sleep && wellness.soreness && wellness.energy ? (wellness as Wellness) : null;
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
  const items = suggestion.items.map((p, i) => (swaps[i] ? { ...p, slug: swaps[i] } : p));

  const go = (s: Screen) => {
    setSheet(null);
    setAllOpen(false);
    if (s === "hem") {
      setSelected(TODAY);
      setSwaps({});
    }
    setScreen(s);
    window.scrollTo({ top: 0 });
  };
  const pick = (date: string) => {
    setSelected(date);
    setSwaps({});
    setBlocks([]);
    go("idag");
  };

  function startWorkout() {
    setWorkout({
      date: day.date,
      label: day.label,
      type: day.type,
      items,
      sets: items.map((p) => Array.from({ length: p.sets }, () => ({ kg: "", reps: "", rir: null, done: false }))),
    });
    setStartedAt(Date.now());
    go("pass");
  }

  function startTemplate(t: { type: DayType; items: TemplateItem[] }) {
    const today = weeks.find((d) => d.date === TODAY)!;
    const items: Prescription[] = t.items.map((i) => ({ ...i, source: "bas" }));
    setWorkout({
      date: TODAY,
      label: today.session && today.label ? today.label : "Extra",
      type: t.type,
      items,
      sets: items.map((p) => Array.from({ length: p.sets }, () => ({ kg: "", reps: "", rir: null, done: false }))),
    });
    setStartedAt(Date.now());
    go("pass");
  }

  function swap(i: number) {
    const current = items[i].slug;
    const alts = alternativesFor(current, profile.equipment, maxLevelFor(profile.experience));
    setSheet(
      <>
        <h3 style={{ marginTop: 0 }}>Byt {getExercise(current)?.name}</h3>
        {alts.length === 0 && <p className="muted">Ingen annan övning med samma rörelse passar din utrustning.</p>}
        <div className="list">
          {alts.map((a) => (
            <button
              key={a.slug}
              className="glass row"
              style={{ textAlign: "left", cursor: "pointer" }}
              onClick={() => {
                setSwaps({ ...swaps, [i]: a.slug });
                setSheet(null);
              }}
            >
              <span className="grow">
                <b>{a.name}</b>
                <span className="small muted">{EQUIPMENT_LABEL[a.needs]}</span>
              </span>
            </button>
          ))}
        </div>
      </>,
    );
  }

  function showExercise(slug: string) {
    const e = getExercise(slug)!;
    setSheet(
      <>
        <span className="tag">{CATEGORY_LABEL[e.category]}</span>
        <h3>{e.name}</h3>
        <p>{e.instruction}</p>
        <p className="small" style={{ fontWeight: 700, marginBottom: 4 }}>Vanliga fel</p>
        <ul className="muted small" style={{ marginTop: 0 }}>
          {e.mistakes.map((m) => (
            <li key={m}>{m}</li>
          ))}
        </ul>
        <p className="small" style={{ fontWeight: 700, marginBottom: 4 }}>Därför hjälper den dig</p>
        <p className="muted small" style={{ marginTop: 0 }}>{e.why}</p>
      </>,
    );
  }

  const initial = profile.name.slice(0, 1).toUpperCase();

  return (
    <div className="wrap">

      <div className="phone">
        <header className="top">
          <span className="logo">
            <svg viewBox="0 0 32 32" aria-hidden width="28" height="28"><rect width="32" height="32" rx="9" fill="#ff3346" /><path d="M6 20h20" stroke="#14040a" strokeWidth="2.6" strokeLinecap="round" /><path d="M9 16v8M23 16v8" stroke="#14040a" strokeWidth="3.2" strokeLinecap="round" /><path d="M16 15V6m0 0-3.2 3.2M16 6l3.2 3.2" fill="none" stroke="#14040a" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
            Gameplan <b>Gym</b>
          </span>
          <button className="avatar" onClick={() => go("profil")} aria-label="Profil">
            {initial}
          </button>
        </header>

        <main>
          {screen === "hem" && (
            <Home
              name={profile.name}
              day={day}
              week={weeks.slice(7, 14)}
              workout={workout}
              startedAt={startedAt}
              done={done.length}
              nextMatch={matches.find((m) => m.date >= TODAY) ?? null}
              onStart={startWorkout}
              onToday={() => go("idag")}
              onContinue={() => go("pass")}
              onCalendar={() => go("kalender")}
              onPick={pick}
              templates={{ mine: mine.length, shared: shared.length }}
              onTemplates={() => go("minapass")}
            />
          )}
          {screen === "idag" && (
            <Today
              day={day}
              week={weeks.slice(7, 14)}
              onPick={(d) => {
                setSelected(d);
                setSwaps({});
              }}
              selected={selected}
              suggestion={suggestion}
              items={items}
              wellness={wellness}
              setWellness={setWellness}
              little={day.dPrev === 1 ? little.includes(addDays(day.date, -1)) : null}
              setLittle={(v) => {
                const d = addDays(day.date, -1);
                setLittle(v ? [...little, d] : little.filter((x) => x !== d));
              }}
              onAddGym={() => setField([...field, { date: day.date, kind: "gym" }])}
              blocks={blocks}
              setBlocks={setBlocks}
              onSwap={swap}
              onInfo={showExercise}
              onStart={startWorkout}
            />
          )}
          {screen === "kalender" && (
            <Calendar
              weeks={weeks}
              scenario={scenario}
              setScenario={(s) => {
                setScenario(s);
                setExtraMatches([]);
              }}
              onPick={pick}
              onAddMatch={(m) => setExtraMatches([...extraMatches, m])}
              onAddField={(f) => setField([...field, f])}
            />
          )}
          {screen === "pass" && (
            <Workout
              workout={workout}
              online={online}
              setOnline={(v) => {
                setOnline(v);
                if (v) setQueue(0);
              }}
              queue={queue}
              onSet={(i, j, s) => {
                if (!workout) return;
                const sets = workout.sets.map((row) => row.slice());
                sets[i][j] = s;
                setWorkout({ ...workout, sets });
                if (!online && s.done) setQueue(queue + 1);
              }}
              onInfo={showExercise}
              onFinish={() => {
                if (workout) setDone([...done, { date: workout.date, label: workout.label, type: workout.type }]);
                setWorkout(null);
                go("utveckling");
              }}
              onToday={() => go("idag")}
            />
          )}
          {screen === "utveckling" && <Progress done={done} />}
          {screen === "ovningar" && <Bank equipment={profile.equipment} onInfo={showExercise} />}
          {screen === "profil" && <ProfileView profile={profile} setProfile={setProfile} onCoach={() => go("tranare")} />}
          {screen === "tranare" && (
            <Coach profile={profile} done={done.length}>
              <CoachTemplates templates={coachT} setTemplates={setCoachT} members={[profile.name, "Vera", "Sam"]} />
            </Coach>
          )}
          {screen === "minapass" && (
            <MyTemplates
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
        </main>

        {workout && screen !== "pass" && screen !== "hem" && (
          <button className="livebar glass" onClick={() => go("pass")}>
            <span className="dot-live" />
            <b>Pass pågår</b>
            <span className="muted">
              {workout.label} · {workout.sets.flat().filter((x) => x.done).length} av {workout.sets.flat().length} set
            </span>
            <span className="go">Fortsätt ›</span>
          </button>
        )}

        {allOpen && (
          <div className="allpages" onClick={() => setAllOpen(false)}>
            <div className="glass" onClick={(e) => e.stopPropagation()}>
              <p className="small faint" style={{ margin: "2px 6px 10px", fontWeight: 700, letterSpacing: ".12em", textTransform: "uppercase" }}>Alla sidor</p>
              <div className="pages">
                {(
                  [
                    [workout ? "Passet" : "Starta pass", workout ? "Fortsätt passet" : "Dagens förslag", () => (workout ? go("pass") : go("idag")), I.bolt],
                    ["Mina pass", "Egna pass och från tränaren", () => go("minapass"), I.plan],
                    ["Idag", "Dagens pass och mående", () => go("idag"), I.today],
                    ["Kalender", "Matcher och träningar", () => go("kalender"), I.cal],
                    ["Utveckling", "Kurvor och historik", () => go("utveckling"), I.chart],
                    ["Övningar", "Övningar per passtyp", () => go("ovningar"), I.list],
                    ["Mitt lag", "Lag och delning", () => go("tranare"), I.list],
                    ["Profil", "Om dig och dina data", () => go("profil"), I.today],
                  ] as const
                ).map(([label, text, click, d], i) => (
                  <button key={label} className="glass page" onClick={click}>
                    <span style={{ color: i === 0 ? "var(--red)" : "var(--sky)" }}>
                      <Icon d={d} />
                    </span>
                    <b>{label}</b>
                    <span className="small faint">{text}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        <nav className="bottom glass" aria-label="Huvudmeny">
          <NavBtn label="Idag" d={I.today} on={screen === "idag"} click={() => go("idag")} />
          <NavBtn label="Kalender" d={I.cal} on={screen === "kalender"} click={() => go("kalender")} />
          <button onClick={() => (screen === "hem" ? setAllOpen(!allOpen) : go("hem"))} aria-current={screen === "hem" ? "page" : undefined} aria-expanded={screen === "hem" ? allOpen : undefined}>
            <span className="orb">{screen === "hem" ? allOpen ? <span style={{ fontSize: 26, lineHeight: 1 }}>×</span> : <Icon d={I.grid} /> : <Icon d={I.home} />}</span>
            <span>{screen === "hem" ? (allOpen ? "Stäng" : "Alla sidor") : "Hem"}</span>
          </button>
          <NavBtn label="Utveckling" d={I.chart} on={screen === "utveckling"} click={() => go("utveckling")} />
          <NavBtn label="Övningar" d={I.list} on={screen === "ovningar"} click={() => go("ovningar")} />
        </nav>

        {sheet && (
          <div className="sheet" onClick={() => setSheet(null)}>
            <div className="glass" onClick={(e) => e.stopPropagation()} style={{ background: "rgb(30 12 15/.96)" }}>
              {sheet}
              <button className="btn glass lg" style={{ marginTop: 16 }} onClick={() => setSheet(null)}>
                Stäng
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function NavBtn({ label, d, on, click }: { label: string; d: string; on: boolean; click: () => void }) {
  return (
    <button onClick={click} aria-current={on ? "page" : undefined}>
      <Icon d={d} />
      {label}
    </button>
  );
}

// ------------------------------------------------------------------ Idag
function WeekStrip({ week, selected, onPick }: { week: MdDay[]; selected: string; onPick: (d: string) => void }) {
  return (
    <div className="week">
      {week.map((d, i) => (
        <button key={d.date} className="day" aria-current={d.date === selected ? "date" : undefined} onClick={() => onPick(d.date)}>
          <span className="wd">{WD[i]}</span>
          <span className="dn" style={{ color: d.date === TODAY ? "var(--red)" : undefined }}>{Number(d.date.slice(8))}</span>
          <Md day={d} />
          {d.field && <span className="dot" title="Planträning" style={{ opacity: d.field === "hard" ? 1 : 0.45 }} />}
        </button>
      ))}
    </div>
  );
}

function Home(props: {
  name: string;
  day: MdDay;
  week: MdDay[];
  workout: { label: string; sets: LoggedSet[][]; items: Prescription[] } | null;
  startedAt: number;
  done: number;
  nextMatch: MatchInput | null;
  onStart: () => void;
  onToday: () => void;
  onContinue: () => void;
  onCalendar: () => void;
  onPick: (d: string) => void;
  templates: { mine: number; shared: number };
  onTemplates: () => void;
}) {
  const { day, workout } = props;
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(t);
  }, []);
  const hour = new Date().getHours();
  const hello = hour < 10 ? "God morgon" : hour < 18 ? "Hej" : "God kväll";
  const planned = props.week.filter((d) => d.session).length;
  return (
    <>
      <p className="small faint" style={{ margin: 0, fontWeight: 700, letterSpacing: ".12em", textTransform: "uppercase" }}>
        {formatDate(TODAY, { weekday: "long", day: "numeric", month: "long" })}
      </p>
      <h2 className="page" style={{ marginTop: 4 }}>
        {hello}, {props.name}
      </h2>
      {workout ? (
        <section className="glass hero" style={{ borderColor: "rgb(255 51 70/.5)" }}>
          <p style={{ margin: 0, display: "flex", alignItems: "center", gap: 8, color: "var(--red)", fontWeight: 700, fontSize: 14 }}>
            <span className="dot-live" /> Pass pågår
            <span className="muted" style={{ marginLeft: "auto", fontWeight: 500 }}>
              {Math.max(0, Math.round((now - props.startedAt) / 60000))} min
            </span>
          </p>
          <p className="type" style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span className="md" style={{ ["--c" as string]: TYPE_COLOR[day.type] }}>{workout.label || "–"}</span>
            {workout.items.length} övningar
          </p>
          <Progress2 done={workout.sets.flat().filter((x) => x.done).length} total={workout.sets.flat().length} />
          <button className="btn red lg" style={{ marginTop: 14 }} onClick={props.onContinue}>Fortsätt passet</button>
        </section>
      ) : (
        <section className="glass hero">
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <Md day={day} big />
            {DAY_TYPES[day.type].minutes && <span className="small muted">{DAY_TYPES[day.type].minutes}</span>}
          </div>
          <p className="type" style={{ color: day.type === "rest" ? "var(--muted)" : TYPE_COLOR[day.type] }}>{DAY_TYPES[day.type].name}</p>
          <p className="muted" style={{ margin: 0 }}>{dayPurpose(day)}</p>
          <div style={{ display: "grid", gap: 8, marginTop: 16 }}>
            {day.session && <button className="btn red lg" onClick={props.onStart}>Starta passet</button>}
            <button className={day.session ? "btn glass lg" : "btn red lg"} onClick={props.onToday}>
              {day.session ? "Se och anpassa passet" : "Visa dagen"}
            </button>
          </div>
        </section>
      )}
      <h3>
        <span>Veckan</span>
        <span className="small muted" style={{ fontFamily: "Inter", textTransform: "none", letterSpacing: 0 }}>
          {props.done} av {planned} pass klara
        </span>
      </h3>
      <WeekStrip week={props.week} selected={TODAY} onPick={props.onPick} />
      <button className="glass row" style={{ marginTop: 12, width: "100%", textAlign: "left", cursor: "pointer" }} onClick={props.onTemplates}>
        <span className="grow">
          <span className="small faint" style={{ fontWeight: 700, letterSpacing: ".1em", textTransform: "uppercase" }}>Mina pass</span>
          <b>
            {[props.templates.mine > 0 && (props.templates.mine === 1 ? "1 sparat pass" : `${props.templates.mine} sparade pass`), props.templates.shared > 0 && `${props.templates.shared} från tränaren`].filter(Boolean).join(" · ") || "Bygg och spara egna pass"}
          </b>
        </span>
        <span className="btn glass sm">Öppna</span>
      </button>
      <div className="glass row" style={{ marginTop: 12 }}>
        <span className="grow">
          <span className="small faint" style={{ fontWeight: 700, letterSpacing: ".1em", textTransform: "uppercase" }}>Nästa match</span>
          <b>{props.nextMatch ? `${props.nextMatch.opponent} · om ${daysBetween(TODAY, props.nextMatch.date)} d` : "Ingen match inlagd"}</b>
        </span>
        <button className="btn glass sm" onClick={props.onCalendar}>Kalender</button>
      </div>
    </>
  );
}

function Progress2({ done, total }: { done: number; total: number }) {
  return (
    <>
      <div style={{ height: 10, borderRadius: 6, background: "rgb(255 255 255/.1)", overflow: "hidden", marginTop: 12 }}>
        <div style={{ height: "100%", width: `${total ? Math.round((done / total) * 100) : 0}%`, background: "var(--red)", borderRadius: 6, transition: "width .2s" }} />
      </div>
      <p className="small muted" style={{ margin: "6px 0 0" }}>{done} av {total} set</p>
    </>
  );
}

function Today(props: {
  day: MdDay;
  week: MdDay[];
  selected: string;
  onPick: (d: string) => void;
  suggestion: ReturnType<typeof suggestSession>;
  items: Prescription[];
  wellness: Partial<Wellness>;
  setWellness: (w: Partial<Wellness>) => void;
  /** null = dagen är inte dagen efter en match. */
  little: boolean | null;
  setLittle: (v: boolean) => void;
  onAddGym: () => void;
  blocks: PreventionKey[];
  setBlocks: (b: PreventionKey[]) => void;
  onSwap: (i: number) => void;
  onInfo: (slug: string) => void;
  onStart: () => void;
}) {
  const { day, suggestion, items } = props;
  const isToday = day.date === TODAY;
  return (
    <>
      <h2 className="page">{isToday ? "Idag" : formatDate(day.date, { weekday: "long", day: "numeric", month: "long" })}</h2>
      <WeekStrip week={props.week} selected={props.selected} onPick={props.onPick} />

      <section className="glass hero" style={{ marginTop: 14 }}>
        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          <Md day={day} />
          {DAY_TYPES[day.type].minutes && <span className="tag">{DAY_TYPES[day.type].minutes}</span>}
          {day.opponents.length > 0 && <span className="tag">{day.opponents.join(" · ")}</span>}
          {day.field && <span className="tag">Planträning ({intensityName(day.field)})</span>}
          {day.plannedGym && <span className="tag">Eget gympass</span>}
        </div>
        <p className="type" style={{ color: day.type === "rest" ? "var(--muted)" : TYPE_COLOR[day.type] }}>{DAY_TYPES[day.type].name}</p>
        <p className="muted" style={{ margin: 0 }}>{dayPurpose(day)}</p>
        {[...suggestion.notes, ...suggestion.tips.filter((t) => t !== QUALITY_TIP)].map((n) => (
          <p key={n} className="notice" style={{ marginBottom: 0 }}>{n}</p>
        ))}
        {props.little !== null && (
          <div className="chips" style={{ marginTop: 12 }}>
            <button className="chip" aria-pressed={props.little} onClick={() => props.setLittle(!props.little)}>
              {props.little ? "✓ " : ""}Jag spelade lite eller inte alls
            </button>
          </div>
        )}
        {day.type === "rest" && (
          <button className="btn glass" style={{ marginTop: 14 }} onClick={props.onAddGym}>
            + Gympass den här dagen
          </button>
        )}
      </section>

      {day.session && (
        <>
          <h3>
            <span>
              Hur mår du? <Optional />
            </span>
          </h3>
          <div className="glass card" style={{ display: "grid", gap: 12 }}>
            {(
              [
                ["sleep", "Sömn", "1 = dåligt, 5 = bra"],
                ["energy", "Energi", "1 = tom, 5 = pigg"],
                ["soreness", "Ömhet", "1 = inte öm, 5 = mycket öm"],
              ] as const
            ).map(([k, label, hint]) => (
              <div key={k}>
                <span style={{ fontWeight: 600 }}>{label}</span> <span className="small faint">{hint}</span>
                <div className="scale">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      aria-pressed={props.wellness[k] === n}
                      onClick={() => props.setWellness({ ...props.wellness, [k]: props.wellness[k] === n ? undefined : n })}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>
            ))}
            <p className="small faint" style={{ margin: 0 }}>Privat. Delas aldrig, inte heller med tränaren.</p>
          </div>
</>
      )}

      {items.length > 0 && <h3>
        <span>{day.type === "match" ? "Uppvärmning" : day.type === "recovery" ? "Om du vill" : "Dagens pass"}</span>
        <span className="small muted" style={{ fontFamily: "Inter", textTransform: "none", letterSpacing: 0 }}>ca {suggestion.minutes} min</span>
      </h3>}
      <div className="list">
        {items.map((p, i) => {
          const e = getExercise(p.slug)!;
          return (
            <div key={i} className="glass row">
              <button className="grow" style={{ textAlign: "left", background: "none", border: 0, padding: 0, cursor: "pointer" }} onClick={() => props.onInfo(p.slug)}>
                <b>{e.name}</b>
                <span className="small muted">{describePrescription(p, e.perSide)}</span>
              </button>
              {p.superset && <span className="tag">Superset {p.superset}</span>}
              {p.source === "fokus" && <span className="tag focus">Fokus</span>}
              {p.source !== "bas" && p.source !== "fokus" && <span className="tag block">{PREVENTION_BLOCKS.find((b) => b.key === p.source)?.name}</span>}
              <button className="btn glass sm" onClick={() => props.onSwap(i)}>Byt</button>
            </div>
          );
        })}
      </div>

      {day.session && (
        <>
          <h3>
            <span>
              Skadeförebyggande <Optional />
            </span>
          </h3>
          <div className="chips">
            {PREVENTION_BLOCKS.map((b) => {
              const on = props.blocks.includes(b.key);
              return (
                <button
                  key={b.key}
                  className="chip"
                  aria-pressed={on}
                  onClick={() => props.setBlocks(on ? props.blocks.filter((x) => x !== b.key) : [...props.blocks, b.key])}
                >
                  {on ? "✓ " : "+ "}
                  {b.name}
                </button>
              );
            })}
          </div>
          <button className="btn red lg" style={{ marginTop: 20 }} onClick={props.onStart}>
            Starta passet
          </button>
        </>
      )}
    </>
  );
}

// ------------------------------------------------------------------ Kalender
function Calendar(props: {
  weeks: MdDay[];
  scenario: Scenario;
  setScenario: (s: Scenario) => void;
  onPick: (d: string) => void;
  onAddMatch: (m: MatchInput) => void;
  onAddField: (f: FieldInput) => void;
}) {
  const [form, setForm] = useState<"match" | "field" | "gym" | null>(null);
  const [date, setDate] = useState(addDays(TODAY, 3));
  const [opp, setOpp] = useState("");
  const [intensity, setIntensity] = useState<FieldInput["intensity"]>("normal");
  return (
    <>
      <h2 className="page">Kalender</h2>
      {[0, 1, 2].map((wk) => {
        const days = props.weeks.slice(7 + wk * 7, 14 + wk * 7);
        return (
          <section key={wk} className="glass" style={{ padding: "12px 10px", marginBottom: 12 }}>
            <p className="small faint" style={{ margin: "0 6px 6px", fontWeight: 600 }}>
              {wk === 0 ? "Den här veckan" : wk === 1 ? "Nästa vecka" : `Vecka ${formatDate(days[0].date)}`}
            </p>
            <WeekStrip week={days} selected={TODAY} onPick={props.onPick} />
            <div className="list" style={{ marginTop: 8 }}>
              {days
                .filter((d) => d.opponents.length || d.plannedGym)
                .map((d) => (
                  <div key={d.date} className="small muted" style={{ padding: "0 6px" }}>
                    <b style={{ color: "var(--text)", display: "inline" }}>{WD[props.weeks.indexOf(d) % 7]}</b>{" "}
                    {d.opponents.length ? d.opponents.join(" · ") : ""}
                    {d.opponents.length && d.plannedGym ? " · " : ""}
                    {d.plannedGym ? "Eget gympass" : ""}
                  </div>
                ))}
            </div>
          </section>
        );
      })}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
        <button className="btn red" onClick={() => setForm("match")}>+ Match</button>
        <button className="btn glass" onClick={() => setForm("field")}>+ Planträning</button>
        <button className="btn glass" style={{ gridColumn: "1 / -1" }} onClick={() => setForm("gym")}>+ Eget gympass</button>
      </div>
      {form && (
        <form
          className="glass card"
          style={{ marginTop: 12 }}
          onSubmit={(e) => {
            e.preventDefault();
            if (form === "match") {
              if (!opp.trim()) return;
              props.onAddMatch({ date, opponent: opp.trim() });
            } else props.onAddField(form === "gym" ? { date, kind: "gym" } : { date, intensity, kind: "team" });
            setForm(null);
            setOpp("");
          }}
        >
          <div className="field">
            <label htmlFor="d">Datum</label>
            <input id="d" className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          {form === "match" ? (
            <div className="field">
              <label htmlFor="o">Motstånd</label>
              <input id="o" className="input" placeholder="Vilket lag möter ni?" value={opp} onChange={(e) => setOpp(e.target.value)} />
            </div>
          ) : form === "gym" ? null : (
            <div className="field">
              <label>Hur tuff?</label>
              <div className="chips">
                {(["light", "normal", "hard"] as const).map((k) => (
                  <button type="button" key={k} className="chip" aria-pressed={intensity === k} onClick={() => setIntensity(k)}>
                    {k === "light" ? "Lätt" : k === "normal" ? "Normal" : "Tuff"}
                  </button>
                ))}
              </div>
            </div>
          )}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
            <button className="btn red" type="submit">Spara</button>
            <button className="btn glass" type="button" onClick={() => setForm(null)}>Avbryt</button>
          </div>
        </form>
      )}
    </>
  );
}

// ------------------------------------------------------------------ Logga
function Workout(props: {
  workout: { date: string; label: string; type: DayType; items: Prescription[]; sets: LoggedSet[][] } | null;
  online: boolean;
  setOnline: (v: boolean) => void;
  queue: number;
  onSet: (i: number, j: number, s: LoggedSet) => void;
  onInfo: (slug: string) => void;
  onFinish: () => void;
  onToday: () => void;
}) {
  const wo = props.workout;
  if (!wo) {
    return (
      <>
        <h2 className="page">Passet</h2>
        <div className="glass card" style={{ textAlign: "center" }}>
          <p style={{ fontWeight: 600 }}>Inget pass pågår</p>
          <button className="btn red" onClick={props.onToday}>Till dagens pass</button>
        </div>
      </>
    );
  }
  const total = wo.sets.flat().length;
  const ticked = wo.sets.flat().filter((s) => s.done).length;
  return (
    <>
      <div className="status">
        <span>
          {ticked} av {total} set
        </span>
        {props.online ? (
          <span className="ok">✓ Sparat</span>
        ) : (
          <span className="warn">{props.queue} set sparas när nätet är tillbaka</span>
        )}
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <span className="md" style={{ ["--c" as string]: TYPE_COLOR[wo.type], height: 40, minWidth: 84, fontSize: 24, borderRadius: 12 }}>{wo.label || "–"}</span>
        <h2 className="page" style={{ margin: 0, fontSize: 30 }}>{DAY_TYPES[wo.type].name}</h2>
      </div>
      <Progress2 done={ticked} total={total} />
      <ul className="small muted" style={{ margin: "10px 0 16px", paddingLeft: 18, display: "grid", gap: 2 }}>
        <li>Bocka av varje set med ✓ – det sparas direkt.</li>
        <li>{QUALITY_TIP}</li>
        <li>Du kan lämna sidan. Passet fortsätter och syns på Hem.</li>
      </ul>
      <div className="list" style={{ gap: 12 }}>
        {wo.items.map((p, i) => {
          const e = getExercise(p.slug)!;
          const d = wo.sets[i].filter((x) => x.done).length;
          const complete = d === wo.sets[i].length;
          const current = i === wo.sets.findIndex((row) => row.some((x) => !x.done));
          return (
            <section key={i} className="glass card" style={{ borderColor: complete ? "rgb(159 240 196/.45)" : current ? "rgb(255 51 70/.6)" : undefined }}>
              <div style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
                <span className={complete ? "num done" : current ? "num now" : "num"}>{complete ? "✓" : i + 1}</span>
                <button style={{ background: "none", border: 0, padding: 0, textAlign: "left", cursor: "pointer", flex: 1 }} onClick={() => props.onInfo(p.slug)}>
                  <b style={{ fontSize: 17 }}>{e.name}</b>
                  <span className="small muted" style={{ display: "block" }}>{describePrescription(p, e.perSide)}</span>
                </button>
                <span className="small" style={{ fontWeight: 700, color: complete ? "#9ff0c4" : "var(--muted)", paddingTop: 4 }}>
                  {d}/{wo.sets[i].length}
                </span>
              </div>
              <div className="labels">
                <span>Set</span>
                <span>{e.loadable ? "Vikt kg" : "—"}</span>
                <span>{e.unit === "reps" ? "Reps" : e.unit === "sek" ? "Sek" : "Min"}</span>
                <span>Klart</span>
              </div>
              {wo.sets[i].map((s, j) => (
                <div key={j}>
                  <div className="set">
                    <span className="n">{j + 1}</span>
                    <input
                      inputMode="decimal"
                      aria-label={`Vikt set ${j + 1}`}
                      placeholder={e.loadable ? "kg" : "–"}
                      disabled={!e.loadable}
                      value={s.kg}
                      onChange={(ev) => props.onSet(i, j, { ...s, kg: ev.target.value })}
                    />
                    <input
                      inputMode="numeric"
                      aria-label={`Reps set ${j + 1}`}
                      placeholder={p.reps.replace(/ (s|min)$/, "")}
                      value={s.reps}
                      onChange={(ev) => props.onSet(i, j, { ...s, reps: ev.target.value })}
                    />
                    <button
                      className="check"
                      aria-pressed={s.done}
                      aria-label={`Set ${j + 1} klart`}
                      onClick={() => props.onSet(i, j, { ...s, done: !s.done, reps: s.reps || p.reps.split(/[–\s]/)[0] })}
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
            </section>
          );
        })}
      </div>
      <button className="btn red lg" style={{ marginTop: 20 }} onClick={props.onFinish}>
        Avsluta passet
      </button>
    </>
  );
}

// ------------------------------------------------------------------ Utveckling
const HISTORY = (() => {
  // Exempel: bästa set i knäböj de senaste åtta veckorna och pass per vecka.
  const squat = [52.5, 55, 55, 57.5, 60, 60, 62.5, 65];
  const perWeek = [2, 3, 2, 3, 1, 3, 2, 3];
  const perMd: Record<string, number> = { "MD+1": 8, "MD+2": 7, "MD-2": 7, "MD-1": 6, Extra: 2, UTV: 3 };
  return { squat, perWeek, perMd };
})();

function Progress({ done }: { done: { label: string; type: DayType }[] }) {
  const perMd = { ...HISTORY.perMd };
  for (const d of done) perMd[d.label] = (perMd[d.label] ?? 0) + 1;
  const mdRows = Object.entries(perMd).sort((a, b) => mdSortKey(a[0]) - mdSortKey(b[0]));
  const maxMd = Math.max(...mdRows.map((r) => r[1]));
  const perWeek = [...HISTORY.perWeek.slice(0, -1), HISTORY.perWeek.at(-1)! + done.length];
  const s = HISTORY.squat;
  const lo = Math.min(...s) - 5;
  const hi = Math.max(...s) + 5;
  const pts = s.map((v, i) => [10 + (i * 300) / (s.length - 1), 150 - ((v - lo) / (hi - lo)) * 130]);
  return (
    <>
      <h2 className="page">Utveckling</h2>
      <section className="glass card">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
          <b>Knäböj med skivstång</b>
          <span className="small muted">bästa set per vecka</span>
        </div>
        <p style={{ font: "800 40px/1 'Barlow Condensed'", margin: "8px 0 0" }}>
          {s.at(-1)} kg <span className="small" style={{ color: "#9ff0c4", fontFamily: "Inter" }}>+{s.at(-1)! - s[0]} kg på 8 veckor</span>
        </p>
        <div className="fig" style={{ height: 160 }}>
          <svg viewBox="0 0 320 160" preserveAspectRatio="none" aria-label="Graf över bästa set">
            <polyline points={pts.map((p) => p.join(",")).join(" ")} fill="none" stroke="#ff3346" strokeWidth="3" vectorEffect="non-scaling-stroke" />
            {pts.map(([x, y], i) => (
              <circle key={i} cx={x} cy={y} r="4" fill="#ff3346" />
            ))}
          </svg>
        </div>
        <p className="small faint" style={{ margin: 0 }}>5 reps, 2 reps kvar</p>
      </section>

      <h3>Pass per vecka</h3>
      <section className="glass card bars">
        {perWeek.map((n, i) => (
          <div className="bar" key={i}>
            <span className="faint">{i === perWeek.length - 1 ? "Nu" : `v −${perWeek.length - 1 - i}`}</span>
            <span>
              <i style={{ width: `${(n / 4) * 100}%` }} />
            </span>
            <span>{n}</span>
          </div>
        ))}
      </section>

      <h3>Pass per MD-dag</h3>
      <section className="glass card bars">
        {mdRows.map(([label, n]) => (
          <div className="bar" key={label}>
            <span className="faint">{label}</span>
            <span>
              <i style={{ width: `${(n / maxMd) * 100}%`, ["--c" as string]: "#ff8a3d" }} />
            </span>
            <span>{n}</span>
          </div>
        ))}
      </section>
    </>
  );
}

// ------------------------------------------------------------------ Övningsbank
function Bank({ equipment, onInfo }: { equipment: Equipment; onInfo: (slug: string) => void }) {
  const [cat, setCat] = useState<string>("alla");
  const [q, setQ] = useState("");
  const list = EXERCISES.filter((e) => (cat === "alla" || e.category === cat) && e.name.toLowerCase().includes(q.toLowerCase()));
  return (
    <>
      <h2 className="page">Övningar</h2>
      <input className="input" placeholder="Sök övning" value={q} onChange={(e) => setQ(e.target.value)} style={{ marginBottom: 12 }} />
      <div className="chips" style={{ marginBottom: 14 }}>
        {["alla", ...CATEGORY_ORDER].map((c) => (
          <button key={c} className="chip" aria-pressed={cat === c} onClick={() => setCat(c)}>
            {c === "alla" ? "Alla" : CATEGORY_LABEL[c as keyof typeof CATEGORY_LABEL]}
          </button>
        ))}
      </div>
      <Three
        items={list}
        render={(e) => (
          <button key={e.slug} className="glass row" style={{ textAlign: "left", cursor: "pointer", width: "100%" }} onClick={() => onInfo(e.slug)}>
            <span className="grow">
              <b>{e.name}</b>
              <span className="small muted">
                {CATEGORY_LABEL[e.category]} · {EQUIPMENT_LABEL[e.needs]}
              </span>
            </span>
            {e.needs === "gym" && equipment !== "gym" && <span className="tag">Gym</span>}
          </button>
        )}
      />
      <h3>Skadeförebyggande block</h3>
      <Three
        items={PREVENTION_BLOCKS}
        render={(b) => (
          <details key={b.key} className="glass card">
            <summary style={{ cursor: "pointer", fontWeight: 600 }}>
              {b.name} <span className="small muted">· {b.aim}</span>
            </summary>
            <p className="small muted">{b.dose}</p>
            <ul className="small">
              {b.items.map((i) => (
                <li key={i.slug}>
                  {getExercise(i.slug)?.name} – {i.sets} × {i.reps}
                </li>
              ))}
            </ul>
            <p className="small faint">Källor: {b.sources.map((s) => s.split(".")[0] + " m.fl.").join(" · ")}</p>
          </details>
        )}
      />
    </>
  );
}

// ------------------------------------------------------------------ Profil (kom igång)
function ProfileView({ profile, setProfile, onCoach }: { profile: Profile; setProfile: (p: Profile) => void; onCoach: () => void }) {
  const set = <K extends keyof Profile>(k: K, v: Profile[K]) => setProfile({ ...profile, [k]: v });
  const toggleComplement = (f: FocusKey) => {
    if (f === profile.main) return;
    const has = profile.complements.includes(f);
    if (!has && profile.complements.length >= 3) return;
    set("complements", has ? profile.complements.filter((c) => c !== f) : [...profile.complements, f]);
  };
  return (
    <>
      <h2 className="page">Profil</h2>
      <div className="field">
        <label htmlFor="n">Namn</label>
        <input id="n" className="input" value={profile.name} placeholder="Förnamn eller smeknamn" onChange={(e) => set("name", e.target.value)} />
      </div>
      <div className="field">
        <label>Position</label>
        <div className="chips">
          {POSITIONS.map((p) => (
            <button key={p.code} className="chip" aria-pressed={profile.position === p.code} onClick={() => set("position", p.code)}>
              {p.name}
            </button>
          ))}
        </div>
      </div>
      <div className="field">
        <label>Vana av styrketräning</label>
        <div className="chips">
          {EXPERIENCE.map((x) => (
            <button key={x.key} className="chip" aria-pressed={profile.experience === x.key} onClick={() => set("experience", x.key)}>
              {x.name}
            </button>
          ))}
        </div>
      </div>
      <div className="field">
        <label>Utrustning</label>
        <div className="chips">
          {(["gym", "hemma", "kroppsvikt"] as const).map((k) => (
            <button key={k} className="chip" aria-pressed={profile.equipment === k} onClick={() => set("equipment", k)}>
              {EQUIPMENT_LABEL[k]}
            </button>
          ))}
        </div>
      </div>
      <div className="field">
        <label>Huvudfokus</label>
        <div className="chips">
          {FOCUS_KEYS.map((f) => (
            <button
              key={f}
              className="chip"
              aria-pressed={profile.main === f}
              onClick={() => setProfile({ ...profile, main: f, complements: profile.complements.filter((c) => c !== f) })}
            >
              {FOCUS[f].name}
            </button>
          ))}
        </div>
      </div>
      <div className="field">
        <label>
          Kompletterande fokus <span className="opt">högst tre</span>
        </label>
        <div className="chips">
          {FOCUS_KEYS.filter((f) => f !== profile.main).map((f) => (
            <button key={f} className="chip" aria-pressed={profile.complements.includes(f)} onClick={() => toggleComplement(f)}>
              {FOCUS[f].name}
            </button>
          ))}
        </div>
      </div>
      <h3>Mina lag</h3>
      <div className="glass card">
        <b>F15 Testlaget</b>
        <p className="small muted" style={{ margin: "4px 0 10px" }}>Du delar: antal pass per vecka och fokus. Mående och anteckningar delas aldrig.</p>
        <button className="btn glass sm" onClick={onCoach}>Se vad tränaren ser</button>
      </div>
      <h3>Dina data</h3>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
        <button className="btn glass">Ladda ner</button>
        <button className="btn glass" style={{ color: "#ff8592" }}>Radera konto</button>
      </div>
    </>
  );
}

// ------------------------------------------------------------------ Tränare
function Coach({ profile, done, children }: { profile: Profile; done: number; children?: ReactNode }) {
  const rows = [
    { name: profile.name, sessions: 3 + done, focus: [profile.main, ...profile.complements] as FocusKey[] },
    { name: "Vera", sessions: 2, focus: ["underkropp", "rorlighet"] as FocusKey[] },
    { name: "Sam", sessions: null, focus: null },
  ];
  return (
    <>
      <h2 className="page">F15 Testlaget</h2>
      <p className="notice">Så här ser tränaren gruppen. Bara det spelaren valt att dela syns.</p>
      <div className="list" style={{ marginTop: 12 }}>
        {rows.map((r) => (
          <div key={r.name} className="glass card">
            <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
              <b>{r.name}</b>
              <span className="small muted">{r.sessions === null ? "Delar inte pass" : `${r.sessions} pass den här veckan`}</span>
            </div>
            <div className="chips" style={{ marginTop: 8 }}>
              {r.focus ? (
                r.focus.map((f, i) => (
                  <span key={f} className={i === 0 ? "tag focus" : "tag"}>
                    {FOCUS[f].name}
                  </span>
                ))
              ) : (
                <span className="small faint">Delar inte fokus</span>
              )}
            </div>
          </div>
        ))}
      </div>
      {children}
    </>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
