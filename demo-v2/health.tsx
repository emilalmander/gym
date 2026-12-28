// Demo 2: Hälsokollen, skadeuppföljning, rehab och matchcykeln på startsidan.
// Önskemål från genomgången 27 december. Allt ligger i minnet.
import { useState, type ReactNode } from "react";
import { addDays, daysBetween, formatDate, todayISO } from "@/lib/dates";
import { DAY_TYPES, type MdDay } from "@/lib/md";

const TODAY = todayISO();
const WD = ["Sön", "Mån", "Tis", "Ons", "Tor", "Fre", "Lör"];
const wd = (d: string) => WD[new Date(`${d}T00:00:00Z`).getUTCDay()];

// ------------------------------------------------------------------ Hälsokollen
export type HealthEntry = { sleep: number; energy: number; recovery: number; pain: number; comment?: string };
export type HealthLog = Record<string, HealthEntry>;

export const HEALTH_Q: { key: keyof Omit<HealthEntry, "comment">; short: string; q: string; labels: string[]; good: "high" | "low" }[] = [
  { key: "sleep", short: "Sömn", q: "Hur har du sovit?", labels: ["Mycket dåligt", "Dåligt", "Okej", "Bra", "Mycket bra"], good: "high" },
  { key: "energy", short: "Energi", q: "Hur är din energinivå idag?", labels: ["Mycket låg", "Låg", "Okej", "Hög", "Mycket hög"], good: "high" },
  { key: "recovery", short: "Återhämtning", q: "Hur återhämtad känner du dig idag?", labels: ["Inte alls återhämtad", "Lite återhämtad", "Delvis återhämtad", "Mestadels återhämtad", "Helt återhämtad"], good: "high" },
  { key: "pain", short: "Besvär", q: "Hur mycket besvär har du i kroppen idag?", labels: ["Inga besvär", "Små besvär", "Måttliga besvär", "Stora besvär", "Mycket stora besvär"], good: "low" },
];

/** Exempelhistorik: de senaste två veckorna, med några dagar som inte fylldes i. */
export function seedHealth(): HealthLog {
  const out: HealthLog = {};
  const skip = [2, 6, 7, 11];
  for (let i = 13; i >= 1; i--) {
    if (skip.includes(i)) continue;
    const d = addDays(TODAY, -i);
    const k = (i * 7) % 5;
    out[d] = { sleep: [4, 3, 4, 5, 3][k], energy: [4, 3, 3, 4, 2][k], recovery: [4, 3, 4, 4, 2][k], pain: i === 4 ? 3 : [1, 1, 2, 1, 1][k], ...(i === 4 ? { comment: "Stel i ljumsken efter matchen." } : {}) };
  }
  return out;
}

/** Tone för en siffra: grön = bra, gul = mitt emellan, röd = dåligt. */
function tone(v: number, good: "high" | "low") {
  const g = good === "high" ? v : 6 - v;
  return g >= 4 ? "#9ff0c4" : g === 3 ? "#ffc247" : "#ff8592";
}

export function HealthCard({ entry, onOpen }: { entry?: HealthEntry; onOpen: () => void }) {
  return (
    <section className="glass card hcard">
      <div className="hhead">
        <span className="grow">
          <b>Hälsokollen</b>
          <span className="small muted">{entry ? "Ifylld idag. Passet tar hänsyn till svaren." : "Fyra snabba frågor om dagsformen"}</span>
        </span>
        <button className={entry ? "btn glass sm" : "btn red sm"} onClick={onOpen}>{entry ? "Ändra" : "Fyll i"}</button>
      </div>
      {entry && (
        <div className="hvals">
          {HEALTH_Q.map((q) => (
            <span key={q.key}>
              <b style={{ color: tone(entry[q.key], q.good) }}>{entry[q.key]}</b>
              <span>{q.short}</span>
            </span>
          ))}
        </div>
      )}
      {entry?.comment && <p className="small muted" style={{ margin: "8px 0 0" }}>”{entry.comment}”</p>}
    </section>
  );
}

