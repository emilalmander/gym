import type { Metadata } from "next";
import Link from "next/link";
import { ConfirmButton } from "@/components/confirm-button";
import { BoardIcon, LockIcon } from "@/components/icons";
import { ProfileForm } from "@/components/profile-form";
import { Card, ListLink, PageHeader, SectionTitle, buttonClass } from "@/components/ui";
import { signOut } from "@/lib/actions/auth";
import { deleteAccount } from "@/lib/actions/profile";
import { requireProfile } from "@/lib/auth";

export const metadata: Metadata = { title: "Profil" };

export default async function ProfilePage() {
  const { profile } = await requireProfile();
  const coach = profile.role === "coach";

  return (
    <>
      <PageHeader eyebrow={coach ? "Tränare" : undefined} title={profile.display_name || "Min profil"} />

      <div className="grid gap-2">
        <ListLink
          href={coach ? "/tranare" : "/profil/lag"}
          title={coach ? "Mina lag" : "Mitt lag"}
          meta={coach ? "Grupper och koder" : "Gå med och välj vad tränaren ser"}
          leading={<BoardIcon className="h-5 w-5 text-red" />}
        />
        <ListLink href="/om-dina-data" title="Om dina data" leading={<LockIcon className="h-5 w-5 text-sky" />} />
      </div>

      {!coach && (
        <>
          <SectionTitle>Om dig</SectionTitle>
          <Card>
            <ProfileForm profile={profile} />
          </Card>
        </>
      )}

      <SectionTitle>Konto</SectionTitle>
      <Card className="grid gap-3">
        <a href="/profil/export" className={buttonClass("secondary")} download>
          Ladda ner all min data
        </a>
        <Link href="/profil/nytt-losenord" className={buttonClass("ghost")}>
          Byt lösenord
        </Link>
        <form action={signOut}>
          <button type="submit" className={buttonClass("ghost", "md", "w-full")}>
            Logga ut
          </button>
        </form>
      </Card>

      <details className="group mt-6 rounded-[var(--radius-card)] border border-danger/30 bg-surface">
        <summary className="cursor-pointer list-none p-5 font-semibold text-danger">
          Radera konto <span className="float-right group-open:rotate-180">⌄</span>
        </summary>
        <div className="grid gap-4 border-t border-danger/20 p-5">
          <p className="text-sm text-muted">Allt raderas direkt: profil, kalender, pass, set och mående. Det går inte att ångra.</p>
          <form action={deleteAccount}>
            <ConfirmButton message="Radera ditt konto och all din data? Det går inte att ångra." className={buttonClass("danger")}>
              Radera mitt konto
            </ConfirmButton>
          </form>
        </div>
      </details>
    </>
  );
}
