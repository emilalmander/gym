"use client";

import { SubmitButton } from "@/components/submit-button";
import { useActionForm } from "@/components/use-action-form";
import { FieldError, FormMessage, Input, Label } from "@/components/ui";
import { renameGroup } from "@/lib/actions/lag";

export function RenameGroupForm({ id, name }: { id: string; name: string }) {
  const [state, onSubmit, pending] = useActionForm(renameGroup, {});
  return (
    <form onSubmit={onSubmit} className="grid gap-3" noValidate>
      <input type="hidden" name="id" value={id} />
      <div>
        <Label htmlFor="rename">Gruppens namn</Label>
        <Input id="rename" name="name" defaultValue={name} maxLength={40} />
        <FieldError>{state.fieldErrors?.name}</FieldError>
      </div>
      <FormMessage error={state.error} success={state.ok ? state.message : null} />
      <SubmitButton pending={pending} variant="secondary" className="justify-self-start">
        Byt namn
      </SubmitButton>
    </form>
  );
}
