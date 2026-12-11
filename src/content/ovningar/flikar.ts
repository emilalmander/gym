/**
 * Övningsbankens flikar: en per passtyp i MD-modellen, så att man hittar
 * det som passar passet man ska göra. En övning kan finnas i flera flikar.
 *
 * Flikarna väljer övningar efter rörelsemönster. Lägg till enskilda övningar
 * i `include` (t.ex. från skolans egen uppdelning) och ta bort med `exclude`.
 */
import type { Exercise, Pattern } from "./types";

export type TabKey = "styrka" | "power" | "explosivt" | "priming" | "bal" | "skadeforebyggande" | "rorlighet";

export type ExerciseTab = {
  key: TabKey;
  name: string;
  /** MD-dagen fliken hör till, om någon. */
  md?: string;
  patterns: Pattern[];
  include?: string[];
  exclude?: string[];
  /** Grupper inom fliken (som skolans Ben, Press, Drag, Komplex). */
  groups?: { name: string; patterns: Pattern[] }[];
  /** Dos som står överst i fliken. */
  dose?: string;
};

export const EXERCISE_TABS: ExerciseTab[] = [
  {
    key: "styrka",
    name: "Styrka",
    md: "MD+1",
    dose: "Tung styrka, helkropp. 30–45 min.",
    patterns: ["knaboj", "hoft", "enben", "vad", "press", "drag", "komplex"],
    groups: [
      { name: "Ben", patterns: ["knaboj", "hoft", "enben", "vad"] },
      { name: "Press", patterns: ["press"] },
      { name: "Drag", patterns: ["drag"] },
      { name: "Komplex", patterns: ["komplex"] },
    ],
  },
  { key: "power", name: "Power", md: "MD+2", patterns: ["snabblyft", "hopp"], include: ["enbenshopp-framat"], exclude: ["upphopp-landning", "depth-jump"] },
  { key: "explosivt", name: "Explosivt", md: "MD-2", patterns: ["hopp", "kast", "snabblyft"], exclude: ["frivandning-hang"] },
  {
    key: "priming",
    name: "Toppning",
    md: "MD-1",
    patterns: [],
    include: ["speed-clean", "kettlebell-swing", "boxhopp", "upphopp-landning", "bandassisterade-hopp", "sidohopp-skater", "mb-brostkast"],
  },
  { key: "bal", name: "Bål", md: "Extra", patterns: ["bal"] },
  { key: "skadeforebyggande", name: "Skadeförebyggande", patterns: ["axel", "landning", "baksida", "ljumske", "fotled"] },
  { key: "rorlighet", name: "Rörlighet och kondition", patterns: ["rorlighet", "kondition"] },
];

export function inTab(tab: ExerciseTab, e: Exercise): boolean {
  if (tab.exclude?.includes(e.slug)) return false;
  return tab.patterns.includes(e.pattern) || Boolean(tab.include?.includes(e.slug));
}

export function getTab(key: string | undefined): ExerciseTab {
  return EXERCISE_TABS.find((t) => t.key === key) ?? EXERCISE_TABS[0];
}
