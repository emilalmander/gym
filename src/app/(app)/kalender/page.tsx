import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { MdBadge } from "@/components/md-badge";
import { Card, FormMessage, PageHeader, SectionTitle, buttonClass, cx } from "@/components/ui";
import { deleteFieldSession, deleteMatch } from "@/lib/actions/calendar";
import { requireProfile } from "@/lib/auth";
import { getCalendar, toMdInput } from "@/lib/data/training";
import { addDays, formatDate, isoWeekNumber, todayISO, weekStartISO } from "@/lib/dates";
import { DAY_TYPES, planDays } from "@/lib/md";
import { CalendarForms } from "./calendar-forms";

export const metadata: Metadata = { title: "Kalender" };

const WD = ["Mån", "Tis", "Ons", "Tor", "Fre", "Lör", "Sön"];
const INTENSITY = { light: "lätt", normal: "normal", hard: "tuff" } as const;
const WEEKS = 3;

export default async function CalendarPage({ searchParams }: PageProps<"/kalender">) {
  const { profile } = await requireProfile();
  if (profile.role === "coach") redirect("/tranare");
  const sp = await searchParams;
  const offset = Math.max(-26, Math.min(26, Number(sp.v) || 0));
  const today = todayISO();
  const from = addDays(weekStartISO(today), offset * 7);
  const to = addDays(from, WEEKS * 7 - 1);

  const { matches, field } = await getCalendar(from, to);
  const input = toMdInput(matches, field);
  const days = planDays(from, WEEKS * 7, input.matches, input.field);
  const empty = !matches.some((m) => m.match_date >= today) && !field.some((f) => f.session_date >= today);

  return (
    <>
      <PageHeader title="Kalender" />

      {sp.ny && (
        <div className="mb-5">
          <FormMessage success="Klart! Lägg in din nästa match och lagets träningar, så planeras dina gympass efter dem." />
        </div>
      )}

      <CalendarForms today={today} open={empty} />

      {Array.from({ length: WEEKS }, (_, w) => {
        const week = days.slice(w * 7, w * 7 + 7);
        return (
          <section key={w}>
            <SectionTitle>
              Vecka {isoWeekNumber(week[0].date)}{" "}
              <span className="font-sans text-sm font-normal normal-case tracking-normal text-faint">
                {formatDate(week[0].date)} – {formatDate(week[6].date)}
              </span>
            </SectionTitle>
            <Card className="!p-0">
              <ul className="divide-y divide-line">
                {week.map((d, i) => {
                  const dayMatches = matches.filter((m) => m.match_date === d.date);
                  const dayField = field.filter((f) => f.session_date === d.date);
                  return (
                    <li key={d.date} className={cx("flex gap-3 px-4 py-3", d.date === today && "bg-red-soft/40")}>
                      <Link href={d.date === today ? "/idag" : `/idag?dag=${d.date}`} className="flex w-[92px] shrink-0 items-start gap-2">
                        <span className="w-9">
                          <span className="block text-[11px] font-semibold uppercase text-faint">{WD[i]}</span>
                          <span className={cx("block text-lg font-bold leading-tight", d.date === today && "text-red")}>{Number(d.date.slice(8))}</span>
                        </span>
                        <MdBadge label={d.label} type={d.type} />
                      </Link>
                      <div className="grid min-w-0 flex-1 gap-1 text-sm">
                        {d.session && <span className="font-semibold">{DAY_TYPES[d.type].name}</span>}
                        {d.type === "recovery" && <span className="text-sky">Återhämtning</span>}
                        {dayMatches.map((m) => (
                          <Row key={m.id} id={m.id} action={deleteMatch} label={`Ta bort matchen mot ${m.opponent}`}>
                            <span className="font-semibold text-red">Match: {m.opponent}</span>
                          </Row>
                        ))}
                        {dayField.map((f) => (
                          <Row key={f.id} id={f.id} action={deleteFieldSession} label="Ta bort">
                            <span className="text-muted">
                              {f.kind === "gym" ? "Eget gympass" : `Planträning, ${INTENSITY[f.intensity as keyof typeof INTENSITY]}`}
                            </span>
                          </Row>
                        ))}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </Card>
          </section>
        );
      })}

      <div className="mt-6 flex justify-between">
        <Link href={`/kalender?v=${offset - WEEKS}`} className={buttonClass("secondary", "sm")}>
          ← Tidigare
        </Link>
        {offset !== 0 && (
          <Link href="/kalender" className={buttonClass("ghost", "sm")}>
            Idag
          </Link>
        )}
        <Link href={`/kalender?v=${offset + WEEKS}`} className={buttonClass("secondary", "sm")}>
          Senare →
        </Link>
      </div>
    </>
  );
}

function Row({ id, action, label, children }: { id: string; action: (f: FormData) => Promise<void>; label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-2">
      {children}
      <form action={action}>
        <input type="hidden" name="id" value={id} />
        <button type="submit" aria-label={label} className="grid h-8 w-8 place-items-center rounded-lg text-faint hover:bg-white/5 hover:text-danger">
          ×
        </button>
      </form>
    </div>
  );
}
