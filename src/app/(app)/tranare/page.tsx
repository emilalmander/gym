import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { BoardIcon } from "@/components/icons";
import { Card, EmptyState, FormMessage, ListLink, PageHeader, SectionTitle, TwoCol } from "@/components/ui";
import { requireProfile } from "@/lib/auth";
import { getCoachGroups } from "@/lib/data/lag";
import { formatInviteCode, NEVER_SHARED } from "@/lib/lag";
import { CreateGroupForm } from "./create-group-form";

export const metadata: Metadata = { title: "Mina lag" };

export default async function CoachPage({ searchParams }: PageProps<"/tranare">) {
  const { profile } = await requireProfile();
  if (profile.role !== "coach") redirect("/profil/lag");
  const { raderad } = await searchParams;
  const groups = await getCoachGroups();

  return (
    <>
      <PageHeader title="Mina lag" />
      {raderad && (
        <div className="mb-5">
          <FormMessage success="Gruppen är raderad." />
        </div>
      )}

      <TwoCol
        main={
          <>
            <SectionTitle>Grupper</SectionTitle>
            {groups.length === 0 ? (
              <EmptyState
                title="Du har inga grupper än"
                text="Skapa en grupp för ditt lag. Du får en kod som spelarna skriver in i sin app."
              />
            ) : (
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                {groups.map((g) => (
                  <ListLink
                    key={g.id}
                    href={`/tranare/${g.id}`}
                    leading={
                      <span className="btn-glass grid h-11 w-11 shrink-0 place-items-center rounded-2xl text-red">
                        <BoardIcon className="h-5 w-5" />
                      </span>
                    }
                    title={g.name}
                    meta={`${g.members === 1 ? "1 spelare" : `${g.members} spelare`} · kod ${formatInviteCode(g.invite_code)}`}
                  />
                ))}
              </div>
            )}
          </>
        }
        side={
          <>
            <SectionTitle>Ny grupp</SectionTitle>
            <Card>
              <CreateGroupForm />
            </Card>
            <SectionTitle>Så funkar det</SectionTitle>
            <Card className="grid gap-3 text-sm text-muted">
              <ol className="grid list-decimal gap-2 pl-5">
                <li>Skapa en grupp och dela koden (eller länken) med spelarna.</li>
                <li>Spelaren går med under Profil → Mitt lag och väljer själv vad du får se: antal pass per vecka och/eller sitt fokus.</li>
                <li>Här ser du det de delar.</li>
              </ol>
              <p className="text-faint">{NEVER_SHARED}</p>
            </Card>
          </>
        }
      />
    </>
  );
}
