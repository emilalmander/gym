"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { MdBadge } from "@/components/md-badge";
import { SubmitButton } from "@/components/submit-button";
import { Button, FormMessage, Input, Label, Textarea, cx } from "@/components/ui";
import { useActionForm } from "@/components/use-action-form";
import {
  alternativesFor,
  canDo,
  EQUIPMENT_LABEL,
  EXERCISE_TABS,
  EXERCISES,
  getExercise,
  inTab,
  searchExercises,
  type Equipment,
  type Level,
} from "@/content/ovningar";
import { saveTemplate } from "@/lib/actions/templates";
import { startWorkout } from "@/lib/actions/workout";
import { describePrescription } from "@/lib/suggest";
import { defaultItem, getCategory, TEMPLATE_CATEGORIES, type TemplateCategory, type TemplateItem } from "@/lib/templates";

type Props = {
  mode: "new" | "own" | "shared";
  template?: { id: string; name: string; category: TemplateCategory; note: string | null; items: TemplateItem[] };
  /** Null för tränaren, som inte loggar egna pass här. */
  start: { workout_date: string; md_label: string } | null;
  activeWorkoutId: string | null;
  equipment: Equipment;
  maxLevel: Level;
  showAll: boolean;
};

export function TemplateEditor(props: Props) {
  const { mode, template } = props;
  const router = useRouter();
  const [name, setName] = useState(template?.name ?? "");
  const [category, setCategory] = useState<TemplateCategory>(template?.category ?? "styrka");
  const [note, setNote] = useState(template?.note ?? "");
  const [items, setItems] = useState<TemplateItem[]>(template?.items ?? []);
  const [open, setOpen] = useState<number | null>(null);
  const [swap, setSwap] = useState<number | null>(null);
  const [picker, setPicker] = useState(mode === "new");
  const [dirty, setDirty] = useState(false);
  const [metaOpen, setMetaOpen] = useState(mode === "new");
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const [saving, startSaving] = useTransition();
  const [startState, onStart, starting] = useActionForm(startWorkout, {});

  function change(next: TemplateItem[]) {
    setItems(next);
    setDirty(true);
    setSaved(null);
  }
  const patch = (i: number, p: Partial<TemplateItem>) => change(items.map((it, j) => (j === i ? { ...it, ...p } : it)));
  function move(i: number, d: -1 | 1) {
    const j = i + d;
    if (j < 0 || j >= items.length) return;
    const next = [...items];
    [next[i], next[j]] = [next[j], next[i]];
    change(next);
    setOpen(j);
  }

  function save(asCopy: boolean) {
    setError(null);
    startSaving(async () => {
      const res = await saveTemplate({ id: asCopy || mode === "new" ? null : template!.id, name, category, note, items });
      if (!res.ok) {
        setError(res.error ?? "Passet kunde inte sparas.");
        return;
      }
      setDirty(false);
      if (asCopy || mode === "new") router.push(`/mina-pass/${res.id}?sparat=1`);
      else {
        setSaved("Sparat.");
        router.refresh();
      }
    });
  }

  const c = getCategory(category);
  const payload = props.start
    ? JSON.stringify({
        ...props.start,
        day_type: c.dayType,
        items: items.map(({ slug, sets, reps, rir }) => ({ slug, sets, reps, rir, source: "egen" })),
      })
    : "";

  return (
    <>
      {mode !== "shared" && (
        <section className={cx(mode === "own" && "glass rounded-[var(--radius-card)] border")}>
          {mode === "own" && (
            <button
              type="button"
              aria-expanded={metaOpen}
              onClick={() => setMetaOpen(!metaOpen)}
              className="flex min-h-12 w-full items-center justify-between px-4 text-left text-[15px] font-semibold"
            >
              Namn, kategori och anteckning
              <span className="text-faint">{metaOpen ? "Dölj" : "Ändra"}</span>
            </button>
          )}
          {metaOpen && (
            <div className={cx("grid gap-5", mode === "own" && "border-t border-line p-4")}>
              <div>
                <Label htmlFor="tpl-name">Namn</Label>
                <Input
                  id="tpl-name"
                  value={name}
                  maxLength={60}
                  placeholder="T.ex. Styrka helkropp"
                  onChange={(e) => {
                    setName(e.target.value);
                    setDirty(true);
                  }}
                />
              </div>
              <div>
                <Label>Kategori</Label>
                <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Kategori">
                  {TEMPLATE_CATEGORIES.map((k) => (
                    <button
                      key={k.key}
                      type="button"
                      role="radio"
                      aria-checked={category === k.key}
                      onClick={() => {
                        setCategory(k.key);
                        setDirty(true);
                      }}
                      className={cx(
                        "flex min-h-11 items-center gap-2 rounded-2xl border px-3.5 text-sm font-semibold transition",
                        category === k.key ? "border-red/60 bg-red-soft text-text" : "border-line-strong bg-surface-2/40 text-muted",
                      )}
                    >
                      {k.md && <MdBadge label={k.md} type={k.dayType} />}
                      {k.name}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <Label htmlFor="tpl-note" optional>
                  Anteckning
                </Label>
                <Textarea
                  id="tpl-note"
                  value={note}
                  maxLength={500}
                  rows={2}
                  placeholder="T.ex. uppvärmning eller vad passet ska ge"
                  onChange={(e) => {
                    setNote(e.target.value);
                    setDirty(true);
                  }}
                />
              </div>
            </div>
          )}
        </section>
      )}

      <section className="mt-7">
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="font-display text-lg font-bold uppercase tracking-wide">Övningar</h2>
          <span className="text-sm text-muted">{items.length} st</span>
        </div>
        {mode !== "new" && items.length > 0 && (
          <p className="mb-3 text-sm text-muted">
            {mode === "shared"
              ? "Tryck på en övning för att ändra set, reps eller byta den. Tränarens pass ändras inte."
              : "Tryck på en övning för att ändra den. Ändringarna sparas bara om du trycker Spara."}
          </p>
        )}

        <ol className="grid gap-2">
          {items.map((it, i) => {
            const e = getExercise(it.slug)!;
            const isOpen = open === i;
            const alts = swap === i ? alternativesFor(it.slug, props.showAll ? "gym" : props.equipment, props.showAll ? 3 : props.maxLevel) : [];
            return (
              <li key={`${it.slug}-${i}`} className={cx("glass rounded-[18px] border", isOpen && "!border-red/50")}>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => {
                    setOpen(isOpen ? null : i);
                    setSwap(null);
                  }}
                  className="flex w-full items-center gap-3 px-4 py-3 text-left"
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/10 text-sm font-bold">{i + 1}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{e.name}</span>
                    <span className="block text-sm text-muted">{describePrescription(it, e.perSide)}</span>
                  </span>
                  <span className="text-sm font-semibold text-faint">{isOpen ? "Klar" : "Ändra"}</span>
                </button>

                {isOpen && (
                  <div className="grid gap-4 border-t border-line p-4">
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <p className="mb-1.5 text-sm font-semibold">Set</p>
                        <div className="flex items-center gap-2">
                          <Button type="button" variant="secondary" size="sm" aria-label="Färre set" onClick={() => patch(i, { sets: Math.max(1, it.sets - 1) })}>
                            −
                          </Button>
                          <span className="w-8 text-center text-lg font-bold tabular-nums">{it.sets}</span>
                          <Button type="button" variant="secondary" size="sm" aria-label="Fler set" onClick={() => patch(i, { sets: Math.min(10, it.sets + 1) })}>
                            +
                          </Button>
                        </div>
                      </div>
                      <div>
                        <label htmlFor={`reps-${i}`} className="mb-1.5 block text-sm font-semibold">
                          {e.unit === "reps" ? "Reps" : "Tid/reps"}
                        </label>
                        <Input id={`reps-${i}`} className="!h-10" value={it.reps} maxLength={20} onChange={(ev) => patch(i, { reps: ev.target.value })} />
                      </div>
                    </div>
                    {e.loadable && (
                      <div>
                        <p className="mb-1.5 text-sm font-semibold">Reps kvar i tanken</p>
                        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Reps kvar">
                          {[null, 0, 1, 2, 3, 4].map((r) => (
                            <button
                              key={String(r)}
                              type="button"
                              aria-pressed={it.rir === r}
                              onClick={() => patch(i, { rir: r })}
                              className={cx(
                                "h-10 min-w-10 rounded-xl border px-2 text-sm font-semibold",
                                it.rir === r ? "border-red/60 bg-red-soft" : "border-line-strong bg-surface-2/40 text-muted",
                              )}
                            >
                              {r === null ? "–" : r}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                    <div className="flex flex-wrap gap-2">
                      <Button type="button" variant="secondary" size="sm" aria-expanded={swap === i} onClick={() => setSwap(swap === i ? null : i)}>
                        Byt övning
                      </Button>
                      <Button type="button" variant="secondary" size="sm" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Flytta upp">
                        ↑
                      </Button>
                      <Button type="button" variant="secondary" size="sm" disabled={i === items.length - 1} onClick={() => move(i, 1)} aria-label="Flytta ner">
                        ↓
                      </Button>
                      <Link href={`/ovningar/${it.slug}`} className="inline-flex h-9 items-center px-2 text-sm text-muted underline underline-offset-4">
                        Hur gör man?
                      </Link>
                      <Button
                        type="button"
                        variant="danger"
                        size="sm"
                        className="ml-auto"
                        aria-label={`Ta bort ${e.name}`}
                        onClick={() => {
                          change(items.filter((_, j) => j !== i));
                          setOpen(null);
                        }}
                      >
                        Ta bort
                      </Button>
                    </div>
                    {swap === i && (
                      <div className="grid gap-1.5 rounded-2xl border border-line bg-black/15 p-2">
                        {alts.length === 0 && <p className="px-2 py-1 text-sm text-muted">Ingen annan övning med samma rörelse. Ta bort och lägg till en annan.</p>}
                        {alts.map((a) => (
                          <button
                            key={a.slug}
                            type="button"
                            onClick={() => {
                              patch(i, { slug: a.slug });
                              setSwap(null);
                            }}
                            className="flex min-h-11 items-center justify-between rounded-xl px-3 text-left hover:bg-white/5"
                          >
                            <span className="font-semibold">{a.name}</span>
                            <span className="text-sm text-faint">{EQUIPMENT_LABEL[a.needs]}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ol>

        {items.length === 0 && !picker && <p className="rounded-2xl border border-dashed border-line-strong p-5 text-center text-sm text-muted">Inga övningar än.</p>}

        {picker ? (
          <ExercisePicker
            category={category}
            chosen={items.map((i) => i.slug)}
            equipment={props.equipment}
            maxLevel={props.maxLevel}
            showAll={props.showAll}
            onAdd={(slug) => change([...items, defaultItem(slug, category)])}
            onClose={() => setPicker(false)}
          />
        ) : (
          <Button type="button" variant="secondary" className="mt-3 w-full" onClick={() => setPicker(true)}>
            + Lägg till övning
          </Button>
        )}
      </section>

      <div className="mt-8 grid gap-3">
        <FormMessage error={error ?? startState.error} success={saved} />
        {props.start && mode !== "new" && items.length > 0 &&
          (props.activeWorkoutId ? (
            <Link href={`/pass/${props.activeWorkoutId}`} className="btn-red flex h-14 items-center justify-center rounded-[17px] font-semibold">
              Fortsätt passet som pågår
            </Link>
          ) : (
            <form onSubmit={onStart}>
              <input type="hidden" name="payload" value={payload} />
              <SubmitButton pending={starting} size="lg" pendingText="Startar…" className="w-full">
                {dirty ? "Starta med ändringarna" : "Starta passet"}
              </SubmitButton>
            </form>
          ))}
        {mode === "new" && (
          <Button type="button" size="lg" disabled={saving} onClick={() => save(false)}>
            {saving ? "Sparar…" : "Spara passet"}
          </Button>
        )}
        {mode === "own" && (dirty || !props.start) && (
          <Button type="button" variant={props.start ? "secondary" : "primary"} size={props.start ? "md" : "lg"} disabled={saving || !dirty} onClick={() => save(false)}>
            {saving ? "Sparar…" : dirty ? "Spara ändringarna" : "Inga ändringar"}
          </Button>
        )}
        {mode === "shared" && (
          <Button type="button" variant="secondary" disabled={saving} onClick={() => save(true)}>
            {saving ? "Sparar…" : "Spara som mitt eget pass"}
          </Button>
        )}
      </div>
    </>
  );
}

function ExercisePicker(props: {
  category: TemplateCategory;
  chosen: string[];
  equipment: Equipment;
  maxLevel: Level;
  showAll: boolean;
  onAdd: (slug: string) => void;
  onClose: () => void;
}) {
  const initialTab = EXERCISE_TABS.find((t) => t.key === props.category)?.key ?? EXERCISE_TABS[0].key;
  const [tab, setTab] = useState(initialTab);
  const [query, setQuery] = useState("");
  const [all, setAll] = useState(props.showAll);
  const list = useMemo(() => {
    const pool = all ? EXERCISES : EXERCISES.filter((e) => canDo(e, props.equipment, props.maxLevel));
    const t = EXERCISE_TABS.find((x) => x.key === tab)!;
    return query.trim()
      ? searchExercises(query, pool)
      : pool.filter((e) => inTab(t, e)).sort((a, b) => Number(Boolean(a.accessory)) - Number(Boolean(b.accessory)) || a.name.localeCompare(b.name, "sv"));
  }, [all, tab, query, props.equipment, props.maxLevel]);

  return (
    <div className="glass mt-3 rounded-[var(--radius-card)] border p-3" role="region" aria-label="Lägg till övning">
      <div className="flex items-center justify-between px-1 pb-2">
        <p className="font-semibold">Lägg till övning</p>
        <Button type="button" variant="ghost" size="sm" onClick={props.onClose}>
          Klar
        </Button>
      </div>
      <Input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Sök övning" aria-label="Sök övning" className="!h-11" />
      {!query && (
        <div className="-mx-3 mt-3 flex gap-2 overflow-x-auto px-3 pb-1 [scrollbar-width:none]">
          {EXERCISE_TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              aria-pressed={t.key === tab}
              onClick={() => setTab(t.key)}
              className={cx(
                "flex min-h-10 shrink-0 items-center rounded-2xl border px-3 text-sm font-semibold",
                t.key === tab ? "border-red/60 bg-red-soft" : "border-line-strong bg-surface-2/40 text-muted",
              )}
            >
              {t.name}
            </button>
          ))}
        </div>
      )}
      <ul className="mt-2 grid max-h-80 gap-1 overflow-y-auto">
        {list.map((e) => {
          const n = props.chosen.filter((s) => s === e.slug).length;
          return (
            <li key={e.slug}>
              <button
                type="button"
                onClick={() => props.onAdd(e.slug)}
                className="flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-left hover:bg-white/5"
                aria-label={`Lägg till ${e.name}`}
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{e.name}</span>
                  {e.accessory && <span className="block text-xs text-faint">Kompletterande</span>}
                </span>
                {n > 0 && <span className="text-sm font-semibold text-ok">✓{n > 1 ? ` ×${n}` : ""}</span>}
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-red-soft text-lg font-bold text-red">+</span>
              </button>
            </li>
          );
        })}
        {list.length === 0 && <li className="px-3 py-2 text-sm text-muted">Inga övningar hittades.</li>}
      </ul>
      {!props.showAll && (
        <label className="mt-2 flex min-h-11 items-center gap-2 px-1 text-sm text-muted">
          <input type="checkbox" checked={all} onChange={(e) => setAll(e.target.checked)} className="h-4 w-4 accent-[var(--color-red)]" />
          Visa övningar utöver min nivå och utrustning
        </label>
      )}
    </div>
  );
}
