"use client";

import Link from "next/link";
import { startTransition, useMemo, useState } from "react";
import { MdBadge, Optional, TYPE_COLOR } from "@/components/md-badge";
import { Badge, Button, Card, FormMessage, cx } from "@/components/ui";
import { useActionForm } from "@/components/use-action-form";
import { SubmitButton } from "@/components/submit-button";
import { alternativesFor, EQUIPMENT_LABEL, getExercise, PREVENTION_BLOCKS, type Equipment, type PreventionKey } from "@/content/ovningar";
import { addFieldSession, deleteFieldSession, setPlayedLittle } from "@/lib/actions/calendar";
import { clearWellness, saveWellness, startWorkout } from "@/lib/actions/workout";
import { formatDate } from "@/lib/dates";
import { maxLevelFor, type ExperienceKey, type FocusKey } from "@/lib/focus";
import { DAY_TYPES, dayPurpose, type MdDay } from "@/lib/md";
import { describePrescription, QUALITY_TIP, suggestSession, type Wellness } from "@/lib/suggest";

const WD = ["Mån", "Tis", "Ons", "Tor", "Fre", "Lör", "Sön"];
const INTENSITY = { light: "lätt", normal: "normal", hard: "tuff" } as const;

type Props = {
  today: string;
  day: MdDay;
  week: MdDay[];
  profile: { experience: ExperienceKey; equipment: Equipment; mainFocus: FocusKey | null; complements: FocusKey[]; position: string | null };
  wellness: Wellness | null;
  completedWorkouts: number;
  recentRpe: number | null;
  doneToday: number;
  activeWorkoutId: string | null;
  afterMatch: { ids: string[]; playedLittle: boolean } | null;
  plannedGymId: string | null;
};

