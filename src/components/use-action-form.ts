"use client";

import { startTransition, useActionState, type FormEvent } from "react";

/**
 * Som useActionState, men formuläret töms inte automatiskt efter att
 * Server Action har körts. Det gör att det spelaren skrivit finns kvar
 * om valideringen säger nej. Formulär som ska tömmas efter lyckad
 * sparning gör det själva (t.ex. med form.reset()).
 */
export function useActionForm<S>(action: (state: Awaited<S>, formData: FormData) => S | Promise<S>, initial: Awaited<S>) {
  const [state, dispatch, pending] = useActionState(action, initial);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLElement | null;
    const formData = new FormData(event.currentTarget, submitter);
    startTransition(() => dispatch(formData));
  }

  return [state, onSubmit, pending] as const;
}
