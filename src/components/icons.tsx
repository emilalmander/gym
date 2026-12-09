import type { SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement>;

const base = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};

export function HomeIcon(p: IconProps) {
  return (
    <svg {...base} {...p}>
      <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" />
    </svg>
  );
}

/** Träning: konor */
export function TrainingIcon(p: IconProps) {
  return (
    <svg {...base} {...p}>
      <path d="M8.5 4h3l4 15h-11z" />
      <path d="M3 19h13" />
      <path d="M17 12h4M19 10v4" />
    </svg>
  );
}

/** Match: tavla med X och O */
export function MatchIcon(p: IconProps) {
  return (
    <svg {...base} {...p}>
      <rect x="3" y="4" width="18" height="16" rx="2.5" />
      <path d="m7 9 3 3m0-3-3 3" />
      <circle cx="16" cy="14.5" r="2" />
      <path d="M12 8h5" />
    </svg>
  );
}

/** Plan: mål/sikte */
export function PlanIcon(p: IconProps) {
  return (
    <svg {...base} {...p}>
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="5" />
      <circle cx="12" cy="12" r="1.2" fill="currentColor" />
    </svg>
  );
}

/** Samarbeten: två spelare och en passning mellan dem */
export function TeamIcon(p: IconProps) {
  return (
    <svg {...base} {...p}>
      <circle cx="6" cy="9" r="2.5" />
      <circle cx="18" cy="9" r="2.5" />
      <path d="M2 20c.4-3 1.9-4.8 4-4.8s3.6 1.8 4 4.8" />
      <path d="M14 20c.4-3 1.9-4.8 4-4.8s3.6 1.8 4 4.8" />
      <path d="M8.5 4.8c2.2-1.6 4.8-1.6 7 0" />
      <path d="m13.6 3.4 1.9 1.4-1.6 1.6" />
    </svg>
  );
}

/** Aktivitet (träning + match): kona och boll */
export function ActivityIcon(p: IconProps) {
  return (
    <svg {...base} {...p}>
      <path d="M6.5 5h2.6l3 13h-8.6z" />
      <path d="M2.5 18h11" />
      <circle cx="17.5" cy="13.5" r="4" />
      <path d="M14.2 11.6c1.5.6 2.6 1.9 3 3.6M20.8 11.6c-1.5.6-2.6 1.9-3 3.6" />
    </svg>
  );
}

/** Alla sidor: rutnät */
export function GridIcon(p: IconProps) {
  return (
    <svg {...base} {...p}>
      <rect x="4" y="4" width="6.5" height="6.5" rx="1.6" />
      <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.6" />
      <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.6" />
      <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.6" />
    </svg>
  );
}

/** Lag (tränare): taktiktavla */
export function BoardIcon(p: IconProps) {
  return (
    <svg {...base} {...p}>
      <rect x="4" y="4" width="16" height="17" rx="2" />
      <path d="M9 2.5h6v3H9z" />
      <path d="m8 10 2.5 2.5M10.5 10 8 12.5" />
      <circle cx="15.5" cy="15.5" r="1.8" />
      <path d="M10 15.5h3.2M12 12.5l1.5 1.5" />
    </svg>
  );
}

/** Situationsbank: kort */
export function BankIcon(p: IconProps) {
  return (
    <svg {...base} {...p}>
      <rect x="6" y="3" width="13" height="16" rx="2" />
      <path d="M4 7v12a2 2 0 0 0 2 2h10" />
      <path d="M10 8h5M10 12h5" />
    </svg>
  );
}

export function UserIcon(p: IconProps) {
  return (
    <svg {...base} {...p}>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21a8 8 0 0 1 16 0" />
    </svg>
  );
}

export function HistoryIcon(p: IconProps) {
  return (
    <svg {...base} {...p}>
      <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
      <path d="M3 3v5h5" />
      <path d="M12 7v5l3 2" />
    </svg>
  );
}

export function PlusIcon(p: IconProps) {
  return (
    <svg {...base} {...p}>
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

export function SparkIcon(p: IconProps) {
  return (
    <svg {...base} {...p}>
      <path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6" />
    </svg>
  );
}

export function CheckIcon(p: IconProps) {
  return (
    <svg {...base} {...p}>
      <path d="m5 12.5 4.5 4.5L19 7.5" />
    </svg>
  );
}

export function LockIcon(p: IconProps) {
  return (
    <svg {...base} {...p}>
      <rect x="4" y="10" width="16" height="11" rx="2.5" />
      <path d="M8 10V7a4 4 0 0 1 8 0v3" />
    </svg>
  );
}

export function ArrowRightIcon(p: IconProps) {
  return (
    <svg {...base} {...p}>
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  );
}

export function CalendarIcon(p: IconProps) {
  return (
    <svg {...base} {...p}>
      <rect x="3.5" y="5" width="17" height="15.5" rx="2.5" />
      <path d="M3.5 10h17M8 3v4m8-4v4" />
    </svg>
  );
}

export function TodayIcon(p: IconProps) {
  return (
    <svg {...base} {...p}>
      <rect x="3.5" y="5" width="17" height="15.5" rx="2.5" />
      <path d="M3.5 10h17M8 3v4m8-4v4" />
      <path d="m9 15 2 2 4-4" />
    </svg>
  );
}

export function BarbellIcon(p: IconProps) {
  return (
    <svg {...base} {...p}>
      <path d="M2.5 12h19" />
      <path d="M6 7.5v9M9 9v6M18 7.5v9M15 9v6" />
    </svg>
  );
}

export function ChartIcon(p: IconProps) {
  return (
    <svg {...base} {...p}>
      <path d="M4 20V10m6 10V4m6 16v-7m4 7H3" />
    </svg>
  );
}

export function ListIcon(p: IconProps) {
  return (
    <svg {...base} {...p}>
      <path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01" />
    </svg>
  );
}