export function HealthForm({ value, onSave, onSkip }: { value?: HealthEntry; onSave: (e: HealthEntry) => void; onSkip: () => void }) {
  const [v, setV] = useState<Partial<HealthEntry>>(value ?? {});
  const complete = HEALTH_Q.every((q) => v[q.key]);
  return (
    <>
      <div style={{ display: "grid", gap: 16 }}>
        {HEALTH_Q.map((q, n) => (
          <div key={q.key}>
            <p style={{ margin: "0 0 2px", fontWeight: 700 }}>
              <span className="faint">{"ABCD"[n]}.</span> {q.short}
            </p>
            <p className="small muted" style={{ margin: "0 0 6px" }}>{q.q}</p>
            <div className="scale">
              {[1, 2, 3, 4, 5].map((x) => (
                <button key={x} aria-pressed={v[q.key] === x} aria-label={`${x}, ${q.labels[x - 1]}`} onClick={() => setV({ ...v, [q.key]: x })}>
                  {x}
                </button>
              ))}
            </div>
            <div className="scalelbl">
              <span>{q.labels[0]}</span>
              {v[q.key] ? <b>{q.labels[v[q.key]! - 1]}</b> : <span />}
              <span>{q.labels[4]}</span>
            </div>
            {q.key === "pain" && (v.pain ?? 0) >= 2 && (
              <div className="field" style={{ margin: "10px 0 0" }}>
                <label htmlFor="hc-c">
                  Beskriv kort dina besvär <span className="opt">frivilligt</span>
                </label>
                <textarea id="hc-c" className="input" style={{ height: 64, padding: 10 }} maxLength={200} value={v.comment ?? ""} placeholder="T.ex. öm i höger knä efter matchen" onChange={(e) => setV({ ...v, comment: e.target.value })} />
              </div>
            )}
          </div>
        ))}
        <p className="small faint" style={{ margin: 0 }}>Svaren är dina. De delas inte med tränaren.</p>
      </div>
      <button className="btn red lg" style={{ marginTop: 16, width: "100%" }} disabled={!complete} onClick={() => onSave({ ...(v as HealthEntry), comment: (v.pain ?? 0) >= 2 && v.comment?.trim() ? v.comment.trim() : undefined })}>
        {complete ? "Spara" : `Svara på ${HEALTH_Q.filter((q) => !v[q.key]).length} till`}
      </button>
      <button className="more" style={{ display: "block", margin: "8px auto 0" }} onClick={onSkip}>Hoppa över idag</button>
    </>
  );
}

export function HealthHistory({ log }: { log: HealthLog }) {
  const days = Array.from({ length: 14 }, (_, i) => addDays(TODAY, i - 13));
  const filled = days.filter((d) => log[d]).length;
  const comments = days.filter((d) => log[d]?.comment).reverse();
  return (
    <section className="glass card">
      <p className="small muted" style={{ margin: "0 0 10px" }}>Ifylld {filled} av 14 dagar. Streck = inte ifylld, inte samma sak som en etta.</p>
      {HEALTH_Q.map((q) => (
        <div key={q.key} className="hrow">
          <span className="small">{q.short}</span>
          <div className="hbars">
            {days.map((d) => {
              const e = log[d];
              return e ? (
                <i key={d} title={`${formatDate(d)}: ${e[q.key]} (${q.labels[e[q.key] - 1]})`} style={{ height: `${e[q.key] * 20}%`, background: tone(e[q.key], q.good) }} />
              ) : (
                <i key={d} className="miss" title={`${formatDate(d)}: inte ifylld`} />
              );
            })}
          </div>
        </div>
      ))}
      <div className="hrow axis">
        <span />
        <div className="small faint" style={{ display: "flex", justifyContent: "space-between" }}>
          <span>{formatDate(days[0])}</span>
          <span>Idag</span>
        </div>
      </div>
      {comments.length > 0 && (
        <div style={{ marginTop: 10, display: "grid", gap: 4 }}>
          {comments.map((d) => (
            <p key={d} className="small muted" style={{ margin: 0 }}>
              <b style={{ color: "var(--text)" }}>{formatDate(d, { weekday: "short", day: "numeric", month: "short" })}:</b> {log[d].comment}
            </p>
          ))}
        </div>
      )}
    </section>
  );
}

// ------------------------------------------------------------------ Skadeuppföljning
export type PainLog = { pain: number; comment?: string; retro?: boolean };
export type Injury = { id: string; name: string; since: string; reminder: string; archived: boolean; logs: Record<string, PainLog> };

export function seedInjuries(): Injury[] {
  const logs: Record<string, PainLog> = {};
  const vals = [6, 6, 5, 5, null, 4, 4, 3, null, 3, 3, 2, null];
  vals.forEach((v, i) => {
    if (v !== null) logs[addDays(TODAY, i - 13)] = { pain: v, ...(i === 4 + 1 ? { retro: true } : {}) };
  });
  return [{ id: "i1", name: "Höger knä", since: addDays(TODAY, -13), reminder: "19:00", archived: false, logs }];
}

