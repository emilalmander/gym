// Demo: Mina pass och tränarens pass. Samma kategorier och startdoser som
// appen (src/lib/templates.ts). Allt ligger i minnet.
import { Fragment, useMemo, useState, type ReactNode } from "react";
import { alternativesFor, canDo, EQUIPMENT_LABEL, EXERCISE_TABS, EXERCISES, getExercise, inTab, searchExercises, type Equipment, type Level } from "@/content/ovningar";
import { describePrescription } from "@/lib/suggest";
import { varySession } from "@/lib/variation";
import { defaultItem, getCategory, TEMPLATE_CATEGORIES, type TemplateCategory, type TemplateItem } from "@/lib/templates";
import type { DayType } from "@/lib/md";

export type DemoTemplate = { id: string; name: string; category: TemplateCategory; note: string; items: TemplateItem[] };
export type Share = { mode: "none" | "all" | "some"; members: string[] };

export const SEED_MINE: DemoTemplate[] = [
  {
    id: "m1",
    name: "Överkropp hemma",
    category: "eget",
    note: "",
    items: [
      { slug: "armhavningar", sets: 3, reps: "10", rir: 2 },
      { slug: "facepull", sets: 3, reps: "12", rir: 2 },
    ].filter((i) => getExercise(i.slug)),
  },
];

export const SEED_COACH: (DemoTemplate & { share: Share })[] = [
  {
    id: "c1",
    name: "Lagets styrka MD+1",
    category: "styrka",
    note: "Kör tungt men rent. Sänk vikten hellre än att tappa tekniken.",
    items: [
      { slug: "marklyft", sets: 4, reps: "6", rir: 2 },
      { slug: "latsdrag", sets: 3, reps: "8–10", rir: 2 },
      { slug: "militarpress-hantlar", sets: 3, reps: "8", rir: 2 },
      { slug: "farmers-walk", sets: 3, reps: "30 m", rir: null },
    ].filter((i) => getExercise(i.slug)),
    share: { mode: "all", members: [] },
  },
  {
    id: "c2",
    name: "Axelpass för Alex",
    category: "skadeforebyggande",
    note: "",
    items: [
      { slug: "facepull", sets: 3, reps: "12", rir: null },
      { slug: "omvanda-flyes", sets: 2, reps: "12", rir: null },
    ].filter((i) => getExercise(i.slug)),
    share: { mode: "some", members: ["Alex"] },
  },
];

type Start = (t: { name: string; type: DayType; items: TemplateItem[] }) => void;

