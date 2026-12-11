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
  wellness?: Wellness | null;
  /** Antal genomförda pass. Nybörjare börjar med kroppsvikt. */
  completedWorkouts?: number;
  /** Skadeförebyggande block som spelaren själv lagt till. */
  extraBlocks?: PreventionKey[];
  /** Handbollsträning samma dag (räknas in i den totala belastningen). */
  field?: "light" | "normal" | "hard" | null;
  /** Täta matcher: färre än fyra passdagar mellan matcherna. */
  compressed?: boolean;
  /** Ansträngning (1–10) i senaste passet de senaste två dagarna. */
  recentRpe?: number | null;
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
  /** Superset: övningar med samma bokstav görs växelvis. */
  superset?: "A" | "B";
};

export type Suggestion = {
  type: DayType;
  minutes: number;
  items: Prescription[];
  /** Anpassningar av förslaget (mående, vana, planträning). */
  notes: string[];
  /** Tips för passtypen (test, när passet passar bäst). */
  tips: string[];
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
  /** Övningar med samma bokstav görs som superset (växelvis, med vila efter båda). */
  superset?: "A" | "B";
};

const WARMUP = ["varldens-basta-stretch", "hoftrotation-9090"];

/** Grundmall per passtyp (för van spelare). Minuter enligt MD-modellen. */
const TEMPLATES: Record<DayType, { minutes: number; slots: Slot[]; blocks?: PreventionKey[]; focus: boolean; tips?: string[] }> = {
  // Uppvärmningen räknas som träning: hopp och landning, aktivering, axel, fotled.
  match: {
    minutes: 15,
    focus: false,
    slots: [
      { patterns: ["rorlighet"], sets: 1, reps: "5", rir: null, prefer: WARMUP },
      { patterns: ["landning", "hopp"], sets: 2, reps: "3", rir: null, prefer: ["upphopp-landning", "enbensknaboj"] },
      { patterns: ["axel"], sets: 1, reps: "12", rir: null, prefer: ["utatrotation-band", "ytw"] },
      { patterns: ["fotled"], sets: 1, reps: "30 s", rir: null, prefer: ["enbensbalans"] },
    ],
  },
  recovery: {
    minutes: 25,
    focus: false,
    slots: [
      { patterns: ["kondition"], sets: 1, reps: "15 min", rir: null, prefer: ["latt-cykel", "promenad-jogg"] },
      { patterns: ["rorlighet"], sets: 2, reps: "5", rir: null, prefer: WARMUP },
      { patterns: ["rorlighet"], sets: 2, reps: "5", rir: null, prefer: ["hoftrotation-9090", "brostrygg-rotation"] },
      { patterns: ["rorlighet"], sets: 1, reps: "5 min", rir: null, prefer: ["skumrulle", "vadstretch-vagg"] },
    ],
  },
  // MD+1: tung helkroppsstyrka, 30–45 min, låg till måttlig volym.
  heavy: {
    minutes: 40,
    focus: true,
    tips: ["Testa gärna ett submaximalt toppset (t.ex. 3 reps med 2 kvar) i första övningen. Det syns i Utveckling."],
    slots: [
      { patterns: ["rorlighet"], sets: 1, reps: "5", rir: null, prefer: WARMUP },
      { patterns: ["knaboj"], sets: 4, reps: "3–5", rir: 2, heavy: true },
      { patterns: ["hoft"], sets: 3, reps: "4–6", rir: 2, heavy: true },
      { patterns: ["press"], sets: 3, reps: "5–6", rir: 2, superset: "A" },
      { patterns: ["drag"], sets: 3, reps: "5–6", rir: 2, superset: "A" },
    ],
  },
  // Spelade lite: extra tungt pass dagen efter match.
  compensation: {
    minutes: 40,
    focus: false,
    slots: [
      { patterns: ["rorlighet"], sets: 1, reps: "5", rir: null, prefer: WARMUP },
      { patterns: ["knaboj"], sets: 4, reps: "4–6", rir: 2, heavy: true },
      { patterns: ["enben"], sets: 3, reps: "6", rir: 2 },
      { patterns: ["press"], sets: 3, reps: "6", rir: 2, superset: "A" },
      { patterns: ["drag"], sets: 3, reps: "6", rir: 2, superset: "A" },
      { patterns: ["kondition"], sets: 6, reps: "15 s", rir: null, prefer: ["cykelintervaller"] },
    ],
  },
  // MD+2: explosiva lyft och kompletterande styrka, 20–25 min. Här ryms skadeförebyggande och egna svagheter.
  power: {
    minutes: 22,
    focus: true,
    blocks: ["baksida"],
    slots: [
      { patterns: ["snabblyft"], sets: 3, reps: "3", rir: 4, prefer: ["frivandning-hang", "speed-clean", "kettlebell-swing"] },
      { patterns: ["hopp"], sets: 3, reps: "3", rir: null, prefer: ["boxhopp", "enbenshopp-framat", "upphopp-landning"] },
      { patterns: ["enben"], sets: 2, reps: "6–8", rir: 3, superset: "A" },
      { patterns: ["drag"], sets: 2, reps: "8", rir: 3, superset: "A" },
    ],
  },
  // Pass mellan MD+2 och MD-2: kort, skadeförebyggande och egna svagheter.
  extra: {
    minutes: 15,
    focus: true,
    slots: [{ patterns: ["bal"], sets: 2, reps: "30 s", rir: null }],
  },
  // MD-2: explosivt helkropp, ca 15 min. Laddade hopp, medicinboll.
  explosive: {
    minutes: 15,
    focus: false,
    tips: ["Gör gärna passet i anslutning till sista taktiska planträningen före matchen."],
    slots: [
      { patterns: ["hopp", "snabblyft"], sets: 3, reps: "3", rir: null, prefer: ["trapbar-hopp", "hopp-knaboj-latt", "boxhopp", "upphopp-landning"] },
      { patterns: ["kast"], sets: 3, reps: "4", rir: null, prefer: ["mb-rotationskast", "mb-overhuvud", "mb-brostkast", "explosiva-armhavningar"] },
      { patterns: ["snabblyft", "hopp"], sets: 2, reps: "4", rir: null, prefer: ["kettlebell-swing", "sidohopp-skater"] },
    ],
  },
  // MD-1: priming, ca 10 min, 2–3 övningar, mycket låg volym.
  priming: {
    minutes: 10,
    focus: false,
    tips: ["Full fart och full vila. Inga trötta set."],
    slots: [
      { patterns: ["snabblyft"], sets: 3, reps: "2", rir: null, prefer: ["speed-clean", "kettlebell-swing"] },
      { patterns: ["hopp"], sets: 3, reps: "2", rir: null, prefer: ["boxhopp", "upphopp-landning"] },
      { patterns: ["hopp"], sets: 2, reps: "3", rir: null, prefer: ["bandassisterade-hopp", "sidohopp-skater"] },
    ],
  },
  rest: { minutes: 0, focus: false, slots: [] },
};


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

