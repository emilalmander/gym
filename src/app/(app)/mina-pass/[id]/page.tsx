import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ConfirmButton } from "@/components/confirm-button";
import { MdBadge } from "@/components/md-badge";
import { Badge, FormMessage, PageHeader, buttonClass } from "@/components/ui";
import type { Equipment } from "@/content/ovningar";
import { deleteTemplate } from "@/lib/actions/templates";
import { requireProfile } from "@/lib/auth";
import { getCoachGroups, getGroupOverview } from "@/lib/data/lag";
import { getStartContext } from "@/lib/data/start-context";
import { getMyTemplate, getSharedTemplates, getTemplateShares } from "@/lib/data/templates";
import { maxLevelFor, type ExperienceKey } from "@/lib/focus";
import { getCategory } from "@/lib/templates";
import { uuid } from "@/lib/validation";
import { SharePanel } from "./share-panel";
import { TemplateEditor } from "../template-editor";

export const metadata: Metadata = { title: "Pass" };

export default async function TemplatePage({ params, searchParams }: PageProps<"/mina-pass/[id]">) {
  const { profile } = await requireProfile();
  const { id } = await params;
  const sp = await searchParams;
  if (!uuid.safeParse(id).success) notFound();
  const isCoach = profile.role === "coach";

  const own = await getMyTemplate(id);
  const shared = own || isCoach ? null : (await getSharedTemplates()).find((t) => t.id === id) ?? null;
  const template = own ?? shared;
  if (!template) notFound();

  const ctx = isCoach ? null : await getStartContext();
  const c = getCategory(template.category);

  let share = null;
  if (isCoach && own) {
    const [groups, shares] = await Promise.all([getCoachGroups(), getTemplateShares(id)]);
    const members = await Promise.all(groups.map((g) => getGroupOverview(g.id)));
    share = groups.map((g, i) => ({
      id: g.id,
      name: g.name,
      members: members[i].map((m) => ({ id: m.user_id, name: m.display_name })),
      shares: shares.filter((s) => s.group_id === g.id).map((s) => s.member_id),
    }));
  }

  return (
    <>
      <PageHeader
        title={template.name}
        crumb={template.name}
        back={{ href: shared ? "/mina-pass?visa=tranare" : "/mina-pass", label: shared ? "Från tränaren" : isCoach ? "Lagets pass" : "Mina pass" }}
      />
      <div className="-mt-3 mb-5 flex flex-wrap items-center gap-2">
        <MdBadge label={c.md ?? c.name} type={c.dayType} />
        {c.md && <span className="text-sm font-semibold text-muted">{c.name}</span>}
        {shared && <Badge tone="sky">{shared.personal ? `Från tränaren till dig · ${shared.group_name}` : `Från tränaren · ${shared.group_name}`}</Badge>}
      </div>
      {template.note && <p className="mb-5 whitespace-pre-line rounded-2xl border border-line bg-black/15 px-4 py-3 text-[15px] text-muted">{template.note}</p>}
      {sp.sparat === "1" && (
        <div className="mb-5">
          <FormMessage success={isCoach ? "Passet är sparat. Välj nedan vilka som ska få det." : "Passet är sparat i Mina pass."} />
        </div>
      )}

      {share && <SharePanel templateId={id} groups={share} />}

      <div className={share ? "mt-8" : undefined}>
        <TemplateEditor
          key={template.updated_at}
          mode={own ? "own" : "shared"}
          template={template}
          start={ctx?.start ?? null}
          activeWorkoutId={ctx?.activeWorkoutId ?? null}
          equipment={profile.equipment as Equipment}
          maxLevel={maxLevelFor(profile.experience as ExperienceKey)}
          showAll={isCoach}
        />
      </div>

      {own && (
        <form action={deleteTemplate} className="mt-10 text-center">
          <input type="hidden" name="id" value={id} />
          <ConfirmButton
            message={isCoach ? "Ta bort passet? Spelarna ser det inte längre." : "Ta bort passet?"}
            className={buttonClass("ghost", "sm", "text-danger")}
          >
            Ta bort passet
          </ConfirmButton>
        </form>
      )}
    </>
  );
}
