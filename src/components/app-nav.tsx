"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ComponentType, type SVGProps } from "react";
import { BarbellIcon, BoardIcon, CalendarIcon, ChartIcon, GridIcon, HomeIcon, ListIcon, LockIcon, PlanIcon, TodayIcon, UserIcon } from "./icons";
import { cx } from "./ui";

type Item = { href: string; label: string; Icon: ComponentType<SVGProps<SVGSVGElement>>; match: string[]; text?: string };

const S = {
  idag: { href: "/idag", label: "Idag", Icon: TodayIcon, match: ["/idag"], text: "Dagens pass och mående" },
  kalender: { href: "/kalender", label: "Kalender", Icon: CalendarIcon, match: ["/kalender"], text: "Matcher och träningar" },
  utveckling: { href: "/utveckling", label: "Utveckling", Icon: ChartIcon, match: ["/utveckling"], text: "Kurvor och historik" },
  ovningar: { href: "/ovningar", label: "Övningar", Icon: ListIcon, match: ["/ovningar"], text: "Övningar per passtyp" },
  pass: { href: "/mina-pass", label: "Mina pass", Icon: PlanIcon, match: ["/mina-pass"], text: "Egna pass och från tränaren" },
  lagpass: { href: "/mina-pass", label: "Pass", Icon: PlanIcon, match: ["/mina-pass"] },
  lag: { href: "/profil/lag", label: "Mitt lag", Icon: BoardIcon, match: ["/profil/lag"], text: "Lag och delning" },
  profil: { href: "/profil", label: "Profil", Icon: UserIcon, match: ["/profil"], text: "Om dig och dina data" },
  data: { href: "/om-dina-data", label: "Om dina data", Icon: LockIcon, match: ["/om-dina-data"], text: "Vad som sparas" },
  tranare: { href: "/tranare", label: "Mina lag", Icon: BoardIcon, match: ["/tranare"] },
} satisfies Record<string, Item>;

const isIn = (pathname: string, item: Item) => item.match.some((p) => pathname === p || pathname.startsWith(p + "/"));

/**
 * Flytande glasmeny längst ner: två mål på varje sida och en rund, upphöjd
 * Hem-knapp i mitten – samma som i GAMEPLAN. På hemsidan öppnar mittknappen
 * "Alla sidor".
 */
export function BottomNav({ coach = false, activeWorkoutId }: { coach?: boolean; activeWorkoutId?: string | null }) {
  const pathname = usePathname();
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === pathname;

  if (coach) {
    return (
      <nav aria-label="Huvudmeny" className={shell("w-[min(440px,calc(100%-16px))]")}>
        <ul className="grid grid-cols-4">
          {[S.tranare, S.lagpass, S.ovningar, S.profil].map((item) => (
            <li key={item.href}>
              <NavItem item={item} active={isIn(pathname, item)} />
            </li>
          ))}
        </ul>
      </nav>
    );
  }

  const onHome = pathname === "/hem";
  return (
    <>
      {open && <AllPages onClose={() => setOpenOn(null)} activeWorkoutId={activeWorkoutId ?? null} />}
      <nav aria-label="Huvudmeny" className={shell("w-[min(560px,calc(100%-16px))]")}>
        <ul className="grid grid-cols-[1fr_1fr_76px_1fr_1fr] items-end">
          {[S.idag, S.kalender].map((item) => (
            <li key={item.href}>
              <NavItem item={item} active={isIn(pathname, item)} />
            </li>
          ))}
          <li className="flex justify-center">
            {onHome ? (
              <button
                type="button"
                aria-expanded={open}
                aria-haspopup="dialog"
                onClick={() => setOpenOn(open ? null : pathname)}
                className="group flex flex-col items-center gap-1 pb-1.5"
              >
                <Orb active>{open ? <span className="text-2xl leading-none">×</span> : <GridIcon className="h-7 w-7" />}</Orb>
                <span className="text-[11.5px] font-semibold text-red">{open ? "Stäng" : "Alla sidor"}</span>
              </button>
            ) : (
              <Link href="/hem" className="group flex flex-col items-center gap-1 pb-1.5" aria-label="Hem">
                <Orb>
                  <HomeIcon className="h-7 w-7" />
                </Orb>
                <span className="text-[11.5px] font-semibold text-muted group-hover:text-text">Hem</span>
              </Link>
            )}
          </li>
          {[S.utveckling, S.ovningar].map((item) => (
            <li key={item.href}>
              <NavItem item={item} active={isIn(pathname, item)} />
            </li>
          ))}
        </ul>
      </nav>
    </>
  );
}

