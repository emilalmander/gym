"use client";

import Link from "next/link";
import { startTransition, useActionState, useCallback, useEffect, useRef, useState } from "react";
import { MdBadge, Optional } from "@/components/md-badge";
import { SubmitButton } from "@/components/submit-button";
import { Badge, Button, Card, FormMessage, Textarea, buttonClass, cx } from "@/components/ui";
import { alternativesFor, EQUIPMENT_LABEL, getExercise, PREVENTION_BLOCKS, type Equipment } from "@/content/ovningar";
import { addBlockToWorkout, deleteSet, deleteWorkout, finishWorkout, saveSets, swapExercise } from "@/lib/actions/workout";
import { maxLevelFor, type ExperienceKey } from "@/lib/focus";
import { DAY_TYPES, type DayType } from "@/lib/md";
import { enqueue, firstNumber, newId, parseNumber, readQueue, settle, writeQueue, type QueueOp } from "@/lib/set-queue";
import { describePrescription, QUALITY_TIP } from "@/lib/suggest";

type SavedSet = { id: string; set_index: number; weight_kg: number | null; reps: number | null; rir: number | null };
type ExerciseIn = {
  id: string;
  slug: string;
  source: string;
  target_sets: number;
  target_reps: string;
  target_rir: number | null;
  sets: SavedSet[];
};
type Row = { id: string; set_index: number; kg: string; reps: string; rir: number | null; done: boolean };

const MAX_SETS = 10;
const fmt = (n: number | null) => (n === null ? "" : String(n).replace(".", ","));

function initialRows(exercises: ExerciseIn[], queue: QueueOp[]): Record<string, Row[]> {
  const out: Record<string, Row[]> = {};
  const deleted = new Set(queue.flatMap((o) => (o.op === "delete" ? [o.id] : [])));
  for (const e of exercises) {
    const rows: Row[] = e.sets
      .filter((s) => !deleted.has(s.id))
      .map((s) => ({ id: s.id, set_index: s.set_index, kg: fmt(s.weight_kg), reps: fmt(s.reps), rir: s.rir, done: true }));
    // Set som bockats av men inte nått servern än.
    for (const o of queue) {
      if (o.op !== "save" || o.set.workout_exercise_id !== e.id) continue;
      const row = { id: o.set.id, set_index: o.set.set_index, kg: fmt(o.set.weight_kg), reps: fmt(o.set.reps), rir: o.set.rir, done: true };
      const i = rows.findIndex((r) => r.id === row.id);
      if (i >= 0) rows[i] = row;
      else rows.push(row);
    }
    rows.sort((a, b) => a.set_index - b.set_index);
    for (let n = 1; rows.length < e.target_sets; n++) {
      if (!rows.some((r) => r.set_index === n)) rows.push({ id: newId(), set_index: n, kg: "", reps: "", rir: null, done: false });
      rows.sort((a, b) => a.set_index - b.set_index);
    }
    out[e.id] = rows;
  }
  return out;
}

