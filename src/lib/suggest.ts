// =====================================================================
// Passförslag – ren funktion. Bygger dagens pass utifrån passtyp (MD-dag),
// fokus, vana, utrustning och frivilligt mående. Förslaget är en möjlighet,
// inte facit: spelaren kan byta övningar och lägga till block.
// =====================================================================
import { EXERCISES, canDo, getBlock, getExercise, type Equipment, type Exercise, type Level, type Pattern, type PreventionKey } from "@/content/ovningar";
import { FOCUS, maxLevelFor, type ExperienceKey, type FocusKey } from "@/lib/focus";
import type { DayType } from "@/lib/md";

export type Wellness = { sleep: number; soreness: number; energy: number };

export type SuggestInput = {
  type: DayType;
  experience: ExperienceKey;
  equipment: Equipment;
  mainFocus?: FocusKey | null;
  complements?: FocusKey[];
  position?: string | null;
  avoidHeavyLowerBody?: boolean;
  /** Spelade lite i senaste matchen: MD+1 blir ett kompensationspass. */
  playedLittle?: boolean;
  wellness?: Wellness | null;
  /** Antal genomförda pass. Nybörjare börjar med kroppsvikt. */
  completedWorkouts?: number;
  /** Skadeförebyggande block som spelaren själv lagt till. */
  extraBlocks?: PreventionKey[];
};

export type Prescription = {
  slug: string;
  sets: number;
  /** "4–6", "30 s", "15 min" */
  reps: string;
  /** Reps kvar i varje set (RIR). null = inte aktuellt. */
  rir: number | null;
  /** Varifrån övningen kommer: passets grund, ett fokus eller ett skadeförebyggande block. */
  source: "bas" | "fokus" | PreventionKey;
};

export type Suggestion = {
  type: DayType;
  minutes: number;
  items: Prescription[];
  notes: string[];
  /** 1 = full volym, lägre = sänkt efter mående. */
  volumeFactor: number;
};

type Slot = {
  patterns: Pattern[];
  sets: number;
  reps: string;
  rir: number | null;
  heavy?: boolean;
  /** Övningar som passar bäst i den här platsen, i tur och ordning. Annars väljs den mest utmanande. */
  prefer?: string[];
};

const WARMUP = ["varldens-basta-stretch", "hoftrotation-9090"];

/** Grundmall per passtyp (för van spelare). */
const TEMPLATES: Record<DayType, { minutes: number; slots: Slot[]; blocks?: PreventionKey[] }> = {
  match: {
    minutes: 15,
    slots: [
      { patterns: ["rorlighet"], sets: 1, reps: "5", rir: null, prefer: WARMUP },
      { patterns: ["hopp"], sets: 2, reps: "3", rir: null },
      { patterns: ["axel"], sets: 1, reps: "12", rir: null },
    ],
  },
  recovery: {
    minutes: 30,
    slots: [
      { patterns: ["kondition"], sets: 1, reps: "15 min", rir: null, prefer: ["latt-cykel", "promenad-jogg"] },
      { patterns: ["rorlighet"], sets: 2, reps: "5", rir: null, prefer: WARMUP },
      { patterns: ["rorlighet"], sets: 2, reps: "5", rir: null, prefer: ["hoftrotation-9090", "brostrygg-rotation"] },
      { patterns: ["rorlighet"], sets: 1, reps: "5 min", rir: null, prefer: ["skumrulle", "vadstretch-vagg"] },
    ],
  },
  activation: {
    minutes: 20,
    slots: [
      { patterns: ["rorlighet"], sets: 1, reps: "5", rir: null, prefer: WARMUP },
      { patterns: ["hopp"], sets: 2, reps: "3", rir: null },
      { patterns: ["kast"], sets: 2, reps: "3", rir: null },
      { patterns: ["fotled"], sets: 1, reps: "30 s", rir: null },
      { patterns: ["axel"], sets: 1, reps: "12", rir: null },
    ],
  },
  power: {
    minutes: 40,
    slots: [
      { patterns: ["rorlighet"], sets: 1, reps: "5", rir: null, prefer: WARMUP },
      { patterns: ["hopp"], sets: 4, reps: "3", rir: null },
      { patterns: ["kast"], sets: 3, reps: "5", rir: null },
      { patterns: ["snabblyft"], sets: 3, reps: "3–5", rir: 4, heavy: true },
      { patterns: ["drag"], sets: 2, reps: "8", rir: 3 },
    ],
  },
  reload: {
    minutes: 45,
    slots: [
      { patterns: ["rorlighet"], sets: 1, reps: "5", rir: null, prefer: WARMUP },
      { patterns: ["enben"], sets: 3, reps: "6–8", rir: 3 },
      { patterns: ["press"], sets: 3, reps: "8", rir: 3 },
      { patterns: ["drag"], sets: 3, reps: "8", rir: 3 },
      { patterns: ["bal"], sets: 2, reps: "30 s", rir: null },
    ],
  },
  main: {
    minutes: 60,
    slots: [
      { patterns: ["rorlighet"], sets: 1, reps: "5", rir: null, prefer: WARMUP },
      { patterns: ["knaboj"], sets: 4, reps: "4–6", rir: 2, heavy: true },
      { patterns: ["hoft"], sets: 3, reps: "5–6", rir: 2, heavy: true },
      { patterns: ["press"], sets: 3, reps: "5–8", rir: 2 },
      { patterns: ["drag"], sets: 3, reps: "6–8", rir: 2 },
      { patterns: ["bal"], sets: 2, reps: "30 s", rir: null },
    ],
    blocks: ["baksida"],
  },
  development: {
    minutes: 60,
    slots: [
      { patterns: ["rorlighet"], sets: 1, reps: "5", rir: null, prefer: WARMUP },
      { patterns: ["hopp"], sets: 3, reps: "3", rir: null },
      { patterns: ["knaboj"], sets: 4, reps: "5–6", rir: 2, heavy: true },
      { patterns: ["enben"], sets: 3, reps: "6–8", rir: 2 },
      { patterns: ["press"], sets: 3, reps: "6–8", rir: 2 },
      { patterns: ["drag"], sets: 3, reps: "6–8", rir: 2 },
      { patterns: ["bal"], sets: 2, reps: "30 s", rir: null },
    ],
    blocks: ["baksida"],
  },
};