export function MyTemplates(props: {
  top?: ReactNode;
  mine: DemoTemplate[];
  setMine: (t: DemoTemplate[]) => void;
  shared: DemoTemplate[];
  equipment: Equipment;
  maxLevel: Level;
  hasWorkout: boolean;
  onStart: Start;
  onContinue: () => void;
}) {
  const [view, setView] = useState<{ kind: "list" } | { kind: "new" } | { kind: "own" | "shared"; id: string }>({ kind: "list" });
  const [tab, setTab] = useState<"mina" | "tranare">("mina");
  const [cat, setCat] = useState<string | null>(null);

  if (view.kind !== "list") {
    const t = view.kind === "new" ? undefined : (view.kind === "own" ? props.mine : props.shared).find((x) => x.id === view.id);
    return (
      <Editor
        key={view.kind + (t?.id ?? "")}
        mode={view.kind}
        template={t}
        equipment={props.equipment}
        maxLevel={props.maxLevel}
        hasWorkout={props.hasWorkout}
        onBack={() => setView({ kind: "list" })}
        onStart={props.onStart}
        onContinue={props.onContinue}
        onSave={(next, copy) => {
          if (view.kind === "own" && !copy) {
            props.setMine(props.mine.map((x) => (x.id === next.id ? next : x)));
          } else {
            const id = `m${Date.now()}`;
            props.setMine([{ ...next, id }, ...props.mine]);
            setTab("mina");
            setView({ kind: "own", id });
          }
        }}
        onDelete={() => {
          props.setMine(props.mine.filter((x) => x.id !== t?.id));
          setView({ kind: "list" });
        }}
      />
    );
  }

  const source = tab === "mina" ? props.mine : props.shared;
  const used = TEMPLATE_CATEGORIES.filter((c) => source.some((t) => t.category === c.key));
  const list = cat ? source.filter((t) => t.category === cat) : source;

  return (
    <>
      <button className="fab" onClick={() => setView({ kind: "new" })} aria-label="Nytt pass">
        + Nytt pass
      </button>
      {props.top}
      <div className="seg">
        {(
          [
            ["mina", "Mina", props.mine.length],
            ["tranare", "Från tränaren", props.shared.length],
          ] as const
        ).map(([k, label, n]) => (
          <button
            key={k}
            aria-pressed={tab === k}
            onClick={() => {
              setTab(k);
              setCat(null);
            }}
          >
            {label} <span className="count">{n}</span>
          </button>
        ))}
      </div>
      {used.length > 1 && (
        <div className="chips scroll" style={{ marginTop: 12 }}>
          <button className="chip" aria-pressed={!cat} onClick={() => setCat(null)}>
            Alla
          </button>
          {used.map((c) => (
            <button key={c.key} className="chip" aria-pressed={cat === c.key} onClick={() => setCat(c.key)}>
              {c.name}
            </button>
          ))}
        </div>
      )}
      <div className="list" style={{ marginTop: 14 }}>
        {list.length === 0 && (
          <div className="glass card" style={{ textAlign: "center", borderStyle: "dashed" }}>
            <span className="empty-ico" aria-hidden>{tab === "mina" ? "＋" : "✉"}</span>
            <b>{tab === "mina" ? "Inga sparade pass än" : "Inga pass från tränaren än"}</b>
            <p className="small muted" style={{ marginBottom: 0 }}>
              {tab === "mina" ? "Bygg ett pass med övningar från banken och spara det." : "När tränaren delar ett pass med laget eller dig syns det här."}
            </p>
            {tab === "mina" && <button className="btn red" style={{ marginTop: 12 }} onClick={() => setView({ kind: "new" })}>Bygg ditt första pass</button>}
          </div>
        )}
        {list.map((t) => (
          <TemplateCard key={t.id} onStart={props.hasWorkout ? undefined : () => props.onStart({ name: t.name, type: getCategory(t.category).dayType, items: t.items })} t={t} badge={tab === "tranare" ? ((t as DemoTemplate & { personal?: boolean }).personal ? "Till dig" : "F15 Testlaget") : undefined} onOpen={() => setView({ kind: tab === "mina" ? "own" : "shared", id: t.id })} />
        ))}
      </div>
    </>
  );
}

export function CatBadge({ category }: { category: TemplateCategory }) {
  const c = getCategory(category);
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
      <span className="md" style={{ ["--c" as string]: TYPE_C[c.dayType], height: 24, minWidth: 42, fontSize: 13 }}>
        {c.md ?? c.name}
      </span>
      {c.md && <span className="small muted" style={{ fontWeight: 600 }}>{c.name}</span>}
    </span>
  );
}

const TYPE_C: Partial<Record<DayType, string>> = { heavy: "#ff5a5f", power: "#ff8a3d", explosive: "#ffc247", priming: "#fff07a", extra: "#d9dde6" };

function TemplateCard({ t, badge, onOpen, onStart }: { t: DemoTemplate; badge?: string; onOpen: () => void; onStart?: () => void }) {
  const c = getCategory(t.category);
  return (
    <div className="glass tcard" style={{ ["--accent" as string]: TYPE_C[c.dayType] ?? "#d9dde6" }}>
      <button className="tmain" onClick={onOpen}>
        <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <CatBadge category={t.category} />
          {badge && <span className="tag block">{badge}</span>}
        </span>
        <b style={{ display: "block", fontSize: 18, marginTop: 8 }}>{t.name}</b>
        <span className="small muted clamp1">{t.items.map((i) => getExercise(i.slug)?.name).join(" · ")}</span>
        <span className="small faint" style={{ display: "block", marginTop: 4 }}>{t.items.length} övningar · ca {Math.max(10, t.items.length * 6)} min</span>
      </button>
      {onStart && (
        <button className="tplay" aria-label={`Starta ${t.name}`} onClick={onStart}>
          <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden><path d="M7 4.5v15l12-7.5z" /></svg>
        </button>
      )}
    </div>
  );
}

