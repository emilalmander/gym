"use client";

import { useState } from "react";
import { Choice } from "@/components/choice";
import { SubmitButton } from "@/components/submit-button";
import { FieldError, FormMessage, Input, Label } from "@/components/ui";
import { useActionForm } from "@/components/use-action-form";
import { EQUIPMENT_LABEL, type Equipment } from "@/content/ovningar/types";
import { saveProfile } from "@/lib/actions/profile";
import { EXPERIENCE, FOCUS, FOCUS_KEYS, MAX_COMPLEMENTS, POSITIONS, type FocusKey } from "@/lib/focus";

export type ProfileValues = {
  display_name: string;
  birth_year: number | null;
  position: string | null;
  experience: string;
  equipment: string;
  main_focus: string | null;
  complement_focuses: string[];
};

const EQUIPMENT: Equipment[] = ["gym", "hemma", "kroppsvikt"];

function Group({ legend, optional, error, children }: { legend: string; optional?: boolean; error?: string; children: React.ReactNode }) {
  return (
    <fieldset>
      <legend className="mb-2 text-[15px] font-semibold">
        {legend}
        {optional && <span className="ml-1.5 text-xs font-normal text-faint">frivilligt</span>}
      </legend>
      {children}
      <FieldError>{error}</FieldError>
    </fieldset>
  );
}

/** Kom igång och Profil använder samma formulär. */
export function ProfileForm({ profile, onboarding = false }: { profile: ProfileValues; onboarding?: boolean }) {
  const [state, onSubmit, pending] = useActionForm(saveProfile, {});
  const [main, setMain] = useState<string>(profile.main_focus ?? "");
  const [complements, setComplements] = useState<string[]>(profile.complement_focuses.filter((c) => c !== profile.main_focus));
  const e = state.fieldErrors ?? {};

  return (
    <form onSubmit={onSubmit} className="grid gap-7" noValidate>
      {onboarding && <input type="hidden" name="onboarding" value="1" />}
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <Label htmlFor="display_name">Vad heter du?</Label>
          <Input id="display_name" name="display_name" defaultValue={profile.display_name} maxLength={60} autoComplete="given-name" />
          <FieldError>{e.display_name}</FieldError>
        </div>
        <div>
          <Label htmlFor="birth_year" optional>
            Födelseår
          </Label>
          <Input id="birth_year" name="birth_year" inputMode="numeric" defaultValue={profile.birth_year ?? ""} maxLength={4} placeholder="t.ex. 2010" />
          <FieldError>{e.birth_year}</FieldError>
        </div>
      </div>

      <Group legend="Var spelar du?" error={e.position}>
        <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
          {POSITIONS.map((p) => (
            <Choice key={p.code} name="position" value={p.code} defaultChecked={profile.position === p.code}>
              <span title={p.name}>{p.code}</span>
            </Choice>
          ))}
        </div>
      </Group>

      <Group legend="Hur van är du vid styrketräning?" error={e.experience}>
        <div className="grid gap-2 sm:grid-cols-3">
          {EXPERIENCE.map((x) => (
            <Choice key={x.key} name="experience" value={x.key} defaultChecked={profile.experience === x.key} sub={x.text} block>
              {x.name}
            </Choice>
          ))}
        </div>
      </Group>

      <Group legend="Var tränar du oftast?" error={e.equipment}>
        <div className="grid grid-cols-3 gap-2">
          {EQUIPMENT.map((k) => (
            <Choice key={k} name="equipment" value={k} defaultChecked={profile.equipment === k}>
              {EQUIPMENT_LABEL[k]}
            </Choice>
          ))}
        </div>
      </Group>

      <Group legend="Vad vill du bli bättre på?" optional error={e.main_focus}>
        <div className="grid grid-cols-2 gap-2">
          {FOCUS_KEYS.map((k) => (
            <Choice
              key={k}
              name="main_focus"
              value={k}
              checked={main === k}
              onChange={(on) => {
                if (!on) return;
                setMain(k);
                setComplements((c) => c.filter((x) => x !== k));
              }}
              sub={FOCUS[k].short}
              block
            >
              {FOCUS[k].name}
            </Choice>
          ))}
        </div>
        {main && (
          <button type="button" onClick={() => setMain("")} className="mt-2 text-sm text-faint underline underline-offset-4">
            Inget huvudfokus
          </button>
        )}
      </Group>

      {main && (
        <Group legend={`Något mer? Högst ${MAX_COMPLEMENTS}.`} optional error={e.complement_focuses}>
          <div className="flex flex-wrap gap-2">
            {FOCUS_KEYS.filter((k) => k !== main).map((k: FocusKey) => {
              const on = complements.includes(k);
              return (
                <Choice
                  key={k}
                  type="checkbox"
                  name="complement_focuses"
                  value={k}
                  checked={on}
                  disabled={!on && complements.length >= MAX_COMPLEMENTS}
                  onChange={(checked) => setComplements((c) => (checked ? [...c, k] : c.filter((x) => x !== k)))}
                >
                  {FOCUS[k].name}
                </Choice>
              );
            })}
          </div>
        </Group>
      )}

      <FormMessage error={state.error} success={state.ok ? state.message : null} />
      <SubmitButton pending={pending} size="lg" className={onboarding ? "" : "justify-self-start"}>
        {onboarding ? "Kom igång" : "Spara"}
      </SubmitButton>
    </form>
  );
}