const LOWER_BODY: Pattern[] = ["knaboj", "hoft", "snabblyft"];

/** Hur många av måendets tre svar är låga (1–2)? */
export function lowWellnessCount(w: Wellness | null | undefined): number {
  if (!w) return 0;
  // Ömhet: 5 = väldigt öm. Sömn och energi: 1 = dåligt.
  return [w.sleep <= 2, w.energy <= 2, w.soreness >= 4].filter(Boolean).length;
}

export function volumeFactorFor(w: Wellness | null | undefined): number {
  const low = lowWellnessCount(w);
  return low === 0 ? 1 : low === 1 ? 0.75 : 0.5;
}

function scaleSets(sets: number, factor: number): number {
  return Math.max(1, Math.round(sets * factor));
}

/** Nybörjare: fler reps och fler reps kvar, så att tekniken sitter. */
function beginnerize(slot: Slot): Slot {
  if (slot.rir === null) return slot;
  return { ...slot, sets: Math.min(slot.sets, 3), reps: "8–12", rir: Math.max(slot.rir, 3) + 1 };
}

function candidates(patterns: Pattern[], equipment: Equipment, maxLevel: Level, opts: { bodyweightOnly: boolean; noHeavyLower: boolean; used: Set<string> }) {
  return EXERCISES.filter(
    (e) =>
      patterns.includes(e.pattern) &&
      canDo(e, opts.bodyweightOnly ? "kroppsvikt" : equipment, maxLevel) &&
      !(opts.noHeavyLower && e.heavyLowerBody) &&
      !opts.used.has(e.slug),
  );
}

/** Mest utmanande övningen spelaren kan göra med sin utrustning (högst nivå, mest utrustning). */
function best(list: Exercise[]): Exercise | undefined {
  return [...list].sort((a, b) => b.level - a.level || rank(b.needs) - rank(a.needs) || a.slug.localeCompare(b.slug))[0];
}
const rank = (e: Equipment) => ({ kroppsvikt: 0, hemma: 1, gym: 2 })[e];

/** Anpassar ordinationen efter övningens enhet (reps, sekunder eller minuter). */
function repsFor(e: Exercise, wanted: string): string {
  const isMin = wanted.endsWith("min");
  const isSec = wanted.endsWith(" s");
  if (e.unit === "min") return isMin ? wanted : "5 min";
  if (e.unit === "sek") return isSec ? wanted : "30 s";
  return isMin || isSec ? "8" : wanted;
}

/** Övningar i ett skadeförebyggande block för en viss nivå. */
export function blockPrescriptions(key: PreventionKey, maxLevel: Level, equipment: Equipment): Prescription[] {
  return getBlock(key)
    .items.filter((i) => (i.minLevel ?? 1) <= maxLevel && (i.maxLevel ?? 3) >= maxLevel)
    .filter((i) => {
      const e = getExercise(i.slug);
      return e && canDo(e, equipment, 3);
    })
    .map((i) => ({ slug: i.slug, sets: i.sets, reps: i.reps, rir: null, source: key }));
}

