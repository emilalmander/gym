"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { fieldErrors, formObject, safeNext, type ActionState } from "@/lib/validation";

const signUpSchema = z.object({
  display_name: z.string().trim().min(1, "Skriv ditt namn eller smeknamn.").max(60, "Max 60 tecken."),
  email: z.email("Ange en giltig e-postadress.").trim().toLowerCase(),
  password: z.string().min(8, "Lösenordet behöver vara minst 8 tecken.").max(72, "Max 72 tecken."),
  privacy_ack: z.literal("on", { error: "Du behöver läsa och godkänna hur dina uppgifter hanteras." }),
});

export async function signUp(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = signUpSchema.safeParse(formObject(formData));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      data: { display_name: parsed.data.display_name, privacy_ack: "true" },
    },
  });

  if (error) {
    if (error.code === "user_already_exists") return { error: "Det finns redan ett konto med den e-postadressen." };
    if (error.code === "weak_password") return { fieldErrors: { password: "Välj ett starkare lösenord." } };
    return { error: "Kontot kunde inte skapas just nu. Försök igen om en stund." };
  }

  if (data.session) redirect("/kom-igang");
  return {
    ok: true,
    message: "Kontot är skapat. Logga in för att komma igång.",
  };
}

const signInSchema = z.object({
  email: z.email("Ange en giltig e-postadress.").trim().toLowerCase(),
  password: z.string().min(1, "Skriv ditt lösenord."),
  next: z.string().optional(),
});

export async function signIn(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = signInSchema.safeParse(formObject(formData));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });
  if (error) {
    if (error.code === "email_not_confirmed") {
      return { error: "Kontot är inte aktiverat än. Prata med den som driver appen." };
    }
    return { error: "Fel e-postadress eller lösenord." };
  }
  redirect(safeNext(parsed.data.next, "/idag"));
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}

const newPasswordSchema = z.object({
  password: z.string().min(8, "Lösenordet behöver vara minst 8 tecken.").max(72, "Max 72 tecken."),
});

export async function updatePassword(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = newPasswordSchema.safeParse(formObject(formData));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return { error: "Lösenordet kunde inte ändras. Försök igen." };
  return { ok: true, message: "Ditt lösenord är ändrat." };
}