export function WorkoutLogger({
  workout,
  exercises,
  last,
  profile,
}: {
  workout: { id: string; md_label: string; day_type: DayType; workout_date: string };
  exercises: ExerciseIn[];
  last: Record<string, { weight_kg: number | null; reps: number | null }>;
  profile: { experience: ExperienceKey; equipment: Equipment };
}) {
  const [rows, setRows] = useState<Record<string, Row[]>>(() => initialRows(exercises, []));
  const [pending, setPending] = useState(0);
  const [online, setOnline] = useState(true);
  const [swapOpen, setSwapOpen] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  // Senast använda övningen fälls inte ihop direkt (så att man hinner fylla i reps kvar).
  const [touched, setTouched] = useState<string | null>(null);
  const flushing = useRef(false);

  const flush = useCallback(async () => {
    if (flushing.current) return;
    flushing.current = true;
    try {
      let q = readQueue(localStorage, workout.id);
      while (q.length) {
        const saves = q.flatMap((o) => (o.op === "save" ? [o.set] : []));
        const deletes = q.flatMap((o) => (o.op === "delete" ? [o.id] : []));
        const done = new Set<string>();
        if (saves.length) {
          const res = await saveSets(saves);
          if (!res.ok) break;
          res.saved.forEach((id) => done.add(id));
        }
        for (const id of deletes) {
          const res = await deleteSet(id);
          if (res.ok) done.add(id);
        }
        // Ändringar som gjorts medan vi skickade ligger kvar.
        const now = readQueue(localStorage, workout.id);
        const sent = new Map(q.map((o) => [o.op === "save" ? o.set.id : o.id, JSON.stringify(o)]));
        const stillSame = new Set([...done].filter((id) => now.some((o) => (o.op === "save" ? o.set.id : o.id) === id && JSON.stringify(o) === sent.get(id))));
        q = settle(now, stillSame);
        writeQueue(localStorage, workout.id, q);
        if (done.size === 0) break;
      }
      setPending(q.length);
      setOnline(true);
    } catch {
      setOnline(false);
      setPending(readQueue(localStorage, workout.id).length);
    } finally {
      flushing.current = false;
    }
  }, [workout.id]);

  useEffect(() => {
    // Hämta osparade set från förra gången sidan var öppen (t.ex. utan nät) och skicka dem.
    const start = window.setTimeout(() => {
      const q = readQueue(localStorage, workout.id);
      setPending(q.length);
      if (q.length) setRows(initialRows(exercises, q));
      setOnline(navigator.onLine);
      void flush();
    }, 0);
    const onOnline = () => void flush();
    const onOffline = () => setOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    const timer = window.setInterval(() => {
      if (readQueue(localStorage, workout.id).length) void flush();
    }, 10_000);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      window.clearTimeout(start);
      window.clearInterval(timer);
    };
    // exercises ändras bara när sidan laddas om.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flush, workout.id]);

  function push(op: QueueOp) {
    const q = enqueue(readQueue(localStorage, workout.id), op);
    writeQueue(localStorage, workout.id, q);
    setPending(q.length);
    void flush();
  }

  function update(exId: string, rowId: string, patch: Partial<Row>, save = false) {
    const row = { ...rows[exId].find((r) => r.id === rowId)!, ...patch };
    setRows((all) => ({ ...all, [exId]: all[exId].map((r) => (r.id === rowId ? { ...r, ...patch } : r)) }));
    if (save && row.done) {
      push({
        op: "save",
        set: { id: row.id, workout_exercise_id: exId, set_index: row.set_index, weight_kg: parseNumber(row.kg), reps: parseNumber(row.reps), rir: row.rir },
      });
    }
  }

  function toggle(ex: ExerciseIn, row: Row) {
    setTouched(ex.id);
    const e = getExercise(ex.slug);
    if (row.done) {
      update(ex.id, row.id, { done: false });
      push({ op: "delete", id: row.id });
      return;
    }
    const reps = row.reps || (e?.unit === "reps" || e?.unit === "sek" ? String(firstNumber(ex.target_reps) ?? "") : "");
    const kg = row.kg || (e?.loadable && last[ex.slug]?.weight_kg ? fmt(last[ex.slug].weight_kg) : "");
    update(ex.id, row.id, { done: true, reps, kg, rir: row.rir ?? ex.target_rir }, true);
  }

  function addSet(exId: string) {
    setRows((all) => {
      const list = all[exId];
      if (list.length >= MAX_SETS) return all;
      const prev = list[list.length - 1];
      const index = Math.max(0, ...list.map((r) => r.set_index)) + 1;
      return { ...all, [exId]: [...list, { id: newId(), set_index: index, kg: prev?.kg ?? "", reps: prev?.reps ?? "", rir: null, done: false }] };
    });
  }

  const all = Object.values(rows).flat();
  const ticked = all.filter((r) => r.done).length;
  // Första övningen som inte är klar markeras som "nu".
  const currentId = exercises.find((ex) => {
    const list = rows[ex.id] ?? [];
    const d = list.filter((r) => r.done).length;
    return !(d >= Math.min(ex.target_sets, list.length) && d > 0);
  })?.id;

  return (
    <>
      <div className="glass-bar sticky top-[60px] z-20 -mx-4 -mt-6 mb-5 flex items-center justify-between gap-3 border-b border-line px-4 py-2.5 text-sm sm:-mx-6 sm:px-6">
        <span className="font-semibold">
          {ticked} av {all.length} set
        </span>
        {pending === 0 ? (
          <span className="text-ok" role="status">
            ✓ Sparat
          </span>
        ) : (
          <span className="text-amber" role="status">
            {online ? `Sparar ${pending} set…` : `${pending} set sparas när nätet är tillbaka`}
          </span>
        )}
      </div>

      <div className="flex items-center gap-3">
        <MdBadge label={workout.md_label} type={workout.day_type} big />
        <h1 className="font-display text-[30px] font-bold uppercase leading-none tracking-tight">{DAY_TYPES[workout.day_type].name}</h1>
      </div>
      <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-white/10" aria-hidden>
        <div className="h-full rounded-full bg-red transition-all" style={{ width: `${all.length ? Math.round((ticked / all.length) * 100) : 0}%` }} />
      </div>
      <ul className="mt-3 grid gap-1 text-sm text-muted">
        <li>Bocka av varje set med ✓ – det sparas direkt.</li>
        <li>{QUALITY_TIP}</li>
        <li>Du kan lämna sidan. Passet fortsätter och syns på Hem.</li>
      </ul>

      <div className="mt-6 grid gap-3">
        {exercises.map((ex, n) => {
          const e = getExercise(ex.slug);
          if (!e) return null;
          const list = rows[ex.id] ?? [];
          const anyDone = list.some((r) => r.done);
          const doneCount = list.filter((r) => r.done).length;
          const complete = doneCount >= Math.min(ex.target_sets, list.length) && doneCount > 0;
          const isCurrent = ex.id === currentId;
          const showRows = !complete || expanded[ex.id] || ex.id === touched;
          const prev = last[ex.slug];
          const alts = swapOpen === ex.id ? alternativesFor(ex.slug, profile.equipment, maxLevelFor(profile.experience)) : [];
          const unit = e.unit === "reps" ? "Reps" : e.unit === "sek" ? "Sek" : "Min";
          return (
            <Card key={ex.id} className={cx("!p-4", complete && "!border-ok/40", isCurrent && "!border-red/60")}>
              <div className="flex items-start gap-3">
                <span
                  aria-hidden
                  className={cx(
                    "grid h-8 w-8 shrink-0 place-items-center rounded-full text-sm font-bold",
                    complete ? "bg-ok-soft text-ok" : isCurrent ? "btn-red" : "bg-white/10 text-muted",
                  )}
                >
                  {complete ? "✓" : n + 1}
                </span>
                <Link href={`/ovningar/${ex.slug}`} className="min-w-0 flex-1">
                  <p className="text-[17px] font-bold">{e.name}</p>
                  <p className="text-sm text-muted">
                    {describePrescription({ slug: ex.slug, sets: ex.target_sets, reps: ex.target_reps, rir: ex.target_rir, source: "bas" }, e.perSide)}
                  </p>
                  {prev && (prev.weight_kg || prev.reps) && (
                    <p className="text-sm text-faint">
                      Förra gången: {[prev.weight_kg ? `${fmt(prev.weight_kg)} kg` : null, prev.reps ? `${prev.reps}` : null].filter(Boolean).join(" × ")}
                    </p>
                  )}
                </Link>
                <span className={cx("shrink-0 pt-1 text-sm font-semibold", complete ? "text-ok" : "text-muted")}>
                  {doneCount}/{list.length}
                </span>
                {ex.source !== "bas" && ex.source !== "fokus" && <Badge tone="sky">{PREVENTION_BLOCKS.find((b) => b.key === ex.source)?.name}</Badge>}
                {!anyDone && (
                  <Button type="button" variant="secondary" size="sm" aria-expanded={swapOpen === ex.id} onClick={() => setSwapOpen(swapOpen === ex.id ? null : ex.id)}>
                    Byt
                  </Button>
                )}
              </div>

              {swapOpen === ex.id && (
                <div className="mt-3 grid gap-1.5 rounded-2xl border border-line p-2">
                  {alts.length === 0 && <p className="p-2 text-sm text-muted">Ingen annan övning med samma rörelse passar din utrustning.</p>}
                  {alts.map((a) => (
                    <form key={a.slug} action={swapExercise}>
                      <input type="hidden" name="id" value={ex.id} />
                      <input type="hidden" name="workout_id" value={workout.id} />
                      <input type="hidden" name="slug" value={a.slug} />
                      <button type="submit" className="flex min-h-11 w-full items-center justify-between rounded-xl px-3 text-left hover:bg-white/5">
                        <span className="font-semibold">{a.name}</span>
                        <span className="text-sm text-faint">{EQUIPMENT_LABEL[a.needs]}</span>
                      </button>
                    </form>
                  ))}
                </div>
              )}

              {complete && ex.id !== touched && (
                <button type="button" onClick={() => setExpanded({ ...expanded, [ex.id]: !expanded[ex.id] })} className="mt-2 h-9 text-sm font-semibold text-muted hover:text-text">
                  {expanded[ex.id] ? "Dölj set" : "Visa set"}
                </button>
              )}
              {showRows && (
              <>
              <div className="mt-3 grid grid-cols-[28px_1fr_1fr_56px] gap-2 px-0.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-faint">
                <span>Set</span>
                <span>{e.loadable ? "Vikt kg" : ""}</span>
                <span>{unit}</span>
                <span className="text-center">Klart</span>
              </div>
              <div className="mt-1 grid gap-2">
                {list.map((r, j) => (
                  <div key={r.id}>
                    <div className="grid grid-cols-[28px_1fr_1fr_56px] items-center gap-2">
                      <span className="text-center font-bold text-muted">{j + 1}</span>
                      {e.loadable ? (
                        <input
                          inputMode="decimal"
                          aria-label={`${e.name}, vikt set ${j + 1}`}
                          placeholder={prev?.weight_kg ? fmt(prev.weight_kg) : "kg"}
                          value={r.kg}
                          onChange={(ev) => update(ex.id, r.id, { kg: ev.target.value })}
                          onBlur={() => r.done && update(ex.id, r.id, {}, true)}
                          className="h-14 w-full rounded-2xl border border-line-strong bg-[#0a0406]/50 text-center text-lg font-semibold focus:border-red focus:outline-none"
                        />
                      ) : (
                        <span />
                      )}
                      <input
                        inputMode="numeric"
                        aria-label={`${e.name}, ${unit.toLowerCase()} set ${j + 1}`}
                        placeholder={String(firstNumber(ex.target_reps) ?? "")}
                        value={r.reps}
                        onChange={(ev) => update(ex.id, r.id, { reps: ev.target.value })}
                        onBlur={() => r.done && update(ex.id, r.id, {}, true)}
                        className="h-14 w-full rounded-2xl border border-line-strong bg-[#0a0406]/50 text-center text-lg font-semibold focus:border-red focus:outline-none"
                      />
                      <button
                        type="button"
                        aria-pressed={r.done}
                        aria-label={`${e.name}, set ${j + 1} klart`}
                        onClick={() => toggle(ex, r)}
                        className={cx(
                          "h-14 rounded-2xl border text-2xl font-bold transition active:scale-95",
                          r.done ? "btn-red border-transparent" : "border-line-strong bg-surface-2/40 text-faint",
                        )}
                      >
                        ✓
                      </button>
                    </div>
                    {r.done && ex.target_rir !== null && (
                      <div className="mt-2 flex items-center gap-1.5 pl-[36px]">
                        <span className="mr-1 text-xs text-faint">Reps kvar</span>
                        {[0, 1, 2, 3, 4].map((n) => (
                          <button
                            key={n}
                            type="button"
                            aria-pressed={r.rir === n}
                            onClick={() => update(ex.id, r.id, { rir: n }, true)}
                            className={cx(
                              "h-10 min-w-10 rounded-xl border px-2 text-sm font-semibold",
                              r.rir === n ? "border-red/60 bg-red-soft" : "border-line bg-surface-2/40 text-muted",
                            )}
                          >
                            {n === 4 ? "4+" : n}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
              {list.length < MAX_SETS && (
                <button type="button" onClick={() => addSet(ex.id)} className="mt-2 h-10 text-sm font-semibold text-muted hover:text-text">
                  + Set
                </button>
              )}
              </>
              )}
            </Card>
          );
        })}
      </div>

      <section className="mt-8">
        <h2 className="mb-3 font-display text-lg font-bold uppercase tracking-wide">
          Lägg till <Optional />
        </h2>
        <div className="flex flex-wrap gap-2">
          {PREVENTION_BLOCKS.map((b) => (
            <form key={b.key} action={addBlockToWorkout}>
              <input type="hidden" name="workout_id" value={workout.id} />
              <input type="hidden" name="block" value={b.key} />
              <button type="submit" className="min-h-11 rounded-2xl border border-line-strong bg-surface-2/40 px-4 text-sm font-semibold text-muted hover:text-text">
                + {b.name}
              </button>
            </form>
          ))}
        </div>
      </section>

      <Finish workoutId={workout.id} pending={pending} flush={flush} />
    </>
  );
}

function Finish({ workoutId, pending, flush }: { workoutId: string; pending: number; flush: () => Promise<void> }) {
  const [state, dispatch, finishing] = useActionState(finishWorkout, {});
  const [rpe, setRpe] = useState<number | null>(null);
  const [blocked, setBlocked] = useState(false);
  const [cancel, setCancel] = useState(false);

  return (
    <section className="mt-10">
      <h2 className="mb-3 font-display text-lg font-bold uppercase tracking-wide">Klar?</h2>
      <Card>
        <form
          onSubmit={async (ev) => {
            ev.preventDefault();
            const data = new FormData(ev.currentTarget);
            await flush();
            if (readQueue(localStorage, workoutId).length) {
              setBlocked(true);
              return;
            }
            setBlocked(false);
            startTransition(() => dispatch(data));
          }}
          className="grid gap-5"
        >
          <input type="hidden" name="id" value={workoutId} />
          <input type="hidden" name="session_rpe" value={rpe ?? ""} />
          <fieldset>
            <legend className="mb-2 text-[15px] font-semibold">
              Hur tungt kändes passet? <Optional />
            </legend>
            <div className="grid grid-cols-5 gap-2">
              {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
                <button
                  key={n}
                  type="button"
                  aria-pressed={rpe === n}
                  onClick={() => setRpe(rpe === n ? null : n)}
                  className={cx("h-11 rounded-xl border font-semibold", rpe === n ? "border-red/60 bg-red-soft" : "border-line bg-surface-2/40 text-muted")}
                >
                  {n}
                </button>
              ))}
            </div>
            <p className="mt-1.5 text-xs text-faint">1 väldigt lätt · 10 maximalt</p>
          </fieldset>
          <div>
            <label htmlFor="note" className="mb-1.5 block text-[15px] font-semibold">
              Något att komma ihåg? <Optional />
            </label>
            <Textarea id="note" name="note" rows={2} maxLength={1000} />
          </div>
          {blocked && <FormMessage error={`${pending} set är inte sparade än. Avsluta när du har nät igen – inget försvinner.`} />}
          <FormMessage error={state.error} />
          <SubmitButton pending={finishing} size="lg" pendingText="Sparar…">
            Avsluta passet
          </SubmitButton>
        </form>
      </Card>

      <div className="mt-6 text-center">
        {!cancel ? (
          <button type="button" onClick={() => setCancel(true)} className="h-11 text-sm text-faint underline underline-offset-4">
            Avbryt passet
          </button>
        ) : (
          <form action={deleteWorkout} className="grid gap-2">
            <input type="hidden" name="id" value={workoutId} />
            <input type="hidden" name="from" value="pass" />
            <p className="text-sm text-muted">Passet och alla set raderas.</p>
            <div className="flex justify-center gap-2">
              <button type="button" onClick={() => setCancel(false)} className={buttonClass("secondary", "sm")}>
                Nej, fortsätt
              </button>
              <button type="submit" className={buttonClass("danger", "sm")}>
                Ja, radera passet
              </button>
            </div>
          </form>
        )}
      </div>
    </section>
  );
}
