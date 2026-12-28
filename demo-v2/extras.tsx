// Demo: om upplägget, justera en dag i kalendern, övningar för admin och
// tränarens frågor i profilen.
import { useState, type ReactNode } from "react";
import { CATEGORY_LABEL, EQUIPMENT_LABEL, EXERCISES, getExercise, registerExercise, type Category, type Equipment, type Exercise, type Pattern } from "@/content/ovningar";
import { formatDate } from "@/lib/dates";
import { DAY_TYPES, REST_AFTER_MATCH, type DayType, type MdDay, type RestAfterMatch } from "@/lib/md";

// ------------------------------------------------------------------ Om upplägget
export function Concept({ onBack }: { onBack?: () => void }) {
  const rows: [string, string, string, string][] = [
    ["MD+1", "Styrka", "30–45 min", "Första passet efter matchen. Tung helkroppsstyrka – det är längst till nästa match."],
    ["MD+2", "Power", "20–25 min", "Explosiva lyft och kompletterande styrka. Fart i varje rep."],
    ["MD-2", "Explosivt", "ca 15 min", "Hopp, kast och snabba helkroppsrörelser. Ingen trötthet."],
    ["MD-1", "Toppning", "ca 10 min", "2–3 explosiva övningar med mycket låg volym. Väcker kroppen inför matchen."],
  ];
  return (
    <>
      {onBack && <button className="back glass" onClick={onBack}>‹ Tillbaka</button>}
      <h2 className="page">Om upplägget</h2>
      <p className="muted" style={{ fontSize: 17, marginTop: -6 }}>
        Gameplan Gym bygger på <b style={{ color: "var(--text)" }}>microdosing</b>: styrka och fys i korta, täta pass mellan matcherna i stället för några få långa.
      </p>

      <h3>Varför korta pass?</h3>
      <div className="glass card" style={{ display: "grid", gap: 10 }}>
        <p style={{ margin: 0 }}>En handbollsspelare har matcher, planträning och skola. Ett långt, tungt pass gör en trött i flera dagar och krockar med det som är viktigast: att vara pigg på planen.</p>
        <p style={{ margin: 0 }}>Flera korta pass ger samma – eller bättre – utveckling över en säsong, med mindre trötthet. Korta pass kan ändå vara tunga. Det är mängden som minskar, inte kvaliteten.</p>
      </div>

      <h3>Matchen styr veckan</h3>
      <p className="muted" style={{ marginTop: -4 }}>MD betyder matchdag. Passen räknas från matcherna, inte från veckodagarna. MD+1 är första <i>passet</i> efter matchen, inte nödvändigtvis dagen efter.</p>
      <div className="list">
        {rows.map(([md, name, min, text]) => (
          <div key={md} className="glass row" style={{ alignItems: "flex-start" }}>
            <span className="md" style={{ ["--c" as string]: md === "MD+1" ? "#ff5a5f" : md === "MD+2" ? "#ff8a3d" : md === "MD-2" ? "#ffc247" : "#fff07a" }}>{md}</span>
            <span className="grow">
              <b>
                {name} <span className="small faint" style={{ fontWeight: 500 }}>· {min}</span>
              </b>
              <span className="small muted">{text}</span>
            </span>
          </div>
        ))}
      </div>

      <h3>Viktigt att veta</h3>
      <div className="glass card">
        <ul style={{ margin: 0, paddingLeft: 18, display: "grid", gap: 8 }}>
          <li><b>Microdosing är strategin</b> – inte ett fast veckoschema. MD+1, MD+2, MD-2 och MD-1 är de fyra passtyperna i just det här upplägget.</li>
          <li>Alla fyra behöver inte finnas varje vecka. Ligger matcherna tätt blir det färre och kortare pass.</li>
          <li>Din speltid spelar roll. Spelade du lite kan du köra ett extra tungt pass dagen efter.</li>
          <li>Planträningen räknas också. En tuff träning samma dag ger ett lättare pass för benen.</li>
          <li>Kvalitet går före antal reps. Hellre färre bra reps än många slarviga.</li>
          <li>Vilodag efter match är standard, men laget eller du kan välja annorlunda i profilen.</li>
        </ul>
      </div>

      <h3>Du bestämmer</h3>
      <p className="muted" style={{ marginTop: -4 }}>
        Appens förslag är grunden. Du kan byta övningar, slumpa nya, köra pass från tränaren eller egna pass, och flytta runt i kalendern om du inte kan träna en dag.
      </p>
      <p className="small faint">Förslag, inte medicinska råd. Gör inget som gör ont.</p>
    </>
  );
}

