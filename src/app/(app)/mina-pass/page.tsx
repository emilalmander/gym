import type { Metadata } from "next";
import Link from "next/link";
import { MdBadge } from "@/components/md-badge";
import { Badge, ButtonLink, EmptyState, PageHeader, cx } from "@/components/ui";
import { getExercise } from "@/content/ovningar";
import { requireProfile } from "@/lib/auth";
import { getMyTemplates, getShareCounts, getSharedTemplates, type Template } from "@/lib/data/templates";
import { getCategory, TEMPLATE_CATEGORIES } from "@/lib/templates";

export const metadata: Metadata = { title: "Mina pass" };

export default async function TemplatesPage({ searchParams }: PageProps<"/mina-pass">) {
  const { profile } = await requireProfile();
  const isCoach = profile.role === "coach";
  const sp = await searchParams;
  const fromCoach = !isCoach && sp.visa === "tranare";
  const category = typeof sp.kategori === "string" ? sp.kategori : undefined;

  const [mine, shared, shareCounts] = await Promise.all([
    getMyTemplates(),
    isCoach ? Promise.resolve([]) : getSharedTemplates(),
    isCoach ? getShareCounts() : Promise.resolve({} as Record<string, number>),
  ]);
  const source: (Template & { group_name?: string; personal?: boolean })[] = fromCoach ? shared : mine;
  const list = category ? source.filter((t) => t.category === category) : source;
  const used = new Set(source.map((t) => t.category));
  const href = (params: Record<string, string | undefined>) => {
    const q = new URLSearchParams(Object.entries({ visa: fromCoach ? "tranare" : undefined, kategori: category, ...params }).filter(([, v]) => v) as [string, string][]);
    const s = q.toString();
    return s ? `/mina-pass?${s}` : "/mina-pass";
  };

  return (
    <>
      <PageHeader
        title={isCoach ? "Lagets pass" : "Mina pass"}
        subtitle={isCoach ? "Gör pass och dela dem med hela laget eller enskilda spelare." : "Spara egna pass och kör pass från tränaren."}
        action={
          <ButtonLink href="/mina-pass/nytt" size="md" className="shrink-0 whitespace-nowrap">
            + Nytt pass
          </ButtonLink>
        }
      />

      {!isCoach && (
        <nav aria-label="Visa" className="grid grid-cols-2 gap-1 rounded-2xl border border-line-strong bg-black/20 p-1">
          {[
            { key: undefined, label: "Mina", count: mine.length },
            { key: "tranare", label: "Från tränaren", count: shared.length },
          ].map((t) => {
            const on = (t.key === "tranare") === fromCoach;
            return (
              <Link
                key={t.label}
                href={href({ visa: t.key, kategori: undefined })}
                aria-current={on ? "page" : undefined}
                className={cx("flex h-11 items-center justify-center gap-2 rounded-xl text-[15px] font-semibold transition", on ? "btn-red" : "text-muted hover:text-text")}
              >
                {t.label}
                <span className={cx("rounded-md px-1.5 text-xs", on ? "bg-black/20" : "bg-white/10")}>{t.count}</span>
              </Link>
            );
          })}
        </nav>
      )}

      {used.size > 1 && (
        <nav aria-label="Kategori" className="-mx-4 mt-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:-mx-6 sm:px-6 [scrollbar-width:none]">
          <Chip href={href({ kategori: undefined })} on={!category}>
            Alla
          </Chip>
          {TEMPLATE_CATEGORIES.filter((c) => used.has(c.key)).map((c) => (
            <Chip key={c.key} href={href({ kategori: c.key })} on={category === c.key}>
              {c.name}
            </Chip>
          ))}
        </nav>
      )}

      <div className="mt-5 grid gap-3">
        {list.length === 0 &&
          (fromCoach ? (
            <EmptyState title="Inga pass från tränaren än" text="När din tränare delar ett pass med laget eller med dig syns det här." />
          ) : (
            <EmptyState
              title={category ? "Inga pass i den här kategorin" : "Inga sparade pass än"}
              text={isCoach ? "Gör ett pass och dela det med laget." : "Bygg ett pass med övningar från banken och spara det, så kan du starta det när du vill."}
              action={<ButtonLink href="/mina-pass/nytt">+ Nytt pass</ButtonLink>}
            />
          ))}
        {list.map((t) => {
          const c = getCategory(t.category);
          const names = t.items.map((i) => getExercise(i.slug)?.name).filter(Boolean);
          const shares = shareCounts[t.id] ?? 0;
          return (
            <Link key={t.id} href={`/mina-pass/${t.id}`} className="glass block rounded-[var(--radius-card)] border p-4 transition hover:bg-surface-2/40">
              <div className="flex items-center gap-2">
                <MdBadge label={c.md ?? c.name} type={c.dayType} />
                {c.md && <span className="text-sm font-semibold text-muted">{c.name}</span>}
                <span className="ml-auto text-sm text-faint">{t.items.length} övn.</span>
              </div>
              <p className="mt-2 text-lg font-semibold">{t.name}</p>
              <p className="mt-0.5 line-clamp-2 text-sm text-muted">{names.join(" · ")}</p>
              {(t.group_name || (isCoach && shares > 0)) && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {t.group_name && <Badge tone="sky">{t.personal ? "Till dig" : t.group_name}</Badge>}
                  {isCoach && shares > 0 && <Badge tone="sky">Delat</Badge>}
                </div>
              )}
            </Link>
          );
        })}
      </div>
    </>
  );
}

function Chip({ href, on, children }: { href: string; on: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      aria-current={on ? "page" : undefined}
      className={cx(
        "flex min-h-10 shrink-0 items-center rounded-2xl border px-3.5 text-sm font-semibold transition",
        on ? "border-red/60 bg-red-soft text-text" : "border-line-strong bg-surface-2/40 text-muted",
      )}
    >
      {children}
    </Link>
  );
}
