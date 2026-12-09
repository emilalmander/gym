import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge, Card, PageHeader, SectionTitle } from "@/components/ui";
import { alternativesFor, CATEGORY_LABEL, EQUIPMENT_LABEL, getBlock, getExercise, LEVEL_LABEL, type PreventionKey } from "@/content/ovningar";

export async function generateMetadata({ params }: PageProps<"/ovningar/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const block = slug.startsWith("block-") ? getBlock(slug.slice(6) as PreventionKey) : undefined;
  return { title: block?.name ?? getExercise(slug)?.name ?? "Övning" };
}

export default async function ExercisePage({ params }: PageProps<"/ovningar/[slug]">) {
  const { slug } = await params;
  if (slug.startsWith("block-")) return <BlockView blockKey={slug.slice(6)} />;
  const e = getExercise(slug);
  if (!e) notFound();
  const alts = alternativesFor(e.slug, "gym", 3).slice(0, 4);

  return (
    <>
      <PageHeader back={{ href: "/ovningar", label: "Övningar" }} crumb={e.name} title={e.name} />
      <div className="mb-5 flex flex-wrap gap-2">
        <Badge tone="red">{CATEGORY_LABEL[e.category]}</Badge>
        <Badge>{EQUIPMENT_LABEL[e.needs]}</Badge>
        <Badge>{LEVEL_LABEL[e.level]}</Badge>
      </div>
      <Card className="grid gap-5 text-[15px] leading-relaxed">
        <section>
          <h2 className="font-semibold">Så gör du</h2>
          <p className="mt-1 text-muted">{e.instruction}</p>
        </section>
        <section>
          <h2 className="font-semibold">Vanliga fel</h2>
          <ul className="mt-1 list-disc space-y-1 pl-5 text-muted">
            {e.mistakes.map((m) => (
              <li key={m}>{m}</li>
            ))}
          </ul>
        </section>
        <section>
          <h2 className="font-semibold">Därför hjälper den dig</h2>
          <p className="mt-1 text-muted">{e.why}</p>
        </section>
      </Card>
      {alts.length > 0 && (
        <>
          <SectionTitle>Liknande</SectionTitle>
          <div className="grid gap-2">
            {alts.map((a) => (
              <Link key={a.slug} href={`/ovningar/${a.slug}`} className="glass rounded-[18px] border px-4 py-3 transition hover:!border-line-strong">
                <span className="font-semibold">{a.name}</span> <span className="text-sm text-faint">· {EQUIPMENT_LABEL[a.needs]}</span>
              </Link>
            ))}
          </div>
        </>
      )}
    </>
  );
}

function BlockView({ blockKey }: { blockKey: string }) {
  const b = getBlock(blockKey as PreventionKey);
  if (!b) notFound();
  return (
    <>
      <PageHeader back={{ href: "/ovningar", label: "Övningar" }} crumb={b.name} title={b.name} subtitle={b.aim} />
      <Card className="mb-5 text-[15px]">
        <p className="font-semibold">Hur ofta</p>
        <p className="mt-1 text-muted">{b.dose}</p>
      </Card>
      <div className="grid gap-2">
        {b.items.map((i) => {
          const e = getExercise(i.slug);
          if (!e) return null;
          return (
            <Link key={i.slug} href={`/ovningar/${i.slug}`} className="glass flex items-center gap-3 rounded-[18px] border px-4 py-3 transition hover:!border-line-strong">
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{e.name}</span>
                <span className="block text-sm text-muted">
                  {i.sets} × {i.reps}
                  {e.perSide ? " per sida" : ""}
                </span>
              </span>
              <Badge>{LEVEL_LABEL[e.level]}</Badge>
            </Link>
          );
        })}
      </div>
      <SectionTitle>Källor</SectionTitle>
      <ul className="grid gap-2 text-sm text-muted">
        {b.sources.map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ul>
    </>
  );
}
