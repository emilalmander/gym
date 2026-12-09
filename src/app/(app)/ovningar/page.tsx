import type { Metadata } from "next";
import Link from "next/link";
import { MdBadge } from "@/components/md-badge";
import { ShowMore } from "@/components/show-more";
import { Badge, Card, Input, PageHeader, SectionTitle, cx } from "@/components/ui";
import {
  canDo,
  EQUIPMENT_LABEL,
  EXERCISE_TABS,
  EXERCISES,
  getTab,
  inTab,
  LEVEL_LABEL,
  PREVENTION_BLOCKS,
  searchExercises,
  type Equipment,
  type Exercise,
} from "@/content/ovningar";
import { requireProfile } from "@/lib/auth";
import { maxLevelFor, type ExperienceKey } from "@/lib/focus";
import type { DayType } from "@/lib/md";

export const metadata: Metadata = { title: "Övningar" };

const TAB_TYPE: Record<string, DayType> = { "MD+1": "heavy", "MD+2": "power", "MD-2": "explosive", "MD-1": "priming", Extra: "extra" };

export default async function ExercisesPage({ searchParams }: PageProps<"/ovningar">) {
  const { profile } = await requireProfile();
  const sp = await searchParams;
  const query = typeof sp.q === "string" ? sp.q.trim() : "";
  const tab = getTab(typeof sp.flik === "string" ? sp.flik : undefined);
  const equipment = profile.equipment as Equipment;
  const level = maxLevelFor(profile.experience as ExperienceKey);
  const all = sp.alla === "1" || profile.role === "coach";
  const pool = all ? EXERCISES : EXERCISES.filter((e) => canDo(e, equipment, level));
  const list = query ? searchExercises(query, pool) : pool.filter((e) => inTab(tab, e)).sort((a, b) => Number(Boolean(a.accessory)) - Number(Boolean(b.accessory)) || a.level - b.level || a.name.localeCompare(b.name, "sv"));
  const href = (params: Record<string, string | undefined>) => {
    const q = new URLSearchParams(Object.entries({ alla: all && profile.role !== "coach" ? "1" : undefined, ...params }).filter(([, v]) => v) as [string, string][]);
    const s = q.toString();
    return s ? `/ovningar?${s}` : "/ovningar";
  };

  return (
    <>
      <PageHeader title="Övningar" />
      <form role="search">
        <Input name="q" defaultValue={query} placeholder="Sök övning" aria-label="Sök övning" type="search" />
        {all && profile.role !== "coach" && <input type="hidden" name="alla" value="1" />}
      </form>

      {!query && (
        <nav aria-label="Passtyp" className="-mx-4 mt-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:-mx-6 sm:px-6 [scrollbar-width:none]">
          {EXERCISE_TABS.map((t) => (
            <Link
              key={t.key}
              href={href({ flik: t.key === EXERCISE_TABS[0].key ? undefined : t.key })}
              aria-current={t.key === tab.key ? "page" : undefined}
              className={cx(
                "flex min-h-11 shrink-0 items-center gap-2 rounded-2xl border px-3.5 text-sm font-semibold transition",
                t.key === tab.key ? "border-red/60 bg-red-soft text-text" : "border-line-strong bg-surface-2/40 text-muted",
              )}
            >
              {t.md && <MdBadge label={t.md} type={TAB_TYPE[t.md] ?? "extra"} className="!h-5 !min-w-0 !px-1 !text-[11px]" />}
              {t.name}
            </Link>
          ))}
        </nav>
      )}

      {profile.role !== "coach" && (
        <p className="mt-3 text-sm text-faint">
          {all ? "Visar alla övningar. " : `Visar det som passar ${EQUIPMENT_LABEL[equipment].toLowerCase()} och din vana. `}
          <Link href={all ? `/ovningar${tab.key !== EXERCISE_TABS[0].key ? `?flik=${tab.key}` : ""}` : href({ alla: "1", flik: tab.key !== EXERCISE_TABS[0].key ? tab.key : undefined })} className="underline underline-offset-4">
            {all ? "Bara mina" : "Visa alla"}
          </Link>
        </p>
      )}

      {!query && tab.key === "skadeforebyggande" && (
        <>
          <SectionTitle>Block med källor</SectionTitle>
          <div className="grid gap-2 sm:grid-cols-2">
            {PREVENTION_BLOCKS.map((b) => (
              <Link key={b.key} href={`/ovningar/block-${b.key}`} className="glass rounded-[18px] border px-4 py-3 transition hover:!border-line-strong">
                <p className="font-semibold">{b.name}</p>
                <p className="text-sm text-muted">{b.aim}</p>
              </Link>
            ))}
          </div>
          <SectionTitle>Övningar</SectionTitle>
        </>
      )}

      {!query && tab.dose && <p className="mt-4 text-sm text-muted">{tab.dose}</p>}

      {!query && tab.groups ? (
        tab.groups.map((g) => {
          const items = list.filter((e) => g.patterns.includes(e.pattern));
          if (!items.length) return null;
          return (
            <section key={g.name}>
              <SectionTitle>{g.name}</SectionTitle>
              <ShowMore className="grid gap-2" first={5} key={tab.key + g.name}>
                {items.map((e) => (
                  <ExerciseRow key={e.slug} e={e} />
                ))}
              </ShowMore>
            </section>
          );
        })
      ) : (
        <div className={cx(!(tab.key === "skadeforebyggande" && !query) && "mt-5")}>
          {list.length === 0 ? (
            <Card className="text-center text-muted">{query ? `Ingen övning matchar "${query}".` : "Inga övningar här för din utrustning."}</Card>
          ) : (
            <ShowMore className="grid gap-2" first={query ? 50 : 8} key={tab.key + query}>
              {list.map((e) => (
                <ExerciseRow key={e.slug} e={e} />
              ))}
            </ShowMore>
          )}
        </div>
      )}
    </>
  );
}

function ExerciseRow({ e }: { e: Exercise }) {
  return (
    <Link href={`/ovningar/${e.slug}`} className="glass flex items-center gap-3 rounded-[18px] border px-4 py-3 transition hover:!border-line-strong">
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold">{e.name}</span>
        <span className="block text-sm text-muted">{EQUIPMENT_LABEL[e.needs]}</span>
      </span>
      <Badge>{LEVEL_LABEL[e.level]}</Badge>
    </Link>
  );
}