function PainScale({ value, onPick }: { value: number | null; onPick: (n: number) => void }) {
  return (
    <div className="pain">
      {Array.from({ length: 11 }, (_, n) => (
        <button key={n} aria-pressed={value === n} aria-label={`Smärta ${n}`} style={{ ["--c" as string]: n <= 3 ? "#9ff0c4" : n <= 6 ? "#ffc247" : "#ff5a5f" }} onClick={() => onPick(n)}>
          {n}
        </button>
      ))}
      <span className="small faint">0 = ingen smärta</span>
      <span className="small faint" style={{ textAlign: "right" }}>10 = värsta tänkbara</span>
    </div>
  );
}

function PainChart({ logs, since }: { logs: Record<string, PainLog>; since: string }) {
  const n = Math.min(21, Math.max(7, daysBetween(since, TODAY) + 1));
  const days = Array.from({ length: n }, (_, i) => addDays(TODAY, i - n + 1));
  return (
    <div>
      <div className="pchart" role="img" aria-label="Smärta per dag">
        {days.map((d) => {
          const l = logs[d];
          return (
            <span key={d} title={l ? `${formatDate(d)}: ${l.pain}${l.retro ? " (i efterhand)" : ""}` : `${formatDate(d)}: inte loggad`}>
              {l ? <i className={l.retro ? "retro" : undefined} style={{ height: `${Math.max(4, l.pain * 10)}%`, background: l.pain <= 3 ? "#9ff0c4" : l.pain <= 6 ? "#ffc247" : "#ff5a5f" }} /> : <em>–</em>}
            </span>
          );
        })}
      </div>
      <div className="small faint" style={{ display: "flex", justifyContent: "space-between", marginTop: 4 }}>
        <span>{formatDate(days[0])}</span>
        <span>Idag</span>
      </div>
      <p className="small faint" style={{ margin: "2px 0 0" }}>Randig stapel = loggad i efterhand. Streck = inte loggad.</p>
    </div>
  );
}

function InjuryCard({ inj, onLog, onReminder, onArchive }: { inj: Injury; onLog: (date: string, l: PainLog) => void; onReminder: (t: string) => void; onArchive: () => void }) {
  const yesterday = addDays(TODAY, -1);
  const missedYesterday = !inj.logs[yesterday] && inj.since <= yesterday;
  const [target, setTarget] = useState<"today" | "yesterday">("today");
  const date = target === "today" ? TODAY : yesterday;
  const saved = inj.logs[date];
  const [pick, setPick] = useState<number | null>(saved?.pain ?? null);
  const [comment, setComment] = useState(saved?.comment ?? "");
  const switchTo = (t: "today" | "yesterday") => {
    setTarget(t);
    const l = inj.logs[t === "today" ? TODAY : yesterday];
    setPick(l?.pain ?? null);
    setComment(l?.comment ?? "");
  };
  const last = Object.keys(inj.logs).sort().at(-1);
  return (
    <section className="glass card injury">
      <div className="hhead">
        <span className="grow">
          <b style={{ fontSize: 18 }}>{inj.name}</b>
          <span className="small muted">
            Sedan {formatDate(inj.since, { day: "numeric", month: "short" })} · {inj.logs[TODAY] ? `idag: ${inj.logs[TODAY].pain} av 10` : "inte loggad idag"}
          </span>
        </span>
        {last && <span className="bigpain" style={{ color: inj.logs[last].pain <= 3 ? "#9ff0c4" : inj.logs[last].pain <= 6 ? "#ffc247" : "#ff5a5f" }}>{inj.logs[last].pain}</span>}
      </div>
      {missedYesterday && (
        <div className="seg" style={{ margin: "12px 0 0" }}>
          <button aria-pressed={target === "today"} onClick={() => switchTo("today")}>Idag</button>
          <button aria-pressed={target === "yesterday"} onClick={() => switchTo("yesterday")}>Igår (missad)</button>
        </div>
      )}
      <p style={{ margin: "12px 0 6px", fontWeight: 700 }}>Hur ont gör det {target === "today" ? "idag" : "igår"}?</p>
      <PainScale value={pick} onPick={setPick} />
      <input className="input" style={{ marginTop: 10 }} placeholder="Kort kommentar (frivilligt)" maxLength={140} value={comment} onChange={(e) => setComment(e.target.value)} />
      {target === "yesterday" && <p className="small warn" style={{ margin: "6px 0 0" }}>Sparas som loggad i efterhand.</p>}
      <button className="btn red" style={{ width: "100%", marginTop: 10 }} disabled={pick === null} onClick={() => pick !== null && onLog(date, { pain: pick, comment: comment.trim() || undefined, retro: target === "yesterday" })}>
        {pick === null ? "Välj ett värde 0–10" : saved ? "Uppdatera" : "Spara"}
      </button>
      <div style={{ marginTop: 14 }}>
        <PainChart logs={inj.logs} since={inj.since} />
      </div>
      <div className="injfoot">
        <label className="small muted" style={{ display: "flex", alignItems: "center", gap: 8 }}>
          Påminnelse
          <input type="time" className="input" style={{ height: 38, width: 110, padding: "0 8px" }} value={inj.reminder} onChange={(e) => onReminder(e.target.value)} />
        </label>
        <button className="more" onClick={onArchive}>Avsluta uppföljningen</button>
      </div>
    </section>
  );
}

