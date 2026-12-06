// Datumhjälp. Alla "dagar" räknas i svensk tid och veckor börjar på måndag.

const TZ = "Europe/Stockholm";

export function todayISO(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

function toUTC(iso: string): Date {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function fromUTC(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function addDays(iso: string, days: number): string {
  const d = toUTC(iso);
  d.setUTCDate(d.getUTCDate() + days);
  return fromUTC(d);
}

/** Måndagen i veckan som innehåller datumet. */
export function weekStartISO(iso: string = todayISO()): string {
  const d = toUTC(iso);
  const diff = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - diff);
  return fromUTC(d);
}

export function isoWeekNumber(iso: string): number {
  const d = toUTC(iso);
  const day = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - day + 3);
  const firstThursday = new Date(Date.UTC(d.getUTCFullYear(), 0, 4));
  const diff = (d.getTime() - firstThursday.getTime()) / 86400000;
  return 1 + Math.round((diff - 3 + ((firstThursday.getUTCDay() + 6) % 7)) / 7);
}

export function daysBetween(fromIso: string, toIso: string): number {
  return Math.round((toUTC(toIso).getTime() - toUTC(fromIso).getTime()) / 86400000);
}

export function formatDate(iso: string, opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" }): string {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "UTC", ...opts }).format(toUTC(iso));
}

export function formatDateLong(iso: string): string {
  return formatDate(iso, { weekday: "long", day: "numeric", month: "long" });
}

/** "Idag", "Igår", "Imorgon", "Om 3 dagar", "För 5 dagar sedan" eller datum. */
export function relativeDay(iso: string, today: string = todayISO()): string {
  const diff = daysBetween(today, iso);
  if (diff === 0) return "Idag";
  if (diff === -1) return "Igår";
  if (diff === 1) return "Imorgon";
  if (diff > 1 && diff <= 6) return `Om ${diff} dagar`;
  if (diff < -1 && diff >= -6) return `För ${-diff} dagar sedan`;
  return formatDate(iso, { weekday: "short", day: "numeric", month: "short" });
}

export function weeksSince(iso: string, today: string = todayISO()): number {
  return Math.floor(daysBetween(iso.slice(0, 10), today) / 7);
}

export function greeting(now: Date = new Date()): string {
  const hour = Number(
    new Intl.DateTimeFormat("sv-SE", { timeZone: TZ, hour: "2-digit", hour12: false }).format(now),
  );
  if (hour < 10) return "God morgon";
  if (hour < 18) return "Hej";
  return "God kväll";
}
