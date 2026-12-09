"use client";

import { useState } from "react";
import { SubmitButton } from "@/components/submit-button";
import { useActionForm } from "@/components/use-action-form";
import { FieldError, FormMessage, Input, Label, cx } from "@/components/ui";
import { joinGroup, updateSharing } from "@/lib/actions/lag";
import { formatInviteCode, NEVER_SHARED, SHARE_OPTIONS, type ShareKey } from "@/lib/lag";

type Shares = Record<ShareKey, boolean>;

/** Två tydliga val: vad tränaren får se. */
function ShareChoices({ defaults }: { defaults: Shares }) {
  const [value, setValue] = useState<Shares>(defaults);
  return (
    <fieldset className="grid gap-2">
      <legend className="mb-1.5 text-[15px] font-semibold">Vad får tränaren se?</legend>
      {SHARE_OPTIONS.map((o) => (
        <label
          key={o.key}
          className={cx(
            "flex cursor-pointer items-start gap-3 rounded-2xl border p-3.5 transition",
            value[o.key] ? "border-red/45 bg-red-soft" : "border-line bg-surface-2/40 hover:border-line-strong",
          )}
        >
          <input
            type="checkbox"
            name={o.key}
            checked={value[o.key]}
            onChange={(e) => setValue((v) => ({ ...v, [o.key]: e.target.checked }))}
            className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--color-red)]"
          />
          <span>
            <span className="block font-semibold">{o.label}</span>
            <span className="block text-sm text-muted">{o.text}</span>
          </span>
        </label>
      ))}
      <p className="mt-1 text-sm text-faint">{NEVER_SHARED}</p>
    </fieldset>
  );
}

export function JoinGroupForm({ defaultCode, defaultName }: { defaultCode: string; defaultName: string }) {
  const [state, onSubmit, pending] = useActionForm(joinGroup, {});
  return (
    <form onSubmit={onSubmit} className="grid gap-5" noValidate>
      <div>
        <Label htmlFor="code" hint="Du får den av din tränare.">
          Kod
        </Label>
        <Input
          id="code"
          name="code"
          defaultValue={defaultCode ? formatInviteCode(defaultCode) : ""}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          maxLength={12}
          className="font-display text-xl uppercase tracking-[0.12em]"
          data-required
        />
        <FieldError>{state.fieldErrors?.code}</FieldError>
      </div>
      <div>
        <Label htmlFor="member_name" hint="Så visas du för tränaren.">
          Ditt namn i gruppen
        </Label>
        <Input id="member_name" name="member_name" defaultValue={defaultName} maxLength={40} />
      </div>
      <ShareChoices defaults={{ share_sessions: true, share_focus: false }} />
      <FormMessage error={state.error} />
      <SubmitButton pending={pending} pendingText="Går med…" className="justify-self-start">
        Gå med
      </SubmitButton>
    </form>
  );
}

export function SharingForm({ groupId, name, defaults }: { groupId: string; name: string; defaults: Shares }) {
  const [state, onSubmit, pending] = useActionForm(updateSharing, {});
  return (
    <form onSubmit={onSubmit} className="grid gap-5" noValidate>
      <input type="hidden" name="group_id" value={groupId} />
      <ShareChoices defaults={defaults} />
      <div>
        <Label htmlFor={`name-${groupId}`}>Ditt namn i gruppen</Label>
        <Input id={`name-${groupId}`} name="member_name" defaultValue={name} maxLength={40} />
      </div>
      <FormMessage error={state.error} success={state.ok ? state.message : null} />
      <SubmitButton pending={pending} variant="secondary" className="justify-self-start">
        Spara val
      </SubmitButton>
    </form>
  );
}