export function InjuryScreen({ injuries, setInjuries, say, openSheet, closeSheet }: { injuries: Injury[]; setInjuries: (i: Injury[]) => void; say: (t: string, undo?: () => void) => void; openSheet: (title: string, body: ReactNode) => void; closeSheet: () => void }) {
  const active = injuries.filter((i) => !i.archived);
  const archived = injuries.filter((i) => i.archived);
  const update = (id: string, f: (i: Injury) => Injury) => setInjuries(injuries.map((i) => (i.id === id ? f(i) : i)));
  const add = () =>
    openSheet(
      "Ny skada eller överbelastning",
      <NewInjury
        onSave={(name, reminder) => {
          setInjuries([...injuries, { id: `i${Date.now()}`, name, since: TODAY, reminder, archived: false, logs: {} }]);
          closeSheet();
          say(`Uppföljning av ${name.toLowerCase()} startad. Påminnelse kl. ${reminder}.`);
        }}
      />,
    );
  return (
    <>
      <p className="muted" style={{ marginTop: 0 }}>Följ en skada i taget eller flera samtidigt. Logga smärtan en gång om dagen, så ser du om det blir bättre. Det här är skilt från Hälsokollen.</p>
      {active.length === 0 && (
        <div className="empty glass">
          <span className="empty-ico" aria-hidden>+</span>
          <b>Inga skador att följa upp</b>
          <p className="small muted">Har du ont någonstans kan du starta en uppföljning och logga smärtan 0–10 varje dag.</p>
          <button className="btn red" onClick={add}>+ Följ upp en skada</button>
        </div>
      )}
      <div className="list">
        {active.map((inj) => (
          <InjuryCard
            key={inj.id + Object.keys(inj.logs).length}
            inj={inj}
            onLog={(date, l) => {
              update(inj.id, (i) => ({ ...i, logs: { ...i.logs, [date]: l } }));
              say(l.retro ? `Gårdagens värde sparat (i efterhand): ${l.pain}.` : `Sparat: ${l.pain} av 10.`);
            }}
            onReminder={(t) => update(inj.id, (i) => ({ ...i, reminder: t }))}
            onArchive={() => {
              const prev = injuries;
              update(inj.id, (i) => ({ ...i, archived: true }));
              say(`${inj.name} är avslutad och arkiverad.`, () => setInjuries(prev));
            }}
          />
        ))}
      </div>
      {active.length > 0 && (
        <button className="btn glass" style={{ width: "100%", marginTop: 12 }} onClick={add}>
          + Följ upp en till skada
        </button>
      )}
      {archived.length > 0 && (
        <>
          <p className="grouplabel">Avslutade</p>
          <div className="group glass">
            {archived.map((i) => (
              <div key={i.id} className="setting">
                <span className="grow">
                  <b>{i.name}</b>
                  <span className="small muted">{Object.keys(i.logs).length} dagar loggade</span>
                </span>
                <button className="btn glass sm" onClick={() => update(i.id, (x) => ({ ...x, archived: false }))}>Återuppta</button>
              </div>
            ))}
          </div>
        </>
      )}
      <p className="small faint" style={{ marginTop: 14 }}>Appen fyller aldrig i ett värde åt dig. En nolla betyder att det inte gör ont, ett streck att du inte loggade.</p>
    </>
  );
}

function NewInjury({ onSave }: { onSave: (name: string, reminder: string) => void }) {
  const [name, setName] = useState("");
  const [rem, setRem] = useState("19:00");
  return (
    <>
      <div className="field">
        <label htmlFor="inj-n">Var gör det ont?</label>
        <input id="inj-n" className="input" placeholder="T.ex. vänster fotled" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} />
      </div>
      <div className="chips" style={{ marginBottom: 14 }}>
        {["Knä", "Fotled", "Axel", "Ljumske", "Baksida lår", "Rygg"].map((x) => (
          <button key={x} className="chip" aria-pressed={name === x} onClick={() => setName(x)}>{x}</button>
        ))}
      </div>
      <div className="field">
        <label htmlFor="inj-r">Påminn mig varje dag kl.</label>
        <input id="inj-r" type="time" className="input" value={rem} onChange={(e) => setRem(e.target.value)} />
        <p className="small muted" style={{ margin: 0 }}>Missar du en dag påminner appen igen nästa dag, och du kan fylla i gårdagen i efterhand.</p>
      </div>
      <button className="btn red lg" style={{ width: "100%" }} disabled={!name.trim()} onClick={() => onSave(name.trim(), rem)}>
        Starta uppföljningen
      </button>
    </>
  );
}

