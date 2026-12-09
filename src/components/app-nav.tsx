"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentType, SVGProps } from "react";
import { BankIcon, BarbellIcon, BoardIcon, CalendarIcon, ChartIcon, ListIcon, TodayIcon, UserIcon } from "./icons";
import { cx } from "./ui";

type Item = { href: string; label: string; Icon: ComponentType<SVGProps<SVGSVGElement>>; match: string[] };

const PLAYER_LEFT: Item[] = [
  { href: "/idag", label: "Idag", Icon: TodayIcon, match: ["/idag"] },
  { href: "/kalender", label: "Kalender", Icon: CalendarIcon, match: ["/kalender"] },
];
const PLAYER_RIGHT: Item[] = [
  { href: "/utveckling", label: "Utveckling", Icon: ChartIcon, match: ["/utveckling"] },
  { href: "/ovningar", label: "Övningar", Icon: ListIcon, match: ["/ovningar"] },
];
const COACH: Item[] = [
  { href: "/tranare", label: "Mina lag", Icon: BoardIcon, match: ["/tranare"] },
  { href: "/ovningar", label: "Övningar", Icon: BankIcon, match: ["/ovningar"] },
  { href: "/profil", label: "Profil", Icon: UserIcon, match: ["/profil"] },
];

const isIn = (pathname: string, item: Item) => item.match.some((p) => pathname === p || pathname.startsWith(p + "/"));

/**
 * Flytande glasmeny längst ner. Spelaren har fyra mål och en rund, upphöjd
 * knapp i mitten: "Starta" (till dagens pass) eller "Passet" när ett pass pågår.
 */
export function BottomNav({ coach = false, activeWorkoutId }: { coach?: boolean; activeWorkoutId?: string | null }) {
  const pathname = usePathname();

  if (coach) {
    return (
      <nav aria-label="Huvudmeny" className={shell("w-[min(380px,calc(100%-16px))]")}>
        <ul className="grid grid-cols-3">
          {COACH.map((item) => (
            <li key={item.href}>
              <NavItem item={item} active={isIn(pathname, item)} />
            </li>
          ))}
        </ul>
      </nav>
    );
  }

  const live = Boolean(activeWorkoutId);
  const centerHref = live ? `/pass/${activeWorkoutId}` : "/idag#passet";
  const centerActive = pathname.startsWith("/pass");
  return (
    <nav aria-label="Huvudmeny" className={shell("w-[min(560px,calc(100%-16px))]")}>
      <ul className="grid grid-cols-[1fr_1fr_76px_1fr_1fr] items-end">
        {PLAYER_LEFT.map((item) => (
          <li key={item.href}>
            <NavItem item={item} active={isIn(pathname, item)} />
          </li>
        ))}
        <li className="flex justify-center">
          <Link href={centerHref} className="group flex flex-col items-center gap-1 pb-1.5" aria-current={centerActive ? "page" : undefined}>
            <span
              aria-hidden
              className={cx(
                "btn-red -mt-7 grid h-[62px] w-[62px] place-items-center rounded-full border-4 border-[#0a0406] transition group-active:scale-95",
                (live || centerActive) && "shadow-[0_0_0_2px_rgb(255_51_70/0.5),0_14px_30px_-10px_rgb(255_51_70/0.9)]",
              )}
            >
              <BarbellIcon className="h-7 w-7" />
            </span>
            <span className={cx("text-[11.5px] font-semibold", live || centerActive ? "text-red" : "text-muted")}>
              {live ? "Passet" : "Starta"}
            </span>
          </Link>
        </li>
        {PLAYER_RIGHT.map((item) => (
          <li key={item.href}>
            <NavItem item={item} active={isIn(pathname, item)} />
          </li>
        ))}
      </ul>
    </nav>
  );
}

function shell(width: string) {
  return cx(
    "glass fixed bottom-[calc(env(safe-area-inset-bottom)+10px)] left-1/2 z-40 -translate-x-1/2 rounded-[28px] border !border-line-strong px-1.5 pb-1 pt-1",
    width,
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