// ------------------------------------------------------------------ Justera en dag
const CHOICES: (DayType | "auto")[] = ["auto", "heavy", "power", "explosive", "priming", "extra", "rest"];

export function DayEditor(props: {
  day: MdDay;
  auto: MdDay;
  blocked: boolean;
  override: DayType | undefined;
  onBlocked: (v: boolean) => void;
  onOverride: (t: DayType | undefined) => void;
  onOpen: () => void;
  showBall?: boolean;
  ball?: boolean;
  onBall?: () => void;
}) {
  const { day } = props;
  const isMatch = day.type === "match";
  return (
    <>
      <p className="small faint" style={{ margin: 0, fontWeight: 700, letterSpacing: ".1em", textTransform: "uppercase" }}>{formatDate(day.date, { weekday: "long", day: "numeric", month: "long" })}</p>
      <h3 style={{ marginTop: 6 }}>
        {DAY_TYPES[day.type].name} {day.label && <span className="small muted" style={{ fontFamily: "Inter" }}>{day.label}</span>}
      </h3>
      {isMatch ? (
        <p className="muted">Matchdagen går inte att ändra. Passen runt matchen räknas från den.</p>
      ) : (
        <>
          <label className="glass row" style={{ cursor: "pointer" }}>
            <span className="grow">
              <b>Jag kan inte träna den här dagen</b>
              <span className="small muted">Passen runt omkring räknas om.</span>
            </span>
            <input type="checkbox" checked={props.blocked} onChange={(e) => props.onBlocked(e.target.checked)} style={{ width: 22, height: 22, accentColor: "var(--red)" }} />
          </label>
          {props.showBall && (
            <label className="glass row" style={{ cursor: "pointer", marginTop: 8 }}>
              <span className="grow">
                <b>Handbollsträning den här dagen</b>
                <span className="small muted">Frivilligt. Syns som en boll i kalendern.</span>
              </span>
              <input type="checkbox" role="switch" checked={Boolean(props.ball)} onChange={() => props.onBall?.()} />
            </label>
          )}
          {!props.blocked && (
            <>
              <p style={{ fontWeight: 700, margin: "16px 0 8px" }}>Passtyp den här dagen</p>
              <div className="chips">
                {CHOICES.map((c) => (
                  <button
                    key={c}
                    className="chip"
                    aria-pressed={(props.override ?? "auto") === c}
                    onClick={() => props.onOverride(c === "auto" ? undefined : (c as DayType))}
                  >
                    {c === "auto" ? `Appens förslag (${DAY_TYPES[props.auto.type].short === "–" ? "inget" : DAY_TYPES[props.auto.type].short})` : c === "rest" ? "Inget pass" : DAY_TYPES[c].name}
                  </button>
                ))}
              </div>
            </>
          )}
        </>
      )}
      <button className="btn red lg" style={{ marginTop: 18 }} onClick={props.onOpen}>
        Visa dagen
      </button>
    </>
  );
}

// ------------------------------------------------------------------ Övningar (admin)
const PATTERNS: [Pattern, string][] = [
  ["knaboj", "Knäböj"],
  ["hoft", "Höft"],
  ["enben", "Enbens"],
  ["press", "Press"],
  ["drag", "Drag"],
  ["komplex", "Komplex"],
  ["bal", "Bål"],
  ["hopp", "Hopp"],
  ["kast", "Kast"],
  ["snabblyft", "Snabblyft"],
  ["axel", "Axel"],
  ["baksida", "Baksida lår"],
  ["ljumske", "Ljumske"],
  ["fotled", "Fotled"],
  ["rorlighet", "Rörlighet"],
];