export function TodayView(props: Props) {
  const { day, profile } = props;
  const [wellness, setWellness] = useState<Partial<Wellness>>(props.wellness ?? {});
  const [blocks, setBlocks] = useState<PreventionKey[]>([]);
  const [swaps, setSwaps] = useState<Record<number, string>>({});
  const [swapOpen, setSwapOpen] = useState<number | null>(null);
  const [startState, onStart, starting] = useActionForm(startWorkout, {});

  const complete: Wellness | null = wellness.sleep && wellness.soreness && wellness.energy ? (wellness as Wellness) : null;
  const suggestion = useMemo(
    () =>
      suggestSession({
        type: day.type,
        experience: profile.experience,
        equipment: profile.equipment,
        mainFocus: profile.mainFocus,
        complements: profile.complements,
        position: profile.position,
        avoidHeavyLowerBody: day.avoidHeavyLowerBody,
        wellness: complete,
        completedWorkouts: props.completedWorkouts,
        extraBlocks: blocks,
        field: day.field,
        compressed: day.compressed,
        recentRpe: props.recentRpe,
      }),
    [day, profile, complete, props.completedWorkouts, props.recentRpe, blocks],
  );
  const items = suggestion.items.map((p, i) => (swaps[i] ? { ...p, slug: swaps[i] } : p));
  const isToday = day.date === props.today;
  const canLog = items.length > 0 && day.type !== "match";

  function rate(key: keyof Wellness, n: number) {
    const next = { ...wellness, [key]: wellness[key] === n ? undefined : n };
    setWellness(next);
    startTransition(async () => {
      if (next.sleep && next.soreness && next.energy) {
        await saveWellness({ check_date: day.date, sleep: next.sleep, soreness: next.soreness, energy: next.energy });
      } else if (props.wellness) {
        await clearWellness(day.date);
      }
    });
  }

  const payload = JSON.stringify({
    workout_date: day.date,
    md_label: day.label || "–",
    day_type: day.type,
    items: items.map(({ slug, sets, reps, rir, source }) => ({ slug, sets, reps, rir, source })),
  });

  return (
    <>
      <h1 className="font-display text-[36px] font-bold uppercase leading-[0.95] tracking-tight">
        {isToday ? "Idag" : formatDate(day.date, { weekday: "long", day: "numeric", month: "long" })}
      </h1>

      <WeekStrip week={props.week} selected={day.date} today={props.today} />

      {props.activeWorkoutId && (
        <Link href={`/pass/${props.activeWorkoutId}`} className="btn-red mt-4 flex h-14 items-center justify-center rounded-[17px] font-semibold">
          Fortsätt passet som pågår
        </Link>
      )}

      <Card className="mt-4">
        <div className="flex flex-wrap items-center gap-2">
          <MdBadge label={day.label} type={day.type} big />
          {DAY_TYPES[day.type].minutes && <Badge>{DAY_TYPES[day.type].minutes}</Badge>}
          {day.opponents.length > 0 && <Badge tone="red">{day.opponents.join(" · ")}</Badge>}
          {day.field && <Badge>Planträning, {INTENSITY[day.field]}</Badge>}
          {day.plannedGym && <Badge tone="orange">Eget gympass</Badge>}
        </div>
        <p className="mt-3 font-display text-2xl font-bold uppercase" style={{ color: day.type === "rest" ? undefined : TYPE_COLOR[day.type] }}>
          {DAY_TYPES[day.type].name}
        </p>
        <p className="mt-1 text-[15px] text-muted">{dayPurpose(day)}</p>
        {[...suggestion.notes, ...suggestion.tips.filter((t) => t !== QUALITY_TIP)].map((n) => (
          <p key={n} className="mt-3 rounded-2xl border border-amber/30 bg-amber-soft px-3.5 py-2.5 text-sm text-amber">
            {n}
          </p>
        ))}
        {props.doneToday > 0 && (
          <p className="mt-3 rounded-2xl border border-ok/40 bg-ok-soft px-3.5 py-2.5 text-sm text-ok">
            ✓ {props.doneToday === 1 ? "Ett pass" : `${props.doneToday} pass`} klart den här dagen.
          </p>
        )}
        {props.afterMatch && (
          <form action={setPlayedLittle} className="mt-4">
            {props.afterMatch.ids.map((id) => (
              <input key={id} type="hidden" name="id" value={id} />
            ))}
            <input type="hidden" name="value" value={props.afterMatch.playedLittle ? "0" : "1"} />
            <button
              type="submit"
              aria-pressed={props.afterMatch.playedLittle}
              className={cx(
                "min-h-11 rounded-2xl border px-4 text-sm font-semibold transition",
                props.afterMatch.playedLittle ? "border-red/60 bg-red-soft" : "border-line-strong bg-surface-2/40",
              )}
            >
              {props.afterMatch.playedLittle ? "✓ " : ""}Jag spelade lite eller inte alls
            </button>
          </form>
        )}
        {day.type === "rest" && <AddGymHere date={day.date} />}
        {props.plannedGymId && (
          <form action={deleteFieldSession} className="mt-3">
            <input type="hidden" name="id" value={props.plannedGymId} />
            <button type="submit" className="text-sm text-faint underline underline-offset-4">
              Ta bort eget gympass
            </button>
          </form>
        )}
      </Card>

      {day.session && (
        <section className="mt-8">
          <h2 className="mb-3 font-display text-lg font-bold uppercase tracking-wide">
            Hur mår du? <Optional />
          </h2>
          <Card className="grid gap-4">
            {(
              [
                ["sleep", "Sömn", "1 dålig · 5 bra"],
                ["energy", "Energi", "1 tom · 5 pigg"],
                ["soreness", "Ömhet", "1 inte öm · 5 mycket öm"],
              ] as const
            ).map(([k, label, hint]) => (
              <div key={k}>
                <p className="text-[15px] font-semibold">
                  {label} <span className="text-sm font-normal text-faint">{hint}</span>
                </p>
                <div className="mt-2 grid grid-cols-5 gap-2" role="group" aria-label={label}>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      aria-pressed={wellness[k] === n}
                      onClick={() => rate(k, n)}
                      className={cx(
                        "h-12 rounded-2xl border text-lg font-bold transition",
                        wellness[k] === n ? "border-red/60 bg-red-soft text-text" : "border-line-strong bg-surface-2/40 text-muted",
                      )}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>
            ))}
            <p className="text-sm text-faint">Privat. Delas aldrig, inte heller med tränaren.</p>
          </Card>
        </section>
      )}

      {items.length > 0 && (
        <section className="mt-8" id="passet">
          <div className="mb-3 flex items-baseline justify-between">
            <h2 className="font-display text-lg font-bold uppercase tracking-wide">
              {day.type === "match" ? "Uppvärmning" : day.type === "recovery" ? "Om du vill" : "Dagens pass"}
            </h2>
            {suggestion.minutes > 0 && <span className="text-sm text-muted">ca {suggestion.minutes} min</span>}
          </div>
          <div className="grid gap-2">
            {items.map((p, i) => {
              const e = getExercise(p.slug)!;
              const alts = swapOpen === i ? alternativesFor(p.slug, profile.equipment, maxLevelFor(profile.experience)) : [];
              return (
                <div key={i} className="glass rounded-[18px] border">
                  <div className="flex items-center gap-3 px-4 py-3">
                    <Link href={`/ovningar/${p.slug}`} className="min-w-0 flex-1">
                      <p className="truncate font-semibold">{e.name}</p>
                      <p className="text-sm text-muted">{describePrescription(p, e.perSide)}</p>
                    </Link>
                    {p.superset && <Badge tone="orange">Superset {p.superset}</Badge>}
                    {p.source === "fokus" && <Badge tone="red">Fokus</Badge>}
                    {p.source !== "bas" && p.source !== "fokus" && <Badge tone="sky">{PREVENTION_BLOCKS.find((b) => b.key === p.source)?.name}</Badge>}
                    {canLog && (
                      <Button type="button" variant="secondary" size="sm" aria-expanded={swapOpen === i} onClick={() => setSwapOpen(swapOpen === i ? null : i)}>
                        Byt
                      </Button>
                    )}
                  </div>
                  {swapOpen === i && (
                    <div className="grid gap-1.5 border-t border-line p-3">
                      {alts.length === 0 && <p className="px-1 text-sm text-muted">Ingen annan övning med samma rörelse passar din utrustning.</p>}
                      {alts.map((a) => (
                        <button
                          key={a.slug}
                          type="button"
                          onClick={() => {
                            setSwaps({ ...swaps, [i]: a.slug });
                            setSwapOpen(null);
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
              );
            })}
          </div>
        </section>
      )}

      {day.session && (
        <section className="mt-8">
          <h2 className="mb-3 font-display text-lg font-bold uppercase tracking-wide">
            Skadeförebyggande <Optional />
          </h2>
          <div className="flex flex-wrap gap-2">
            {PREVENTION_BLOCKS.map((b) => {
              const on = blocks.includes(b.key);
              return (
                <button
                  key={b.key}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setBlocks(on ? blocks.filter((x) => x !== b.key) : [...blocks, b.key])}
                  className={cx(
                    "min-h-11 rounded-2xl border px-4 text-sm font-semibold transition",
                    on ? "border-sky/60 bg-sky-soft" : "border-line-strong bg-surface-2/40 text-muted",
                  )}
                >
                  {on ? "✓ " : "+ "}
                  {b.name}
                </button>
              );
            })}
          </div>
        </section>
      )}

      {canLog && !props.activeWorkoutId && (
        <form onSubmit={onStart} className="mt-8 grid gap-3">
          <input type="hidden" name="payload" value={payload} />
          <FormMessage error={startState.error} />
          <SubmitButton pending={starting} size="lg" pendingText="Startar…">
            Starta passet
          </SubmitButton>
        </form>
      )}

      <p className="mt-8 text-center text-xs text-faint">Förslag, inte medicinska råd. Gör inget som gör ont.</p>
    </>
  );
}

function WeekStrip({ week, selected, today }: { week: MdDay[]; selected: string; today: string }) {
  return (
    <nav aria-label="Veckan" className="mt-4 grid grid-cols-7 gap-1.5">
      {week.map((d, i) => (
        <Link
          key={d.date}
          href={d.date === today ? "/idag" : `/idag?dag=${d.date}`}
          aria-current={d.date === selected ? "date" : undefined}
          className={cx(
            "flex flex-col items-center gap-1 rounded-2xl border py-2 transition",
            d.date === selected ? "border-red/60 bg-red-soft" : "border-line bg-surface/50 hover:border-line-strong",
          )}
        >
          <span className="text-[11px] font-semibold uppercase text-faint">{WD[i]}</span>
          <span className={cx("text-base font-bold", d.date === today && "text-red")}>{Number(d.date.slice(8))}</span>
          <MdBadge label={d.label} type={d.type} className="!min-w-0 !px-1 !text-[11px]" />
          <span aria-hidden className={cx("h-1 w-1 rounded-full", d.field ? (d.field === "hard" ? "bg-text" : "bg-faint") : "bg-transparent")} />
        </Link>
      ))}
    </nav>
  );
}

function AddGymHere({ date }: { date: string }) {
  const [state, onSubmit, pending] = useActionForm(addFieldSession, {});
  return (
    <form onSubmit={onSubmit} className="mt-4">
      <input type="hidden" name="session_date" value={date} />
      <input type="hidden" name="kind" value="gym" />
      <SubmitButton pending={pending} variant="secondary">
        + Gympass den här dagen
      </SubmitButton>
      <FormMessage error={state.error} />
    </form>
  );
}
