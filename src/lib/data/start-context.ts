import "server-only";
import { getActiveWorkout, getCalendar, toMdInput } from "@/lib/data/training";
import { addDays, todayISO, weekStartISO } from "@/lib/dates";
import { planDays } from "@/lib/md";

/**
 * Det ett sparat pass behöver för att startas idag: dagens MD-etikett (samma
 * som på Hem och Idag, eller "Extra" en dag utan gympass i planen) och om ett
 * pass redan pågår.
 */
export async function getStartContext() {
  const today = todayISO();
  const monday = weekStartISO(today);
  const [{ matches, field }, active] = await Promise.all([getCalendar(monday, addDays(monday, 6)), getActiveWorkout()]);
  const input = toMdInput(matches, field);
  const day = planDays(monday, 7, input.matches, input.field).find((d) => d.date === today);
  const md_label = day?.session && day.label ? day.label : "Extra";
  return { start: { workout_date: today, md_label }, activeWorkoutId: active?.id ?? null };
}