export function videoHost(url: string): string | null {
  try {
    const u = new URL(url);
    if (u.protocol !== "https:") return null;
    const h = u.hostname.replace(/^www\.|^m\./, "");
    if (h.includes("youtu")) return "YouTube";
    if (h.includes("instagram")) return "Instagram";
    if (h.includes("tiktok")) return "TikTok";
    if (h.includes("vimeo")) return "Vimeo";
    return h;
  } catch {
    return null;
  }
}

export function VideoLink({ url }: { url?: string }) {
  if (!url) return null;
  const host = videoHost(url);
  if (!host) return null;
  return (
    <a className="btn glass" href={url} target="_blank" rel="noopener noreferrer" style={{ width: "100%", marginTop: 4, textDecoration: "none" }}>
      ▶ Se filmen på {host}
    </a>
  );
}

export function ExerciseForm({ exercise, onDone }: { exercise?: Exercise; onDone: (e: Exercise) => void }) {
  const [name, setName] = useState(exercise?.name ?? "");
  const [instruction, setInstruction] = useState(exercise?.instruction ?? "");
  const [why, setWhy] = useState(exercise?.why ?? "");
  const [needs, setNeeds] = useState<Equipment>(exercise?.needs ?? "gym");
  const [category, setCategory] = useState<Category>(exercise?.category ?? "underkropp");
  const [pattern, setPattern] = useState<Pattern>(exercise?.pattern ?? "knaboj");
  const [loadable, setLoadable] = useState(exercise?.loadable ?? true);
  const [video, setVideo] = useState(exercise?.video ?? "");
  const [error, setError] = useState<string | null>(null);

  function save() {
    if (!name.trim()) return setError("Ge övningen ett namn.");
    if (!instruction.trim()) return setError("Skriv en kort instruktion.");
    if (video.trim() && !videoHost(video.trim())) return setError("Länken måste börja med https://");
    const slug =
      exercise?.slug ??
      `egen-${name
        .toLowerCase()
        .normalize("NFD")
        .replace(/[̀-ͯ]/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")}-${EXERCISES.length}`;
    const next: Exercise = {
      ...(exercise ?? { level: 1, unit: "reps", mistakes: [] }),
      slug,
      name: name.trim(),
      instruction: instruction.trim(),
      why: why.trim(),
      needs,
      category,
      pattern,
      loadable,
      video: video.trim() || undefined,
    } as Exercise;
    registerExercise(next);
    onDone(getExercise(slug)!);
  }

  return (
    <>
      <h3 style={{ marginTop: 0 }}>{exercise ? "Ändra övning" : "Ny övning"}</h3>
      <p className="small muted" style={{ marginTop: -6 }}>Som tränare ändrar du för hela laget.</p>
      <Field label="Namn" id="ex-name">
        <input id="ex-name" className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} />
      </Field>
      <Field label="Hur gör man?" id="ex-ins">
        <textarea id="ex-ins" className="input" style={{ height: 88, padding: 12 }} value={instruction} onChange={(e) => setInstruction(e.target.value)} maxLength={400} />
      </Field>
      <Field label="Varför hjälper den?" id="ex-why" optional>
        <textarea id="ex-why" className="input" style={{ height: 64, padding: 12 }} value={why} onChange={(e) => setWhy(e.target.value)} maxLength={300} />
      </Field>
      <Field label="Länk till film" id="ex-video" optional>
        <input id="ex-video" className="input" inputMode="url" placeholder="https://youtube.com/…, instagram.com/…, tiktok.com/…" value={video} onChange={(e) => setVideo(e.target.value)} />
      </Field>
      <Field label="Utrustning">
        <div className="chips">
          {(["gym", "hemma", "kroppsvikt"] as const).map((k) => (
            <button key={k} className="chip" aria-pressed={needs === k} onClick={() => setNeeds(k)}>
              {EQUIPMENT_LABEL[k]}
            </button>
          ))}
        </div>
      </Field>
      <Field label="Kategori">
        <div className="chips">
          {(Object.keys(CATEGORY_LABEL) as Category[]).map((k) => (
            <button key={k} className="chip" aria-pressed={category === k} onClick={() => setCategory(k)}>
              {CATEGORY_LABEL[k]}
            </button>
          ))}
        </div>
      </Field>
      <Field label="Rörelse (styr vilka övningar den kan bytas mot)">
        <div className="chips">
          {PATTERNS.map(([k, label]) => (
            <button key={k} className="chip" aria-pressed={pattern === k} onClick={() => setPattern(k)}>
              {label}
            </button>
          ))}
        </div>
      </Field>
      <label style={{ display: "flex", gap: 10, alignItems: "center", minHeight: 44, fontWeight: 600 }}>
        <input type="checkbox" checked={loadable} onChange={(e) => setLoadable(e.target.checked)} style={{ width: 20, height: 20, accentColor: "var(--red)" }} />
        Man loggar vikt
      </label>
      {error && <p className="notice">{error}</p>}
      <button className="btn red lg" style={{ marginTop: 8 }} onClick={save}>
        Spara övningen
      </button>
    </>
  );
}