function Editor(props: {
  mode: "new" | "own" | "shared";
  template?: DemoTemplate;
  equipment: Equipment;
  maxLevel: Level;
  hasWorkout: boolean;
  coach?: boolean;
  /** Visas under rubriken (tränarens delning). */
  extra?: ReactNode;
  onBack: () => void;
  onStart: Start;
  onContinue: () => void;
  onSave: (t: DemoTemplate, copy: boolean) => void;
  onDelete: () => void;
}) {
  const { mode, template } = props;
  const [name, setName] = useState(template?.name ?? "");
  const [category, setCategory] = useState<TemplateCategory>(template?.category ?? "styrka");
  const [note, setNote] = useState(template?.note ?? "");
  const [items, setItems] = useState<TemplateItem[]>(template?.items ?? []);
  const [open, setOpen] = useState<number | null>(null);
  const [swap, setSwap] = useState<number | null>(null);
  const [picker, setPicker] = useState(mode === "new");
  const [meta, setMeta] = useState(mode === "new");
  const [dirty, setDirty] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const change = (next: TemplateItem[]) => {
    setItems(next);
    setDirty(true);
    setMsg(null);
  };
  const patch = (i: number, p: Partial<TemplateItem>) => change(items.map((x, j) => (j === i ? { ...x, ...p } : x)));
  const move = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= items.length) return;
    const next = [...items];
    [next[i], next[j]] = [next[j], next[i]];
    change(next);
    setOpen(j);
  };
  const save = (copy: boolean) => {
    if (!name.trim()) return setMsg("Ge passet ett namn.");
    if (items.length === 0) return setMsg("Lägg till minst en övning.");
    props.onSave({ id: template?.id ?? "", name: name.trim(), category, note, items }, copy);
    setDirty(false);
    setMsg("Sparat.");
  };

  return (
    <>
      <button className="back glass" onClick={props.onBack}>‹ {props.coach ? "Lagets pass" : mode === "shared" ? "Från tränaren" : "Mina pass"}</button>
      <h2 className="page" style={{ marginBottom: 8 }}>{mode === "new" ? "Nytt pass" : name}</h2>
      {mode !== "new" && (
        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", marginBottom: 14 }}>
          <CatBadge category={category} />
          {mode === "shared" && <span className="tag block">Från tränaren</span>}
        </div>
      )}
      {props.extra}
      {mode === "shared" && template?.note && <p className="notice" style={{ background: "rgb(0 0 0/.15)", borderColor: "var(--line)" }}>{template.note}</p>}

      {mode !== "shared" && (
        <div className={mode === "own" ? "glass" : undefined} style={mode === "own" ? { padding: meta ? "4px 14px 14px" : "0 14px" } : undefined}>
          {mode === "own" && (
            <button className="metabtn" aria-expanded={meta} onClick={() => setMeta(!meta)}>
              Namn, kategori och anteckning <span className="faint">{meta ? "Dölj" : "Ändra"}</span>
            </button>
          )}
          {meta && (
            <>
              <div className="field">
                <label htmlFor="tname">Namn</label>
                <input
                  id="tname"
                  className="input"
                  value={name}
                  maxLength={60}
                  placeholder="T.ex. Styrka helkropp"
                  onChange={(e) => {
                    setName(e.target.value);
                    setDirty(true);
                  }}
                />
              </div>
              <div className="field">
                <label>Kategori</label>
                <div className="chips">
                  {TEMPLATE_CATEGORIES.map((c) => (
                    <button
                      key={c.key}
                      className="chip"
                      aria-pressed={category === c.key}
                      onClick={() => {
                        setCategory(c.key);
                        setDirty(true);
                      }}
                    >
                      {c.md ? `${c.md} · ` : ""}
                      {c.name}
                    </button>
                  ))}
                </div>
              </div>
              <div className="field" style={{ marginBottom: 0 }}>
                <label htmlFor="tnote">
                  Anteckning <span className="opt">frivilligt</span>
                </label>
                <textarea
                  id="tnote"
                  className="input"
                  style={{ height: 72, padding: 12 }}
                  value={note}
                  maxLength={500}
                  onChange={(e) => {
                    setNote(e.target.value);
                    setDirty(true);
                  }}
                />
              </div>
            </>
          )}
        </div>
      )}

      <h3>
        Övningar <span className="small muted" style={{ fontFamily: "Inter", textTransform: "none", fontWeight: 500 }}>{items.length} st</span>
      </h3>
      {mode !== "new" && items.length > 0 && (
        <p className="small muted" style={{ marginTop: -4 }}>
          {mode === "shared" ? "Justera set och reps, byt övning eller slumpa med tärningen. Tränarens pass ändras aldrig, bara din kopia." : "Justera, byt eller slumpa. Ändringarna sparas bara om du trycker Spara."}
        </p>
      )}
      <div className="list">
        {items.map((it, i) => {
          const e = getExercise(it.slug)!;
          const isOpen = open === i;
          const opts = swap === i ? swapOptions(it.slug, category, items.map((x) => x.slug), props.coach ? "gym" : props.equipment, props.coach ? 3 : props.maxLevel) : null;
          const alts = opts ? opts.all : [];
          return (
            <div key={`${it.slug}-${i}`} className="glass" style={isOpen ? { borderColor: "rgb(255 51 70/.5)" } : undefined}>
              <div className="row exrow">
                <span className="num">{i + 1}</span>
                <span className="grow">
                  <b>{e.name}</b>
                  <span className="small muted">{describePrescription(it, e.perSide)}</span>
                </span>
                <span className="exbtns">
                  <button
                    className="btn glass sm"
                    aria-expanded={isOpen}
                    aria-pressed={isOpen}
                    onClick={() => {
                      setOpen(isOpen ? null : i);
                      setSwap(null);
                    }}
                  >
                    {isOpen ? "Klar" : "Justera"}
                  </button>
                  <button
                    className="btn glass sm"
                    aria-expanded={swap === i}
                    aria-pressed={swap === i}
                    onClick={() => {
                      setSwap(swap === i ? null : i);
                      setOpen(null);
                    }}
                  >
                    Byt
                  </button>
                  <button
                    className="btn glass sm dice"
                    title="Slumpa en annan övning"
                    aria-label={`Slumpa en annan övning i stället för ${e.name}`}
                    onClick={() => {
                      const o = swapOptions(it.slug, category, items.map((x) => x.slug), props.coach ? "gym" : props.equipment, props.coach ? 3 : props.maxLevel);
                      // Samma rörelse i första hand, annars något annat ur passets kategori.
                      const pool = o.same.length ? o.same : o.cat;
                      if (pool.length) patch(i, { slug: pool[Math.floor(Math.random() * pool.length)].slug });
                      else setMsg("Det finns ingen annan övning i samma kategori att slumpa fram.");
                      setSwap(null);
                    }}
                  >
                    <DiceIcon />
                  </button>
                </span>
              </div>
              {isOpen && (
                <div style={{ borderTop: "1px solid var(--line)", padding: 14, display: "grid", gap: 14 }}>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                    <div>
                      <p className="small" style={{ margin: "0 0 6px", fontWeight: 700 }}>Set</p>
                      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <button className="btn glass sm" aria-label="Färre set" onClick={() => patch(i, { sets: Math.max(1, it.sets - 1) })}>−</button>
                        <b style={{ width: 24, textAlign: "center", fontSize: 18 }}>{it.sets}</b>
                        <button className="btn glass sm" aria-label="Fler set" onClick={() => patch(i, { sets: Math.min(10, it.sets + 1) })}>+</button>
                      </div>
                    </div>
                    <div>
                      <label className="small" htmlFor={`r${i}`} style={{ display: "block", margin: "0 0 6px", fontWeight: 700 }}>Reps</label>
                      <input id={`r${i}`} className="input" style={{ height: 40 }} value={it.reps} maxLength={20} onChange={(ev) => patch(i, { reps: ev.target.value })} />
                    </div>
                  </div>
                  {e.loadable && (
                    <div>
                      <p className="small" style={{ margin: "0 0 6px", fontWeight: 700 }}>Reps kvar i tanken</p>
                      <div className="rir" style={{ marginTop: 0 }}>
                        {[null, 0, 1, 2, 3, 4].map((r) => (
                          <button key={String(r)} aria-pressed={it.rir === r} onClick={() => patch(i, { rir: r })}>
                            {r === null ? "–" : r}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <button className="btn glass sm" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Flytta upp">↑</button>
                    <button className="btn glass sm" disabled={i === items.length - 1} onClick={() => move(i, 1)} aria-label="Flytta ner">↓</button>
                    <button
                      className="btn sm danger"
                      style={{ marginLeft: "auto" }}
                      aria-label={`Ta bort ${e.name}`}
                      onClick={() => {
                        change(items.filter((_, j) => j !== i));
                        setOpen(null);
                      }}
                    >
                      Ta bort
                    </button>
                  </div>
                </div>
              )}
              {swap === i && (
                <div className="swaplist">
                  <p className="small muted" style={{ margin: "0 0 2px", fontWeight: 600 }}>Välj vad du vill byta till</p>
                {alts.length === 0 && <p className="small muted" style={{ margin: 0 }}>Ingen annan övning i samma kategori. Ta bort och lägg till en annan.</p>}
                {alts.map((a, k) => (
                  <Fragment key={a.slug}>
                  {opts && k === 0 && opts.same.length > 0 && <p key="h1" className="small faint" style={{ margin: "4px 0 0" }}>Samma rörelse</p>}
                  {opts && k === opts.same.length && opts.cat.length > 0 && <p key="h2" className="small faint" style={{ margin: "8px 0 0" }}>Fler i samma kategori</p>}
                  <button
                    key={a.slug}
                    className="row"
                    style={{ background: "rgb(0 0 0/.15)", border: 0, borderRadius: 12, cursor: "pointer", textAlign: "left" }}
                    onClick={() => {
                      patch(i, { slug: a.slug });
                      setSwap(null);
                    }}
                  >
                    <span className="grow">
                      <b>{a.name}</b>
                    </span>
                    <span className="small faint">{EQUIPMENT_LABEL[a.needs]}</span>
                  </button>
                  </Fragment>
                ))}
              </div>
              )}
            </div>
          );
        })}
      </div>

      {picker ? (
        <Picker
          category={category}
          chosen={items.map((i) => i.slug)}
          equipment={props.coach ? "gym" : props.equipment}
          maxLevel={props.coach ? 3 : props.maxLevel}
          onAdd={(slug) => change([...items, defaultItem(slug, category)])}
          onClose={() => setPicker(false)}
        />
      ) : (
        <button className="btn glass" style={{ width: "100%", marginTop: 10 }} onClick={() => setPicker(true)}>
          + Lägg till övning
        </button>
      )}
      {items.length > 1 && (
        <button
          className="btn glass"
          style={{ width: "100%", marginTop: 8 }}
          onClick={() =>
            change(varySession(items, { seed: String(Math.random()), amount: 0.6, equipment: props.coach ? "gym" : props.equipment, maxLevel: props.coach ? 3 : props.maxLevel }))
          }
        >
          🎲 Be appen slumpa övningarna
        </button>
      )}

      <div className="dock">
        {msg && <p className={msg === "Sparat." ? "okmsg" : "notice"} role="status">{msg}</p>}
        {mode !== "new" && !props.coach && items.length > 0 &&
          (props.hasWorkout ? (
            <button className="btn red lg" onClick={props.onContinue}>Fortsätt passet som pågår</button>
          ) : (
            <button className="btn red lg" onClick={() => props.onStart({ name, type: getCategory(category).dayType, items })}>
              {dirty ? "Starta med ändringarna" : "Starta passet"}
            </button>
          ))}
        {mode === "new" && (
          <button className="btn red lg" onClick={() => save(false)}>Spara passet</button>
        )}
        {mode === "own" && (dirty || props.coach) && (
          <button className={props.coach ? "btn red lg" : "btn glass"} disabled={!dirty} onClick={() => save(false)}>
            {dirty ? "Spara ändringarna" : "Inga ändringar"}
          </button>
        )}
        {mode === "shared" && (
          <button className="btn glass" onClick={() => save(true)}>Spara som mitt eget pass</button>
        )}
      </div>
      {mode === "own" && (
        <button className="more" style={{ color: "#ff8592", marginTop: 8 }} onClick={props.onDelete}>Ta bort passet</button>
      )}
    </>
  );
}

/** Övningar man kan byta till: samma rörelse först, sedan resten av passets kategori. Aldrig den nuvarande. */
function swapOptions(slug: string, category: TemplateCategory, inPass: string[], equipment: Equipment, maxLevel: Level) {
  const same = alternativesFor(slug, equipment, maxLevel).filter((e) => !inPass.includes(e.slug));
  const tab = EXERCISE_TABS.find((t) => t.key === category);
  const cur = getExercise(slug);
  const cat = EXERCISES.filter(
    (e) => e.slug !== slug && !inPass.includes(e.slug) && !same.includes(e) && canDo(e, equipment, maxLevel) && (tab ? inTab(tab, e) : e.category === cur?.category),
  );
  return { same, cat, all: [...same, ...cat] };
}

function DiceIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden>
      <rect x="3.5" y="3.5" width="17" height="17" rx="3.5" />
      <circle cx="8.5" cy="8.5" r="1.3" fill="currentColor" stroke="none" />
      <circle cx="15.5" cy="8.5" r="1.3" fill="currentColor" stroke="none" />
      <circle cx="12" cy="12" r="1.3" fill="currentColor" stroke="none" />
      <circle cx="8.5" cy="15.5" r="1.3" fill="currentColor" stroke="none" />
      <circle cx="15.5" cy="15.5" r="1.3" fill="currentColor" stroke="none" />
    </svg>
  );
}

function Picker(props: { category: TemplateCategory; chosen: string[]; equipment: Equipment; maxLevel: Level; onAdd: (slug: string) => void; onClose: () => void }) {
  const [tab, setTab] = useState(EXERCISE_TABS.find((t) => t.key === props.category)?.key ?? "styrka");
  const [q, setQ] = useState("");
  const list = useMemo(() => {
    const pool = EXERCISES.filter((e) => canDo(e, props.equipment, props.maxLevel));
    const t = EXERCISE_TABS.find((x) => x.key === tab)!;
    return q.trim() ? searchExercises(q, pool) : pool.filter((e) => inTab(t, e)).sort((a, b) => Number(Boolean(a.accessory)) - Number(Boolean(b.accessory)) || a.name.localeCompare(b.name, "sv"));
  }, [tab, q, props.equipment, props.maxLevel]);
  return (
    <div className="glass" style={{ marginTop: 10, padding: 12 }} role="region" aria-label="Lägg till övning">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
        <b>Lägg till övning</b>
        <button className="more" style={{ padding: 0, textDecoration: "none" }} onClick={props.onClose}>Klar</button>
      </div>
      <input className="input" style={{ height: 44 }} placeholder="Sök övning" aria-label="Sök övning" value={q} onChange={(e) => setQ(e.target.value)} />
      {!q && (
        <div className="chips scroll" style={{ marginTop: 10 }}>
          {EXERCISE_TABS.map((t) => (
            <button key={t.key} className="chip" aria-pressed={t.key === tab} onClick={() => setTab(t.key)}>
              {t.name}
            </button>
          ))}
        </div>
      )}
      <div style={{ maxHeight: 300, overflowY: "auto", marginTop: 8, display: "grid", gap: 2 }}>
        {list.map((e) => {
          const n = props.chosen.filter((s) => s === e.slug).length;
          return (
            <button key={e.slug} className="row" style={{ background: "none", border: 0, cursor: "pointer", textAlign: "left", borderRadius: 12 }} aria-label={`Lägg till ${e.name}`} onClick={() => props.onAdd(e.slug)}>
              <span className="grow">
                <b>{e.name}</b>
                {e.accessory && <span className="small faint">Kompletterande</span>}
              </span>
              {n > 0 && <span className="ok small" style={{ fontWeight: 700 }}>✓{n > 1 ? ` ×${n}` : ""}</span>}
              <span className="plus">+</span>
            </button>
          );
        })}
        {list.length === 0 && <p className="small muted">Inga övningar hittades.</p>}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ Tränaren
export function CoachTemplates(props: {
  templates: (DemoTemplate & { share: Share })[];
  setTemplates: (t: (DemoTemplate & { share: Share })[]) => void;
  members: string[];
}) {
  const [view, setView] = useState<{ kind: "list" } | { kind: "new" } | { kind: "own"; id: string }>({ kind: "list" });
  if (view.kind !== "list") {
    const t = view.kind === "own" ? props.templates.find((x) => x.id === view.id) : undefined;
    return (
      <>
        <Editor
          extra={t && <ShareBox share={t.share} members={props.members} onChange={(share) => props.setTemplates(props.templates.map((x) => (x.id === t.id ? { ...x, share } : x)))} />}
          key={view.kind + (t?.id ?? "")}
          mode={view.kind}
          template={t}
          equipment="gym"
          maxLevel={3}
          hasWorkout={false}
          coach
          onBack={() => setView({ kind: "list" })}
          onStart={() => {}}
          onContinue={() => {}}
          onSave={(next) => {
            if (view.kind === "own") props.setTemplates(props.templates.map((x) => (x.id === next.id ? { ...x, ...next, share: x.share } : x)));
            else {
              const id = `c${Date.now()}`;
              props.setTemplates([{ ...next, id, share: { mode: "none", members: [] } }, ...props.templates]);
              setView({ kind: "own", id });
            }
          }}
          onDelete={() => {
            props.setTemplates(props.templates.filter((x) => x.id !== t?.id));
            setView({ kind: "list" });
          }}
        />
      </>
    );
  }
  return (
    <>
      <h3>
        Lagets pass
        <button className="btn red sm" onClick={() => setView({ kind: "new" })}>+ Nytt pass</button>
      </h3>
      <p className="small muted" style={{ marginTop: -4 }}>Gör pass och dela dem med hela laget eller enskilda spelare. Spelarna kan ändra övningar för sin egen del.</p>
      <div className="list">
        {props.templates.map((t) => (
          <TemplateCard
            key={t.id}
            t={t}
            badge={t.share.mode === "all" ? "Hela laget" : t.share.mode === "some" ? t.share.members.join(", ") : "Inte delat"}
            onOpen={() => setView({ kind: "own", id: t.id })}
          />
        ))}
      </div>
    </>
  );
}

function ShareBox({ share, members, onChange }: { share: Share; members: string[]; onChange: (s: Share) => void }) {
  return (
    <div className="glass card" style={{ marginBottom: 18 }}>
      <b>Vem får passet? · F15 Testlaget</b>
      <div className="seg" style={{ marginTop: 10 }}>
        {(
          [
            ["none", "Inte delat"],
            ["all", "Hela laget"],
            ["some", "Välj spelare"],
          ] as const
        ).map(([k, label]) => (
          <button key={k} aria-pressed={share.mode === k} onClick={() => onChange({ ...share, mode: k })}>
            {label}
          </button>
        ))}
      </div>
      {share.mode === "some" && (
        <div style={{ marginTop: 8 }}>
          {members.map((m) => (
            <label key={m} style={{ display: "flex", alignItems: "center", gap: 10, minHeight: 44 }}>
              <input
                type="checkbox"
                checked={share.members.includes(m)}
                onChange={(e) => onChange({ ...share, members: e.target.checked ? [...share.members, m] : share.members.filter((x) => x !== m) })}
                style={{ width: 20, height: 20, accentColor: "var(--red)" }}
              />
              <b>{m}</b>
            </label>
          ))}
        </div>
      )}
      <p className="small faint" style={{ marginBottom: 0 }}>Sparas direkt. Prova att dela och gå sedan till Mina pass som spelare.</p>
    </div>
  );
}
