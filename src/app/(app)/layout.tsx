import Link from "next/link";
import type { ReactNode } from "react";
import { ActiveWorkoutBar } from "@/components/active-workout-bar";
import { BottomNav } from "@/components/app-nav";
import { UserIcon } from "@/components/icons";
import { Logo } from "@/components/logo";
import { requireProfile } from "@/lib/auth";
import { getActiveWorkout } from "@/lib/data/training";

/** Appens skal: toppbar, innehåll i en kolumn och flytande bottenmeny. Se docs/DESIGN.md. */
export default async function AppLayout({ children }: { children: ReactNode }) {
  const { profile } = await requireProfile();
  const coach = profile.role === "coach";
  const active = coach ? null : await getActiveWorkout();
  const initial = (profile.display_name || "?").slice(0, 1).toUpperCase();

  return (
    <div className="min-h-dvh">
      <header className="glass-bar sticky top-0 z-30 border-b border-line">
        <div className="mx-auto flex h-[60px] max-w-2xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link href={coach ? "/tranare" : "/hem"} aria-label="GAMEPLAN GYM – start">
            <Logo />
          </Link>
          <Link
            href="/profil"
            aria-label="Profil och inställningar"
            className="btn-glass grid h-9 w-9 place-items-center rounded-full text-sm font-bold text-text"
          >
            {initial || <UserIcon className="h-5 w-5" />}
          </Link>
        </div>
      </header>
      <main className="mx-auto max-w-2xl px-4 pb-44 pt-6 sm:px-6">{children}</main>
      <ActiveWorkoutBar workout={active ? { id: active.id, md_label: active.md_label, started_at: active.started_at } : null} />
      <BottomNav coach={coach} activeWorkoutId={active?.id ?? null} />
    </div>
  );
}
