"use client";

import { useActionForm } from "@/components/use-action-form";
import Link from "next/link";

import { signUp } from "@/lib/actions/auth";
import { FieldError, FormMessage, Input, Label } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";

export function SignUpForm() {
  const [state, onSubmit, pending] = useActionForm(signUp, {});

  if (state.ok) {
    return <FormMessage success={state.message} />;
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-5" noValidate>
      <div>
        <Label htmlFor="display_name">
          Namn
        </Label>
        <Input id="display_name" name="display_name" autoComplete="given-name" maxLength={60} placeholder="Förnamn eller smeknamn" required />
        <FieldError>{state.fieldErrors?.display_name}</FieldError>
      </div>
      <div>
        <Label htmlFor="email">E-post</Label>
        <Input id="email" name="email" type="email" autoComplete="email" required />
        <FieldError>{state.fieldErrors?.email}</FieldError>
      </div>
      <div>
        <Label htmlFor="password" hint="Minst 8 tecken.">
          Lösenord
        </Label>
        <Input id="password" name="password" type="password" autoComplete="new-password" minLength={8} required />
        <FieldError>{state.fieldErrors?.password}</FieldError>
      </div>

      <div className="rounded-2xl border border-line bg-surface p-4 text-sm leading-relaxed text-muted">
        <p>
          Det du loggar i GAMEPLAN GYM är <span className="font-semibold text-text">privat</span>. Ingen annan – inte heller
          en tränare – ser dina pass, vikter eller ditt mående. Du väljer själv vad en tränare får se.
        </p>
        <p className="mt-2">
          Är du under 16 år? Prata gärna med en vårdnadshavare innan du skapar ett konto.
        </p>
        <label className="mt-4 flex items-start gap-3 text-text">
          <input type="checkbox" name="privacy_ack" className="mt-1 h-5 w-5 accent-red" required />
          <span>
            Jag har läst{" "}
            <Link href="/om-dina-data" target="_blank" className="underline underline-offset-4">
              hur mina uppgifter hanteras
            </Link>
            .
          </span>
        </label>
        <FieldError>{state.fieldErrors?.privacy_ack}</FieldError>
      </div>

      <FormMessage error={state.error} />
      <SubmitButton pending={pending} size="lg" pendingText="Skapar konto…">
        Skapa konto
      </SubmitButton>
    </form>
  );
}
