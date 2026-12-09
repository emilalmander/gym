import { z } from "zod";

/** Trimmar och gör tomma strängar till null. */
export const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Max ${max} tecken.`)
    .transform((v) => (v.length === 0 ? null : v))
    .nullable()
    .optional()
    .transform((v) => v ?? null);

export const requiredText = (max: number, message = "Fyll i det här fältet.") =>
  z.string().trim().min(1, message).max(max, `Max ${max} tecken.`);

export const uuid = z.uuid();
export const optionalUuid = z
  .union([z.uuid(), z.literal(""), z.null()])
  .optional()
  .transform((v) => (v ? v : null));

export const slug = z
  .union([z.string().regex(/^[a-z0-9-]{1,80}$/), z.literal(""), z.null()])
  .optional()
  .transform((v) => (v ? v : null));

export const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Ogiltigt datum.");

export type ActionState = {
  ok?: boolean;
  error?: string;
  message?: string;
  fieldErrors?: Record<string, string>;
};

export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "_";
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}

export function formObject(formData: FormData): Record<string, FormDataEntryValue> {
  const obj: Record<string, FormDataEntryValue> = {};
  formData.forEach((value, key) => {
    if (!(key in obj)) obj[key] = value;
  });
  return obj;
}

/** Säker intern omdirigering – tillåter bara relativa sökvägar inom appen. */
export function safeNext(next: unknown, fallback = "/idag"): string {
  if (typeof next !== "string") return fallback;
  if (!next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return fallback;
  return next;
}

/** Översätter vanliga databasfel till begriplig svenska. */
export function dbErrorMessage(error: { message?: string; code?: string } | null): string {
  if (!error) return "Något gick fel. Försök igen.";
  if (error.code === "P0001" && error.message) return error.message;
  if (error.code === "23505") return "Det finns redan en sådan post.";
  if (error.code === "23514") return "Något av värdena är ogiltigt.";
  if (error.code === "42501") return "Du har inte behörighet att göra det.";
  return "Något gick fel när vi sparade. Försök igen.";
}
