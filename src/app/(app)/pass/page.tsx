import { redirect } from "next/navigation";
import { getActiveWorkout } from "@/lib/data/training";

/** Mittknappen: till passet som pågår, annars till dagens förslag. */
export default async function WorkoutIndex() {
  const active = await getActiveWorkout();
  redirect(active ? `/pass/${active.id}` : "/idag#passet");
}
