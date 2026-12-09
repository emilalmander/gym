import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Logo } from "@/components/logo";
import { ProfileForm } from "@/components/profile-form";
import { getProfile } from "@/lib/auth";

export const metadata: Metadata = { title: "Kom igång" };

export default async function OnboardingPage() {
  const profile = await getProfile();
  if (!profile) redirect("/logga-in");
  if (profile.onboarded_at || profile.role === "coach") redirect("/idag");
  return (
    <main className="mx-auto max-w-2xl px-5 pb-16 pt-8">
      <Logo />
      <h1 className="mt-10 font-display text-4xl font-extrabold uppercase">Kom igång</h1>
      <div className="mt-8">
        <ProfileForm profile={profile} onboarding />
      </div>
    </main>
  );
}
