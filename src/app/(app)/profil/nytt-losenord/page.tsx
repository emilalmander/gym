"use client";

import { useActionForm } from "@/components/use-action-form";

import { SubmitButton } from "@/components/submit-button";
import { FieldError, FormMessage, Input, Label, PageHeader } from "@/components/ui";
import { updatePassword } from "@/lib/actions/auth";

export default function NewPasswordPage() {
  const [state, onSubmit, pending] = useActionForm(updatePassword, {});
  return (
    <>
      <PageHeader back={{ href: "/profil", label: "Profil" }} title="Nytt lösenord" />
      <form onSubmit={onSubmit} className="grid gap-5" noValidate>
        <div>
          <Label htmlFor="password" hint="Minst 8 tecken.">
            Nytt lösenord
          </Label>
          <Input id="password" name="password" type="password" autoComplete="new-password" minLength={8} />
          <FieldError>{state.fieldErrors?.password}</FieldError>
        </div>
        <FormMessage error={state.error} success={state.message} />
        <SubmitButton pending={pending} size="lg">Spara lösenord</SubmitButton>
      </form>
    </>
  );
}
