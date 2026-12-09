import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { ConfirmButton } from "@/components/confirm-button";
import { Badge, Card, EmptyState, FormMessage, PageHeader, SectionTitle, buttonClass, cx } from "@/components/ui";
import { deleteGroup, regenerateInviteCode, removeMember } from "@/lib/actions/lag";
import { requireProfile } from "@/lib/auth";
import { getCoachGroup, getGroupOverview } from "@/lib/data/lag";
import { relativeDay } from "@/lib/dates";
import { FOCUS, type FocusKey } from "@/lib/focus";
import { NEVER_SHARED, sessionsText, type OverviewRow } from "@/lib/lag";
import { InviteCode } from "./invite-card";
import { RenameGroupForm } from "./rename-group-form";

export const metadata: Metadata = { title: "Grupp" };

export default async function GroupPage({ params, searchParams }: PageProps<"/tranare/[id]">) {
  const { profile } = await requireProfile();
  if (profile.role !== "coach") redirect("/profil/lag");
  const { id } = await params;
  const { ny } = await searchParams;
  const group = await getCoachGroup(id);
  if (!group) notFound();

  const players = await getGroupOverview(id);
  const sharing = players.filter((p) => p.share_sessions);
  const active = sharing.filter((p) => (p.sessions_this_week ?? 0) > 0).length;

  return (
    <>
      <PageHeader
        back={{ href: "/tranare", label: "Mina lag" }}
        crumb={group.name}
        title={group.name}
        subtitle={
          players.length === 0
            ? "Ingen har gått med än."
            : `${players.length} spelare${sharing.length ? ` · ${active} av ${sharing.length} har tränat den här veckan` : ""}`
        }
      />

      {ny && (
        <div className="mb-5">
          <FormMessage success="Gruppen är skapad. Dela koden med spelarna – de skriver in den under Profil → Mitt lag." />
        </div>
      )}

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)] lg:items-start">
        <div className="min-w-0">

          <SectionTitle>Spelare</SectionTitle>
          {players.length === 0 ? (
            <EmptyState
              title="Väntar på spelare"
              text="När en spelare går med med koden syns hen här, med det hen valt att dela."
            />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
              {players.map((p) => (
                <PlayerCard key={p.user_id} player={p} groupId={id} />
              ))}
            </div>
          )}
        </div>

        <div className="min-w-0">
          <SectionTitle>Bjud in spelare</SectionTitle>
          <Card className="grid gap-4">
            <InviteCode code={group.invite_code} groupName={group.name} />
            <p className="text-sm text-muted">
              Spelaren skriver in koden under <strong className="text-text">Profil → Mitt lag</strong>.
            </p>
            <p className="text-sm text-faint">{NEVER_SHARED}</p>
            <form action={regenerateInviteCode}>
              <input type="hidden" name="id" value={id} />
              <ConfirmButton
                message="Skapa en ny kod? Den gamla slutar fungera. Spelare som redan är med påverkas inte."
                className={buttonClass("ghost", "sm", "!px-0")}
              >
                Skapa ny kod
              </ConfirmButton>
            </form>
          </Card>

          <details className="group mt-6 glass rounded-[var(--radius-card)] border">
            <summary className="cursor-pointer list-none p-5 font-semibold">
              Inställningar <span className="float-right text-faint group-open:rotate-180">⌄</span>
            </summary>
            <div className="grid gap-5 border-t border-line p-5">
              <RenameGroupForm id={id} name={group.name} />
              <form action={deleteGroup} className="border-t border-line pt-5">
                <input type="hidden" name="id" value={id} />
                <ConfirmButton
                  message={`Radera ${group.name}? Spelarna lämnar gruppen automatiskt. Deras egen data påverkas inte.`}
                  className={buttonClass("danger", "md")}
                >
                  Radera gruppen
                </ConfirmButton>
              </form>
            </div>
          </details>
        </div>
      </div>
    </>
  );
}

function PlayerCard({ player: p, groupId }: { player: OverviewRow; groupId: string }) {
  const thisWeek = p.share_sessions ? (p.sessions_this_week ?? 0) : null;
  return (
    <Card className="grid gap-4">
      <div className="flex items-start gap-3">
        <span
          aria-hidden
          className={cx(
            "mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full",
            thisWeek === null ? "bg-line-strong" : thisWeek > 0 ? "bg-ok shadow-[0_0_10px] shadow-ok/60" : "bg-amber/70",
          )}
        />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[17px] font-bold">{p.display_name}</p>
          <p className={cx("text-sm", p.share_sessions ? "text-muted" : "text-faint")}>{sessionsText(p)}</p>
        </div>
      </div>

      <div>
        <p className="mb-1 text-xs font-semibold uppercase tracking-[0.12em] text-faint">Fokus</p>
        {!p.share_focus ? (
          <p className="text-sm text-faint">Delar inte sitt fokus</p>
        ) : !p.main_focus ? (
          <p className="text-sm text-faint">Inget fokus valt</p>
        ) : (
          <ul className="grid gap-1 text-[15px]">
            <li className="font-semibold">
              {focusName(p.main_focus)} <Badge tone="red" className="ml-1 align-middle">Huvudfokus</Badge>
            </li>
            {(p.complement_focuses ?? []).map((c) => (
              <li key={c} className="text-muted">
                {focusName(c)}
              </li>
            ))}
          </ul>
        )}
      </div>

      <details className="group">
        <summary className="cursor-pointer list-none text-sm text-faint hover:text-muted">
          Med sedan {relativeDay(p.joined_at.slice(0, 10)).toLowerCase()} · Hantera
        </summary>
        <form action={removeMember} className="mt-3">
          <input type="hidden" name="group_id" value={groupId} />
          <input type="hidden" name="user_id" value={p.user_id} />
          <ConfirmButton
            message={`Ta bort ${p.display_name} ur gruppen? Spelarens egen data påverkas inte.`}
            className={buttonClass("danger", "sm")}
          >
            Ta bort ur gruppen
          </ConfirmButton>
        </form>
      </details>
    </Card>
  );
}

function focusName(key: string) {
  return FOCUS[key as FocusKey]?.name ?? key;
}
