"use client";

import { useState } from "react";
import { Choice } from "@/components/choice";
import { SubmitButton } from "@/components/submit-button";
import { Card, FieldError, FormMessage, Input, Label, Select, cx } from "@/components/ui";
import { useActionForm } from "@/components/use-action-form";
import { addFieldSession, addMatch, addWeeklyFieldSessions } from "@/lib/actions/calendar";

type Tab = "match" | "training" | "gym";
const TABS: { key: Tab; label: string }[] = [
  { key: "match", label: "+ Match" },
  { key: "training", label: "+ Träning" },
  { key: "gym", label: "+ Eget gympass" },
];

export function CalendarForms({ today, open }: { today: string; open: boolean }) {
  const [tab, setTab] = useState<Tab | null>(open ? "match" : null);
  return (
    <div className="mb-2">
      <div className="grid grid-cols-3 gap-2">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            aria-expanded={tab === t.key}
            onClick={() => setTab(tab === t.key ? null : t.key)}
            className={cx(
              "min-h-12 rounded-2xl border px-2 text-sm font-semibold transition",
              tab === t.key ? "border-red/60 bg-red-soft" : "border-line-strong bg-surface-2/40",
            )}
          >
            {t.label}
          </button>
        ))}
      </div>
      {tab && (
        <Card className="mt-3">
          {tab === "match" && <MatchForm key="m" today={today} />}
          {tab === "training" && <TrainingForm key="t" today={today} />}
          {tab === "gym" && <GymForm key="g" today={today} />}
        </Card>
      )}
    </div>
  );
}

function MatchForm({ today }: { today: string }) {
  const [state, onSubmit, pending] = useActionForm(addMatch, {});
  return (
    <form onSubmit={onSubmit} className="grid gap-4" noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="match_date">Datum</Label>
          <Input id="match_date" name="match_date" type="date" defaultValue={today} />
          <FieldError>{state.fieldErrors?.match_date}</FieldError>
        </div>
        <div>
          <Label htmlFor="opponent">Mot vilka?</Label>
          <Input id="opponent" name="opponent" maxLength={80} autoComplete="off" />
          <FieldError>{state.fieldErrors?.opponent}</FieldError>
        </div>
      </div>
      <FormMessage error={state.error} success={state.ok ? state.message : null} />
      <SubmitButton pending={pending} className="justify-self-start">
        Lägg till match
      </SubmitButton>
    </form>
  );
}

function TrainingForm({ today }: { today: string }) {
  const [repeat, setRepeat] = useState(true);
  const [state, onSubmit, pending] = useActionForm(repeat ? addWeeklyFieldSessions : addFieldSession, {});
  return (
    <form onSubmit={onSubmit} className="grid gap-4" noValidate>
      <input type="hidden" name="kind" value="team" />
      <div>
        <Label htmlFor="session_date">Datum</Label>
        <Input id="session_date" name="session_date" type="date" defaultValue={today} />
        <FieldError>{state.fieldErrors?.session_date}</FieldError>
      </div>
      <fieldset>
        <legend className="mb-2 text-[15px] font-semibold">Hur tuff brukar den vara?</legend>
        <div className="grid grid-cols-3 gap-2">
          <Choice name="intensity" value="light">Lätt</Choice>
          <Choice name="intensity" value="normal" defaultChecked>Normal</Choice>
          <Choice name="intensity" value="hard">Tuff</Choice>
        </div>
      </fieldset>
      <div className="flex flex-wrap items-center gap-3">
        <label className="flex min-h-11 items-center gap-2 text-[15px]">
          <input type="checkbox" checked={repeat} onChange={(e) => setRepeat(e.target.checked)} className="h-5 w-5 accent-[var(--color-red)]" />
          Samma dag varje vecka
        </label>
        {repeat && (
          <Select name="weeks" defaultValue="8" aria-label="Antal veckor" className="!h-11 !w-auto">
            {[4, 8, 12, 16, 20].map((n) => (
              <option key={n} value={n}>
                {n} veckor
              </option>
            ))}
          </Select>
        )}
      </div>
      <FormMessage error={state.error} success={state.ok ? state.message : null} />
      <SubmitButton pending={pending} className="justify-self-start">
        Lägg till träning
      </SubmitButton>
    </form>
  );
}

function GymForm({ today }: { today: string }) {
  const [state, onSubmit, pending] = useActionForm(addFieldSession, {});
  return (
    <form onSubmit={onSubmit} className="grid gap-4" noValidate>
      <input type="hidden" name="kind" value="gym" />
      <div>
        <Label htmlFor="gym_date" hint="Räknas som en passdag när dina MD-pass fördelas.">
          Datum
        </Label>
        <Input id="gym_date" name="session_date" type="date" defaultValue={today} />
        <FieldError>{state.fieldErrors?.session_date}</FieldError>
      </div>
      <FormMessage error={state.error} success={state.ok ? state.message : null} />
      <SubmitButton pending={pending} className="justify-self-start">
        Lägg till gympass
      </SubmitButton>
    </form>
  );
}
