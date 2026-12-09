/** Lag och tränare – rena hjälpfunktioner (används både på server och i webbläsaren). */
import { relativeDay, todayISO } from "@/lib/dates";

/** Tecken i inbjudningskoder: inga lättförväxlade (0/O, 1/I/L). Samma som i databasen. */
export const INVITE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const INVITE_LENGTH = 8;

export function newInviteCode(random: (n: number) => Uint8Array = (n) => crypto.getRandomValues(new Uint8Array(n))): string {
  const bytes = random(INVITE_LENGTH);
  let code = "";
  for (const b of bytes) code += INVITE_ALPHABET[b % INVITE_ALPHABET.length];
  return code;
}

/** "TEST2345" → "TEST-2345" (lättare att läsa upp och skriva av). */
export function formatInviteCode(code: string): string {
  const clean = normalizeInviteCode(code);
  return clean.length === INVITE_LENGTH ? `${clean.slice(0, 4)}-${clean.slice(4)}` : clean;
}

/** Tar bort mellanslag och bindestreck och gör om till versaler. */
export function normalizeInviteCode(code: string): string {
  return code.replace(/[^A-Za-z0-9]/g, "").toUpperCase();
}

export type OverviewRow = {
  user_id: string;
  display_name: string;
  joined_at: string;
  share_sessions: boolean;
  share_focus: boolean;
  sessions_this_week: number | null;
  sessions_last_week: number | null;
  last_session: string | null;
  main_focus: string | null;
  complement_focuses: string[] | null;
};

const count = (n: number) => `${n} pass`;

/** "2 pass den här veckan · 3 förra" eller "Delar inte pass". */
export function sessionsText(row: Pick<OverviewRow, "share_sessions" | "sessions_this_week" | "sessions_last_week" | "last_session">, today: string = todayISO()): string {
  if (!row.share_sessions) return "Delar inte pass";
  const now = row.sessions_this_week ?? 0;
  const last = row.sessions_last_week ?? 0;
  if (now === 0 && last === 0) {
    return row.last_session ? `Inga pass på två veckor · senast ${relativeDay(row.last_session, today).toLowerCase()}` : "Inga pass loggade än";
  }
  return `${count(now)} den här veckan · ${last} förra`;
}

/** Vad spelaren delar, i klartext. */
export const SHARE_OPTIONS = [
  { key: "share_sessions", label: "Antal pass", text: "Hur många gympass du gjort den här och förra veckan." },
  { key: "share_focus", label: "Mitt fokus", text: "Ditt huvudfokus och dina kompletterande fokus." },
] as const;

export type ShareKey = (typeof SHARE_OPTIONS)[number]["key"];

/** Det som aldrig delas, oavsett val. */
export const NEVER_SHARED = "Mående, anteckningar, vikter, övningar och matcher delas aldrig.";
