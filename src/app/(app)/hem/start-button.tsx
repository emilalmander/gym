"use client";

import { SubmitButton } from "@/components/submit-button";
import { FormMessage } from "@/components/ui";
import { useActionForm } from "@/components/use-action-form";
import { startWorkout } from "@/lib/actions/workout";

export function StartButton({ payload }: { payload: string }) {
  const [state, onSubmit, pending] = useActionForm(startWorkout, {});
  return (
    <form onSubmit={onSubmit} className="grid gap-2">
      <input type="hidden" name="payload" value={payload} />
      <FormMessage error={state.error} />
      <SubmitButton pending={pending} size="lg" pendingText="Startar…">
        Starta passet
      </SubmitButton>
    </form>
  );
}
