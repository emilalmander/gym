"use client";

import { useActionForm } from "@/components/use-action-form";
import Link from "next/link";

import { signIn } from "@/lib/actions/auth";
import { FieldError, FormMessage, Input, Label } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";

export function SignInForm({ next }: { next?: string }) {
  const [state, onSubmit, pending] = useActionForm(signIn, {});
  return (
    <form onSubmit={onSubmit} className="grid gap-5" noValidate>
      {next && <input type="hidden" name="next" value={next} />}
      <div>
        <Label htmlFor="email">E-post</Label>
        <Input id="email" name="email" type="email" autoComplete="email" required />
        <FieldError>{state.fieldErrors?.email}</FieldError>
      </div>
      <div>
        <Label htmlFor="password">Lösenord</Label>
        <Input id="password" name="password" type="password" autoComplete="current-password" required />
        <FieldError>{state.fieldErrors?.password}</FieldError>
      </div>
      <FormMessage error={state.error} />
      <SubmitButton pending={pending} size="lg" pendingText="Loggar in…">
        Logga in
      </SubmitButton>
      <Link href="/glomt-losenord" className="text-center text-sm text-muted hover:text-text">
        Glömt lösenordet?
      </Link>
    </form>
  );
}
