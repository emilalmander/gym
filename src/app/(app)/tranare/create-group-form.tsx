"use client";

import { SubmitButton } from "@/components/submit-button";
import { useActionForm } from "@/components/use-action-form";
import { FieldError, FormMessage, Input, Label } from "@/components/ui";
import { createGroup } from "@/lib/actions/lag";

export function CreateGroupForm() {
  const [state, onSubmit, pending] = useActionForm(createGroup, {});
  return (
    <form onSubmit={onSubmit} className="grid gap-4" noValidate>
      <div>
        <Label htmlFor="group-name">
          Gruppens namn
        </Label>
        <Input id="group-name" name="name" maxLength={40} placeholder="T.ex. F13 Lugi" autoComplete="off" data-required />
        <FieldError>{state.fieldErrors?.name}</FieldError>
      </div>
      <FormMessage error={state.error} />
      <SubmitButton pending={pending} pendingText="Skapar…" className="justify-self-start">
        Skapa grupp
      </SubmitButton>
    </form>
  );
}