function shell(width: string) {
  return cx(
    "glass fixed bottom-[calc(env(safe-area-inset-bottom)+10px)] left-1/2 z-40 -translate-x-1/2 rounded-[28px] border !border-line-strong px-1.5 pb-1 pt-1",
    width,
  );
}

function Orb({ children, active = false }: { children: React.ReactNode; active?: boolean }) {
  return (
    <span
      aria-hidden
      className={cx(
        "btn-red -mt-7 grid h-[62px] w-[62px] place-items-center rounded-full border-4 border-[#2a1015] transition group-active:scale-95",
        active && "shadow-[0_0_0_2px_rgb(255_51_70/0.5),0_14px_30px_-10px_rgb(255_51_70/0.9)]",
      )}
    >
      {children}
    </span>
  );
}

function NavItem({ item, active }: { item: Item; active: boolean }) {
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={cx(
        "flex min-h-[58px] flex-col items-center justify-center gap-1 rounded-[22px] px-0.5 text-[11px] font-semibold tracking-[-0.015em] transition max-[360px]:text-[10px] sm:text-xs",
        active ? "bg-white/10 text-red shadow-[inset_0_1px_0_rgb(255_255_255/0.12)]" : "text-faint hover:text-muted",
      )}
    >
      <item.Icon className="h-[26px] w-[26px]" />
      <span className="max-w-full truncate">{item.label}</span>
    </Link>
  );
}

/** "Alla sidor" – öppnas från Hem-knappen när man redan är på hemsidan. */
function AllPages({ onClose, activeWorkoutId }: { onClose: () => void; activeWorkoutId: string | null }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const pages: Item[] = [
    activeWorkoutId
      ? { href: `/pass/${activeWorkoutId}`, label: "Passet", Icon: BarbellIcon, match: [], text: "Fortsätt passet som pågår" }
      : { ...S.idag, label: "Starta pass", Icon: BarbellIcon, text: "Dagens förslag" },
    S.pass,
    S.idag,
    S.kalender,
    S.utveckling,
    S.ovningar,
    S.lag,
    S.profil,
    S.data,
  ];

  return (
    <div role="dialog" aria-label="Alla sidor" className="fixed inset-0 z-40">
      <button type="button" aria-label="Stäng" onClick={onClose} className="absolute inset-0 bg-black/55 backdrop-blur-[2px]" />
      <div className="glass absolute bottom-[calc(env(safe-area-inset-bottom)+96px)] left-1/2 w-[min(560px,calc(100%-16px))] -translate-x-1/2 rounded-[26px] border !border-line-strong p-3">
        <p className="px-2 pb-2 pt-1 text-xs font-semibold uppercase tracking-[0.14em] text-faint">Alla sidor</p>
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {pages.map((p, i) => (
            <li key={p.href + p.label}>
              <Link href={p.href} onClick={onClose} className="btn-glass flex h-full flex-col gap-1.5 rounded-2xl p-3 transition hover:!border-line-strong">
                <p.Icon className={cx("h-6 w-6", i === 0 ? "text-red" : "text-sky")} />
                <span className="text-sm font-semibold leading-tight">{p.label}</span>
                <span className="text-[11.5px] leading-snug text-faint">{p.text}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