export function InjuryNudge({ injuries, onOpen }: { injuries: Injury[]; onOpen: () => void }) {
  const active = injuries.filter((i) => !i.archived);
  if (!active.length) return null;
  const todo = active.filter((i) => !i.logs[TODAY]);
  return (
    <button className="glass row tap" style={{ marginTop: 10 }} onClick={onOpen}>
      <span className="plus" style={{ background: todo.length ? "rgb(255 194 71/.18)" : "rgb(159 240 196/.15)", color: todo.length ? "var(--amber)" : "#9ff0c4" }}>{todo.length ? "!" : "✓"}</span>
      <span className="grow">
        <span className="eyebrow">Skadeuppföljning</span>
        <b>{todo.length ? `Logga smärtan: ${todo.map((i) => i.name.toLowerCase()).join(", ")}` : `${active.map((i) => i.name).join(", ")}: loggat idag`}</b>
      </span>
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><path d="m9 6 6 6-6 6" /></svg>
    </button>
  );
}

// ------------------------------------------------------------------ Rehab
export type RehabExercise = { name: string; sets: string; reps: string; note: string };
export type RehabProgram = {
  id: string;
  name: string;
  by: "Jag" | "Tränare" | "Fystränare" | "Sjukgymnast";
  days: number[]; // 0 = måndag
  exercises: RehabExercise[];
  share: boolean;
  active: boolean;
  done: Record<string, boolean>;
  notes: Record<string, string>;
};
const DAYS = ["Mån", "Tis", "Ons", "Tor", "Fre", "Lör", "Sön"];
const dow = (d: string) => (new Date(`${d}T00:00:00Z`).getUTCDay() + 6) % 7;

export function seedRehab(): RehabProgram[] {
  const done: Record<string, boolean> = {};
  for (let i = 1; i <= 12; i++) {
    const d = addDays(TODAY, -i);
    if ([0, 2, 4].includes(dow(d)) && i !== 5) done[d] = true;
  }
  return [
    {
      id: "r1",
      name: "Knä – stabilitet",
      by: "Sjukgymnast",
      days: [0, 2, 4],
      exercises: [
        { name: "Enbensböj mot bänk", sets: "3", reps: "10 per ben", note: "Knät pekar över tårna. Långsamt ner." },
        { name: "Spanish squat med band", sets: "3", reps: "30 sek", note: "Bandet bakom knäna, luta dig bakåt." },
        { name: "Balans på ett ben, ögon stängda", sets: "3", reps: "30 sek", note: "" },
      ],
      share: false,
      active: true,
      done,
      notes: {},
    },
  ];
}

export function RehabCard({ programs, onToggle, onOpen, onManage }: { programs: RehabProgram[]; onToggle: (id: string) => void; onOpen: (id: string) => void; onManage: () => void }) {
  const active = programs.filter((p) => p.active);
  if (!active.length) return null;
  const today = active.filter((p) => p.days.includes(dow(TODAY)));
  const other = active.filter((p) => !p.days.includes(dow(TODAY)));
  return (
    <section className="glass card rehab">
      <div className="hhead">
        <span className="grow">
          <b>Rehab</b>
          <span className="small muted">{today.length ? "Separat från styrkepasset" : "Ingen rehab planerad idag"}</span>
        </span>
        <button className="more" style={{ padding: 0 }} onClick={onManage}>Hantera</button>
      </div>
      {today.map((p) => (
        <div key={p.id} className="rehabrow">
          <label className="rcheck">
            <input type="checkbox" checked={Boolean(p.done[TODAY])} onChange={() => onToggle(p.id)} />
            <span className="grow">
              <b>Rehab genomförd idag</b>
              <span className="small muted">{p.name} · {p.exercises.length} övningar</span>
            </span>
          </label>
          <button className="btn glass sm" onClick={() => onOpen(p.id)}>Visa</button>
        </div>
      ))}
      {other.length > 0 && (
        <p className="small faint" style={{ margin: "8px 0 0" }}>
          {other.map((p) => `${p.name}: ${p.days.map((d) => DAYS[d].toLowerCase()).join(", ")}`).join(" · ")}
        </p>
      )}
    </section>
  );
}

