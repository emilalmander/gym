import type { Metadata } from "next";
import { PageHeader } from "@/components/ui";
import type { Equipment } from "@/content/ovningar";
import { requireProfile } from "@/lib/auth";
import { maxLevelFor, type ExperienceKey } from "@/lib/focus";
import { TemplateEditor } from "../template-editor";

export const metadata: Metadata = { title: "Nytt pass" };

export default async function NewTemplatePage() {
  const { profile } = await requireProfile();
  const isCoach = profile.role === "coach";
  return (
    <>
      <PageHeader title="Nytt pass" back={{ href: "/mina-pass", label: isCoach ? "Lagets pass" : "Mina pass" }} />
      <TemplateEditor
        mode="new"
        start={null}
        activeWorkoutId={null}
        equipment={profile.equipment as Equipment}
        maxLevel={maxLevelFor(profile.experience as ExperienceKey)}
        showAll={isCoach}
      />
    </>
  );
}
