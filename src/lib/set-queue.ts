/**
 * Kö för set som inte sparats än. Varje avbockat set läggs i kön (i
 * localStorage) och skickas till servern. Går det inte – till exempel utan
 * nät – ligger setet kvar och skickas igen senare. Servern sparar med setets
 * eget id (upsert), så samma set kan skickas flera gånger utan dubbletter.
 */
export type QueuedSet = {
  id: string;
  workout_exercise_id: string;
  set_index: number;
  weight_kg: number | null;
  reps: number | null;
  rir: number | null;
};

export type QueueOp = { op: "save"; set: QueuedSet } | { op: "delete"; id: string };

export type Storage = Pick<globalThis.Storage, "getItem" | "setItem" | "removeItem">;

export const queueKey = (workoutId: string) => `gameplan-gym-ko-${workoutId}`;

export function readQueue(storage: Storage, workoutId: string): QueueOp[] {
  try {
    const raw = storage.getItem(queueKey(workoutId));
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function writeQueue(storage: Storage, workoutId: string, ops: QueueOp[]) {
  try {
    if (ops.length === 0) storage.removeItem(queueKey(workoutId));
    else storage.setItem(queueKey(workoutId), JSON.stringify(ops));
  } catch {
    /* Fullt eller avstängt lagringsutrymme: setet skickas ändå direkt. */
  }
}

/** Lägger till en ändring. Senaste ändringen av ett set ersätter tidigare. */
export function enqueue(ops: QueueOp[], op: QueueOp): QueueOp[] {
  const id = op.op === "save" ? op.set.id : op.id;
  const rest = ops.filter((o) => (o.op === "save" ? o.set.id : o.id) !== id);
  return [...rest, op];
}

/** Tar bort de ändringar som gått fram. */
export function settle(ops: QueueOp[], doneIds: Set<string>): QueueOp[] {
  return ops.filter((o) => !doneIds.has(o.op === "save" ? o.set.id : o.id));
}

/** Slumpat id (UUID v4), även där crypto.randomUUID saknas. */
export function newId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  const b = (globalThis.crypto as Crypto).getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

/** "6–8" → 6, "30 s" → 30, "AMRAP" → null */
export function firstNumber(reps: string): number | null {
  const m = /\d+/.exec(reps);
  return m ? Number(m[0]) : null;
}

/** "62,5" → 62.5. Tomt eller ogiltigt → null. */
export function parseNumber(input: string): number | null {
  const v = input.trim().replace(",", ".");
  if (v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : null;
}