export function RehabDetail({ p, onToggle, onNote }: { p: RehabProgram; onToggle: () => void; onNote: (t: string) => void }) {
  const [note, setNote] = useState(p.notes[TODAY] ?? "");
  return (
    <>
      <p className="small muted" style={{ marginTop: 0 }}>Upplagt av {p.by.toLowerCase()} · {p.days.map((d) => DAYS[d]).join(", ")}</p>
      <div className="list">
        {p.exercises.map((e, i) => (
          <div key={i} className="glass row" style={{ alignItems: "flex-start" }}>
            <span className="num">{i + 1}</span>
            <span className="grow">
              <b>{e.name}</b>
              <span className="small muted">{[e.sets && `${e.sets} set`, e.reps].filter(Boolean).join(" × ")}</span>
              {e.note && <span className="small faint" style={{ display: "block", marginTop: 2 }}>{e.note}</span>}
            </span>
          </div>
        ))}
      </div>
      <div className="field" style={{ marginTop: 14 }}>
        <label htmlFor="rn">
          Anteckning för idag <span className="opt">frivilligt</span>
        </label>
        <textarea id="rn" className="input" style={{ height: 64, padding: 10 }} value={note} maxLength={300} placeholder="T.ex. körde 2 set på sista, kändes bra" onChange={(e) => setNote(e.target.value)} onBlur={() => onNote(note)} />
      </div>
      <button
        className={p.done[TODAY] ? "btn glass lg" : "btn red lg"}
        style={{ width: "100%" }}
        onClick={() => {
          onNote(note);
          onToggle();
        }}
      >
        {p.done[TODAY] ? "✓ Genomförd idag – ångra" : "Markera rehab genomförd idag"}
      </button>
    </>
  );
}

export function RehabScreen({ programs, setPrograms, say, openSheet, closeSheet }: { programs: RehabProgram[]; setPrograms: (p: RehabProgram[]) => void; say: (t: string, undo?: () => void) => void; openSheet: (title: string, body: ReactNode) => void; closeSheet: () => void }) {
  const update = (id: string, f: (p: RehabProgram) => RehabProgram) => setPrograms(programs.map((p) => (p.id === id ? f(p) : p)));
  const edit = (p?: RehabProgram) =>
    openSheet(
      p ? "Ändra rehabprogram" : "Nytt rehabprogram",
      <RehabForm
        program={p}
        onSave={(next) => {
          setPrograms(p ? programs.map((x) => (x.id === p.id ? { ...x, ...next } : x)) : [...programs, { ...next, id: `r${Date.now()}`, active: true, done: {}, notes: {}, share: false }]);
          closeSheet();
          say(p ? "Programmet är sparat." : `${next.name} är tillagt. Det syns på Idag de dagar du valt.`);
        }}
      />,
    );
  const active = programs.filter((p) => p.active);
  const ended = programs.filter((p) => !p.active);
  return (
    <>
      <p className="muted" style={{ marginTop: 0 }}>Rehab är skild från styrketräningen. Du kan ha flera program samtidigt, till exempel knä och axel, med egna dagar och övningar.</p>
      {active.length === 0 && (
        <div className="empty glass">
          <span className="empty-ico" aria-hidden>+</span>
          <b>Inget aktivt rehabprogram</b>
          <p className="small muted">Har du fått övningar av sjukgymnast eller fystränare kan du lägga in dem här. De syns då under dagens pass.</p>
          <button className="btn red" onClick={() => edit()}>+ Lägg till program</button>
        </div>
      )}
      <div className="list">
        {active.map((p) => {
          const planned = Array.from({ length: 14 }, (_, i) => addDays(TODAY, -i - 1)).filter((d) => p.days.includes(dow(d)));
          const done = planned.filter((d) => p.done[d]).length;
          return (
            <section key={p.id} className="glass card">
              <div className="hhead">
                <span className="grow">
                  <b style={{ fontSize: 18 }}>{p.name}</b>
                  <span className="small muted">Upplagt av {p.by.toLowerCase()} · {p.exercises.length} övningar</span>
                </span>
                <button className="btn glass sm" onClick={() => edit(p)}>Ändra</button>
              </div>
              <div className="chips" style={{ margin: "10px 0" }}>
                {DAYS.map((d, i) => (
                  <span key={d} className={p.days.includes(i) ? "tag focus" : "tag"} style={p.days.includes(i) ? undefined : { opacity: 0.45 }}>{d}</span>
                ))}
              </div>
              {planned.length > 0 && <p className="small muted" style={{ margin: "0 0 10px" }}>Senaste två veckorna: {done} av {planned.length} planerade dagar genomförda.</p>}
              <label className="setting" style={{ padding: "8px 0" }}>
                <span className="grow">
                  <b>Dela med tränaren</b>
                  <span className="small muted">{p.share ? "Tränaren ser programmet och om du gjort det." : "Bara du ser det här programmet."}</span>
                </span>
                <input
                  type="checkbox"
                  role="switch"
                  checked={p.share}
                  onChange={(e) => {
                    update(p.id, (x) => ({ ...x, share: e.target.checked }));
                    say(e.target.checked ? `${p.name} delas nu med tränaren.` : `${p.name} delas inte längre.`);
                  }}
                />
              </label>
              <button
                className="more"
                style={{ color: "#ff8592" }}
                onClick={() => {
                  const prev = programs;
                  update(p.id, (x) => ({ ...x, active: false }));
                  say(`${p.name} är avslutat.`, () => setPrograms(prev));
                }}
              >
                Avsluta programmet
              </button>
            </section>
          );
        })}
      </div>
      {active.length > 0 && (
        <button className="btn glass" style={{ width: "100%", marginTop: 12 }} onClick={() => edit()}>
          + Lägg till ett program till
        </button>
      )}
      {ended.length > 0 && (
        <>
          <p className="grouplabel">Avslutade program</p>
          <div className="group glass">
            {ended.map((p) => (
              <div key={p.id} className="setting">
                <span className="grow"><b>{p.name}</b><span className="small muted">{Object.keys(p.done).length} pass genomförda</span></span>
                <button className="btn glass sm" onClick={() => update(p.id, (x) => ({ ...x, active: true }))}>Starta igen</button>
              </div>
            ))}
          </div>
        </>
      )}
      <section className="glass card" style={{ marginTop: 14 }}>
        <b>Vem ser din rehab?</b>
        <ul className="small muted" style={{ margin: "6px 0 0", paddingLeft: 18, display: "grid", gap: 4 }}>
          <li>Du äger din rehab och bestämmer vem som ser den.</li>
          <li>Tränaren ser ingenting bara för att hen är tränare. Du väljer att dela, program för program.</li>
          <li>Sjukgymnast eller fystränare kan lägga upp ett program till dig utan att se dina andra program.</li>
          <li>Du kan alltid använda rehab utan att dela något.</li>
        </ul>
      </section>
    </>
  );
}

