import type { Metadata } from "next";
import Link from "next/link";
import { ShowMore } from "@/components/show-more";
import { Badge, Card, Input, PageHeader, SectionTitle } from "@/components/ui";
import { CATEGORY_LABEL, CATEGORY_ORDER, canDo, EQUIPMENT_LABEL, EXERCISES, LEVEL_LABEL, PREVENTION_BLOCKS, searchExercises, type Equipment } from "@/content/ovningar";
import { requireProfile } from "@/lib/auth";
import { maxLevelFor, type ExperienceKey } from "@/lib/focus";

export const metadata: Metadata = { title: "Övningar" };

export default async function ExercisesPage({ searchParams }: PageProps<"/ovningar">) {
  const { profile } = await requireProfile();
  const { q, alla } = await searchParams;
  const query = typeof q === "string" ? q.trim() : "";
  const equipment = profile.equipment as Equipment;
  const level = maxLevelFor(profile.experience as ExperienceKey);
  const all = alla === "1" || profile.role === "coach";
  const pool = all ? EXERCISES : EXERCISES.filter((e) => canDo(e, equipment, level));
  const list = query ? searchExercises(query, pool) : pool;

  return (
    <>
      <PageHeader title="Övningar" />
      <form className="flex gap-2" role="search">
        <Input name="q" defaultValue={query} placeholder="Sök övning" aria-label="Sök övning" type="search" />
        {all && <input type="hidden" name="alla" value="1" />}
      </form>
      {profile.role !== "coach" && (
        <p className="mt-2 text-sm text-faint">
          {all ? "Visar alla övningar. " : `Visar det som passar ${EQUIPMENT_LABEL[equipment].toLowerCase()} och din vana. `}
          <Link href={all ? "/ovningar" : "/ovningar?alla=1"} className="underline underline-offset-4">
            {all ? "Bara mina" : "Visa alla"}
          </Link>
        </p>
      )}

      {!query && (
        <>
          <SectionTitle>Skadeförebyggande block</SectionTitle>
          <div className="grid gap-2 sm:grid-cols-2">
            {PREVENTION_BLOCKS.map((b) => (
              <Link key={b.key} href={`/ovningar/block-${b.key}`} className="glass rounded-[18px] border px-4 py-3 transition hover:!border-line-strong">
                <p className="font-semibold">{b.name}</p>
                <p className="text-sm text-muted">{b.aim}</p>
              </Link>
            ))}
          </div>
        </>
      )}

      {CATEGORY_ORDER.map((cat) => {
        const items = list.filter((e) => e.category === cat);
        if (!items.length) return null;
        return (
          <section key={cat}>
            <SectionTitle>{CATEGORY_LABEL[cat]}</SectionTitle>
            <ShowMore className="grid gap-2" first={query ? 50 : 3}>
              {items.map((e) => (
                <Link key={e.slug} href={`/ovningar/${e.slug}`} className="glass flex items-center gap-3 rounded-[18px] border px-4 py-3 transition hover:!border-line-strong">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{e.name}</span>
                    <span className="block text-sm text-muted">{EQUIPMENT_LABEL[e.needs]}</span>
                  </span>
                  <Badge>{LEVEL_LABEL[e.level]}</Badge>
                </Link>
              ))}
            </ShowMore>
          </section>
        );
      })}
      {list.length === 0 && <Card className="mt-6 text-center text-muted">Ingen övning matchar &quot;{query}&quot;.</Card>}
    </>
  );
}