function Field({ label, id, optional, children }: { label: string; id?: string; optional?: boolean; children: ReactNode }) {
  return (
    <div className="field">
      <label htmlFor={id}>
        {label} {optional && <span className="opt">frivilligt</span>}
      </label>
      {children}
    </div>
  );
}

// ------------------------------------------------------------------ Tränarens frågor
export type Team = { name: string; level: "ungdom" | "junior" | "senior"; sessions: number; restAfterMatch: RestAfterMatch };

export function RestQuestion({ value, onChange, label, team }: { value: RestAfterMatch | "team"; onChange: (v: RestAfterMatch | "team") => void; label: string; team?: RestAfterMatch }) {
  return (
    <div className="field">
      <label>{label}</label>
      <div className="chips">
        {team && (
          <button className="chip" aria-pressed={value === "team"} onClick={() => onChange("team")}>
            Som laget ({REST_AFTER_MATCH[team].name})
          </button>
        )}
        {(["always", "mostly", "no", "never"] as const).map((k) => (
          <button key={k} className="chip" aria-pressed={value === k} onClick={() => onChange(k)}>
            {REST_AFTER_MATCH[k].name}
          </button>
        ))}
      </div>
      <p className="small muted" style={{ margin: 0 }}>{REST_AFTER_MATCH[value === "team" ? team ?? "always" : value].text}</p>
    </div>
  );
}

export function CoachQuestions({ team, setTeam }: { team: Team; setTeam: (t: Team) => void }) {
  return (
    <>
      <div className="field">
        <label htmlFor="team">Lagets namn</label>
        <input id="team" className="input" value={team.name} onChange={(e) => setTeam({ ...team, name: e.target.value })} />
      </div>
      <div className="field">
        <label>Vilka tränar du?</label>
        <div className="chips">
          {(
            [
              ["ungdom", "Ungdom 13–15"],
              ["junior", "Junior 16–19"],
              ["senior", "Senior"],
            ] as const
          ).map(([k, l]) => (
            <button key={k} className="chip" aria-pressed={team.level === k} onClick={() => setTeam({ ...team, level: k })}>
              {l}
            </button>
          ))}
        </div>
      </div>
      <div className="field">
        <label>Lagträningar per vecka</label>
        <div className="chips">
          {[2, 3, 4, 5, 6].map((n) => (
            <button key={n} className="chip" aria-pressed={team.sessions === n} onClick={() => setTeam({ ...team, sessions: n })}>
              {n}
            </button>
          ))}
        </div>
      </div>
      <RestQuestion label="Är det viktigt att det alltid är en vilodag efter match?" value={team.restAfterMatch} onChange={(v) => v !== "team" && setTeam({ ...team, restAfterMatch: v })} />
      <p className="small faint">Gäller som standard för lagets spelare. Spelaren kan ändra för sin egen del.</p>
    </>
  );
}