function RehabForm({ program, onSave }: { program?: RehabProgram; onSave: (p: Omit<RehabProgram, "id" | "active" | "done" | "notes" | "share">) => void }) {
  const [name, setName] = useState(program?.name ?? "");
  const [by, setBy] = useState<RehabProgram["by"]>(program?.by ?? "Jag");
  const [days, setDays] = useState<number[]>(program?.days ?? [0, 2, 4]);
  const [ex, setEx] = useState<RehabExercise[]>(program?.exercises ?? [{ name: "", sets: "3", reps: "10", note: "" }]);
  const patch = (i: number, p: Partial<RehabExercise>) => setEx(ex.map((x, j) => (j === i ? { ...x, ...p } : x)));
  const valid = name.trim() && days.length && ex.some((e) => e.name.trim());
  return (
    <>
      <div className="field">
        <label htmlFor="rp-n">Namn</label>
        <input id="rp-n" className="input" placeholder="T.ex. Axel – rotatorkuff" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} />
      </div>
      <div className="field">
        <label>Upplagt av</label>
        <div className="chips">
          {(["Jag", "Tränare", "Fystränare", "Sjukgymnast"] as const).map((b) => (
            <button key={b} className="chip" aria-pressed={by === b} onClick={() => setBy(b)}>{b}</button>
          ))}
        </div>
      </div>
      <div className="field">
        <label>Dagar</label>
        <div className="daypick">
          {DAYS.map((d, i) => (
            <button key={d} aria-pressed={days.includes(i)} onClick={() => setDays(days.includes(i) ? days.filter((x) => x !== i) : [...days, i].sort())}>{d}</button>
          ))}
        </div>
      </div>
      <p style={{ fontWeight: 700, margin: "0 0 4px" }}>Övningar</p>
      <p className="small muted" style={{ margin: "0 0 8px" }}>Skriv fritt. Set, reps och instruktion är frivilliga.</p>
      <div className="list">
        {ex.map((e, i) => (
          <div key={i} className="glass card" style={{ padding: 10, display: "grid", gap: 6 }}>
            <input className="input" style={{ height: 42 }} placeholder={`Övning ${i + 1}`} value={e.name} onChange={(ev) => patch(i, { name: ev.target.value })} aria-label={`Övning ${i + 1}, namn`} />
            <div style={{ display: "grid", gridTemplateColumns: "1fr 2fr auto", gap: 6 }}>
              <input className="input" style={{ height: 40 }} placeholder="Set" value={e.sets} onChange={(ev) => patch(i, { sets: ev.target.value })} aria-label="Set" />
              <input className="input" style={{ height: 40 }} placeholder="Reps eller tid" value={e.reps} onChange={(ev) => patch(i, { reps: ev.target.value })} aria-label="Reps" />
              <button className="iconbtn" aria-label="Ta bort övningen" onClick={() => setEx(ex.filter((_, j) => j !== i))} disabled={ex.length === 1}>✕</button>
            </div>
            <input className="input" style={{ height: 40 }} placeholder="Instruktion (frivilligt)" value={e.note} onChange={(ev) => patch(i, { note: ev.target.value })} aria-label="Instruktion" />
          </div>
        ))}
      </div>
      <button className="btn glass" style={{ width: "100%", marginTop: 8 }} onClick={() => setEx([...ex, { name: "", sets: "", reps: "", note: "" }])}>+ Övning</button>
      <button className="btn red lg" style={{ width: "100%", marginTop: 14 }} disabled={!valid} onClick={() => onSave({ name: name.trim(), by, days, exercises: ex.filter((e) => e.name.trim()) })}>
        Spara programmet
      </button>
    </>
  );
}