/** Pass där färre set ger mindre trötthet. Toppning och explosivt är redan korta och prioriteras. */
const VOLUME_TYPES: DayType[] = ["heavy", "compensation", "power", "extra"];

/** Kvalitet före antal: gäller alla riktiga gympass. */
export const QUALITY_TIP = "Kvalitet före antal: avsluta serien när farten eller tekniken sjunker.";

/**
 * Total belastning: mående, handbollsträning samma dag, täta matcher och
 * hur tungt senaste passet kändes. Faktorerna multipliceras, men aldrig
 * under hälften av passet.
 */
export function loadAdjustments(input: Pick<SuggestInput, "type" | "wellness" | "field" | "compressed" | "recentRpe">): { factor: number; notes: string[] } {
  const notes: string[] = [];
  let factor = volumeFactorFor(input.wellness);
  const low = lowWellnessCount(input.wellness);
  if (low >= 2) notes.push("Du verkar trött idag. Färre set och fler reps kvar än vanligt.");
  else if (low === 1) notes.push("Lite färre set idag utifrån hur du mår.");

  const volume = VOLUME_TYPES.includes(input.type);
  if (volume && input.field === "hard") {
    factor *= 0.8;
    notes.push("Tuff planträning idag räknas in: färre set i gymmet.");
  }
  if (input.compressed && volume) {
    factor *= 0.75;
    notes.push("Täta matcher: mindre volym. Fart och kvalitet går före.");
  }
  if (volume && input.recentRpe && input.recentRpe >= 9) {
    factor *= 0.85;
    notes.push("Förra passet var mycket tungt. Lite färre set idag.");
  }
  return { factor: Math.max(0.5, Math.round(factor * 100) / 100), notes };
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
      !e.accessory &&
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
  const type = input.type;
  const template = TEMPLATES[type];
  const maxLevel = maxLevelFor(input.experience);
  const beginner = input.experience === "beginner";
  const bodyweightOnly = beginner && (input.completedWorkouts ?? 0) < 6;
  const load = loadAdjustments(input);
  const factor = load.factor;
  const lowCount = lowWellnessCount(input.wellness);
  notes.push(...load.notes);

  const noHeavyLower = Boolean(input.avoidHeavyLowerBody);
  if (noHeavyLower) notes.push("Ingen tung underkropp samma dag som en tuff planträning.");
  if (bodyweightOnly && template.slots.length) notes.push("Teknik först: kroppsvikt de första passen, sedan ökar vi gradvis.");

  const used = new Set<string>();
  const items: Prescription[] = [];
  const add = (slot: Slot, source: Prescription["source"]) => {
    const s = beginner ? beginnerize(slot) : slot;
    const patterns = noHeavyLower && s.heavy ? (["enben", "press", "drag", "bal"] as Pattern[]) : s.patterns;
    const list = candidates(patterns, input.equipment, maxLevel, { bodyweightOnly, noHeavyLower, used });
    const preferred = (s.prefer ?? []).map((slug) => list.find((e) => e.slug === slug)).find(Boolean);
    const pick = preferred ?? best(list);
    if (!pick) return;
    used.add(pick.slug);
    items.push({
      slug: pick.slug,
      sets: scaleSets(s.sets, factor),
      reps: repsFor(pick, s.reps),
      rir: s.rir === null ? null : Math.min(5, s.rir + (lowCount > 0 ? 1 : 0)),
      source,
      ...(s.superset ? { superset: s.superset } : {}),
    });
  };

  for (const slot of template.slots) add(slot, "bas");

  // Supersets kräver två övningar – blev bara en kvar tas markeringen bort.
  for (const letter of ["A", "B"] as const) {
    const group = items.filter((p) => p.superset === letter);
    if (group.length === 1) delete group[0].superset;
  }

  // Fokus: en extra övning på tunga pass, kraftpass och extrapass.
  const focusList = [input.mainFocus, ...(input.complements ?? [])].filter(Boolean) as FocusKey[];
  if (template.focus && input.mainFocus && !input.compressed) {
    const f = FOCUS[input.mainFocus];
    const explosive = f.patterns.some((p) => p === "hopp" || p === "kast");
    if (f.patterns.length)
      add(
        explosive
          ? { patterns: f.patterns, sets: 3, reps: "3", rir: null, prefer: ["mb-rotationskast", "enbenshopp-framat", "boxhopp"] }
          : { patterns: f.patterns, sets: type === "heavy" ? 3 : 2, reps: "6–8", rir: 2 },
        "fokus",
      );
  }
  if (type === "recovery" && focusList.includes("aterhamtning")) {
    add({ patterns: ["rorlighet"], sets: 2, reps: "5", rir: null, prefer: ["vadstretch-vagg", "brostrygg-rotation"] }, "fokus");
  }

  // Skadeförebyggande block: på MD+2 och extrapass ryms mallens, fokusets
  // och positionens block. Spelaren kan själv lägga till block i alla pass.
  const blocks = new Set<PreventionKey>();
  if (type === "power" || type === "extra") {
    for (const b of template.blocks ?? []) blocks.add(b);
    if (!input.compressed) for (const f of focusList) if (FOCUS[f].block) blocks.add(FOCUS[f].block!);
    if (input.position === "MV") blocks.add("ljumske");
    if (type === "extra" && blocks.size === 0) {
      blocks.add("axel");
      blocks.add("fotled");
    }
  }
  if (type !== "rest") for (const b of input.extraBlocks ?? []) blocks.add(b);
  for (const key of blocks) {
    for (const p of blockPrescriptions(key, maxLevel, input.equipment)) {
      if (used.has(p.slug)) continue;
      used.add(p.slug);
      items.push({ ...p, sets: scaleSets(p.sets, factor) });
    }
  }

  const minutes = template.minutes ? Math.round(template.minutes * (factor < 1 ? 0.85 : 1) + blocks.size * 5) : 0;
  const tips = [...(template.tips ?? []), ...(template.slots.length && type !== "recovery" && type !== "match" ? [QUALITY_TIP] : [])];
  return { type, minutes, items, notes, tips, volumeFactor: factor };
}

/** "3 × 6–8 · 2 reps kvar" */
export function describePrescription(p: Pick<Prescription, "sets" | "reps" | "rir"> & Partial<Prescription>, perSide = false): string {
  const reps = `${p.sets} × ${p.reps}${perSide ? " per sida" : ""}`;
  return p.rir === null ? reps : `${reps} · ${p.rir} reps kvar`;
}