export function suggestSession(input: SuggestInput): Suggestion {
  const notes: string[] = [];
  const maxLevel = maxLevelFor(input.experience);
  const beginner = input.experience === "beginner";
  const bodyweightOnly = beginner && (input.completedWorkouts ?? 0) < 6;
  const factor = volumeFactorFor(input.wellness);
  const lowCount = lowWellnessCount(input.wellness);

  let type = input.type;
  // Två eller tre låga svar: inget tungt idag.
  if (lowCount >= 2 && (type === "main" || type === "development" || type === "power")) {
    type = "reload";
    notes.push("Du verkar trött idag. Förslaget är lättare än vanligt.");
  } else if (lowCount === 1) {
    notes.push("Lite färre set idag utifrån hur du mår.");
  }

  // MD+1 för den som spelade lite: ett kompensationspass i stället.
  const compensation = type === "recovery" && input.playedLittle;
  const template = compensation ? TEMPLATES.reload : TEMPLATES[type];
  if (compensation) notes.push("Kompensationspass eftersom du spelade lite.");

  const noHeavyLower = Boolean(input.avoidHeavyLowerBody);
  if (noHeavyLower) notes.push("Tuff planträning idag: ingen tung underkropp.");
  if (bodyweightOnly) notes.push("Teknik först: kroppsvikt de första passen, sedan ökar vi gradvis.");

  const used = new Set<string>();
  const items: Prescription[] = [];
  const add = (slot: Slot, source: Prescription["source"]) => {
    const s = beginner ? beginnerize(slot) : slot;
    const patterns = noHeavyLower && s.patterns.some((p) => LOWER_BODY.includes(p)) ? (["press", "drag", "bal"] as Pattern[]) : s.patterns;
    const list = candidates(patterns, input.equipment, maxLevel, { bodyweightOnly, noHeavyLower, used });
    const preferred = (s.prefer ?? []).map((slug) => list.find((e) => e.slug === slug)).find(Boolean);
    const pick = preferred ?? best(list);
    if (!pick) return;
    used.add(pick.slug);
    const reps = repsFor(pick, s.reps);
    items.push({ slug: pick.slug, sets: scaleSets(s.sets, factor), reps, rir: s.rir === null ? null : s.rir + (lowCount > 0 ? 1 : 0), source });
  };

  for (const slot of template.slots) add(slot, "bas");

  // Fokus: huvudfokus får en extra övning på alla gympass utom aktivering och återhämtning.
  const focusList = [input.mainFocus, ...(input.complements ?? [])].filter(Boolean) as FocusKey[];
  const roomForFocus = type === "main" || type === "development" || type === "reload" || type === "power";
  if (roomForFocus && input.mainFocus) {
    const f = FOCUS[input.mainFocus];
    if (f.patterns.length) add({ patterns: f.patterns, sets: 3, reps: "6–8", rir: 2 }, "fokus");
  }
  if (type === "recovery" && focusList.includes("aterhamtning")) {
    add({ patterns: ["rorlighet"], sets: 2, reps: "5", rir: null }, "fokus");
  }

  // Skadeförebyggande block: mallens, fokusets och de spelaren valt.
  const blocks = new Set<PreventionKey>();
  if (type !== "match" && type !== "activation" && type !== "recovery") {
    for (const b of template.blocks ?? []) blocks.add(b);
    for (const f of focusList) if (FOCUS[f].block) blocks.add(FOCUS[f].block!);
  }
  if (input.position === "MV" && (type === "reload" || type === "main" || type === "development")) blocks.add("ljumske");
  for (const b of input.extraBlocks ?? []) blocks.add(b);
  for (const key of blocks) {
    for (const p of blockPrescriptions(key, maxLevel, input.equipment)) {
      if (used.has(p.slug)) continue;
      used.add(p.slug);
      items.push({ ...p, sets: scaleSets(p.sets, factor) });
    }
  }

  const minutes = Math.round(template.minutes * (factor < 1 ? 0.8 : 1) + blocks.size * 8);
  return { type, minutes, items, notes, volumeFactor: factor };
}

/** "3 × 6–8 · 2 reps kvar" */
export function describePrescription(p: Prescription, perSide = false): string {
  const reps = `${p.sets} × ${p.reps}${perSide ? " per sida" : ""}`;
  return p.rir === null ? reps : `${reps} · ${p.rir} reps kvar`;
}