// ------------------------------------------------------------------ Matchcykeln
export function Ball({ size = 14 }: { size?: number }) {
  return (
    <svg className="ball" viewBox="0 0 16 16" width={size} height={size} aria-hidden>
      <circle cx="8" cy="8" r="7" fill="#ff8a3d" />
      <path d="M2.2 5.5c3 1 8.6 1 11.6 0M2.2 10.5c3-1 8.6-1 11.6 0M8 1v14" stroke="#3a1306" strokeWidth="1.2" fill="none" />
    </svg>
  );
}

type Tile = { kind: "day"; d: MdDay } | { kind: "gap"; n: number; from: string };

/** Nuvarande och nästa matchcykel, högst 14 dagar, långa tomma perioder ihopslagna. */
export function cycleTiles(days: MdDay[]): Tile[] {
  const matchIdx = days.map((d, i) => (d.type === "match" ? i : -1)).filter((i) => i >= 0);
  // Två närmaste matchdagarna (dubbelmatcher samma dag räknas en gång). Utan match: en vecka.
  const end = matchIdx.length >= 2 ? matchIdx[1] : matchIdx.length === 1 ? Math.min(days.length - 1, matchIdx[0] + 3) : 6;
  const shown = days.slice(0, end + 1);
  const out: Tile[] = [];
  for (let i = 0; i < shown.length; ) {
    let j = i;
    while (j < shown.length && shown[j].type === "rest" && !shown[j].field && shown[j].date !== TODAY) j++;
    if (j - i >= 3) {
      out.push({ kind: "gap", n: j - i, from: shown[i].date });
      i = j;
    } else {
      out.push({ kind: "day", d: shown[i] });
      i++;
    }
  }
  return out;
}

export function MatchCycle({ days, selected, onPick, onCalendar, showBall, md }: { days: MdDay[]; selected: string; onPick: (d: string) => void; onCalendar: () => void; showBall: boolean; md: (d: MdDay) => ReactNode }) {
  const tiles = cycleTiles(days);
  return (
    <section className="cycle">
      <div className="weekhead">
        <span>Matchcykeln</span>
        <button className="more" style={{ padding: 0, fontFamily: "Inter", textTransform: "none", letterSpacing: 0, fontSize: 13 }} onClick={onCalendar}>
          Hela kalendern och fler matcher ›
        </button>
      </div>
      <div className="ctrack">
        {tiles.map((t) =>
          t.kind === "gap" ? (
            <div key={t.from} className="cgap" title={`${t.n} dagar utan pass`}>
              <span>⋯</span>
              <small>{t.n} d vila</small>
            </div>
          ) : (
            <button
              key={t.d.date}
              className={`day cday${t.d.type === "match" ? " cmatch" : ""}`}
              aria-current={t.d.date === selected ? "date" : undefined}
              aria-label={`${wd(t.d.date)} ${Number(t.d.date.slice(8))}, ${DAY_TYPES[t.d.type].name}${t.d.field && showBall ? ", handbollsträning" : ""}`}
              onClick={() => onPick(t.d.date)}
            >
              <span className="wd">{t.d.date === TODAY ? "Idag" : wd(t.d.date)}</span>
              <span className={t.d.date === TODAY ? "dn today" : "dn"}>{Number(t.d.date.slice(8))}</span>
              {t.d.blocked ? <span className="md blocked">✕</span> : <span className={t.d.overridden ? "ovr" : undefined}>{md(t.d)}</span>}
              <span className="bslot">{t.d.field && showBall ? <Ball size={13} /> : null}</span>
            </button>
          ),
        )}
      </div>
    </section>
  );
}
