import { describe, expect, it } from "vitest";
import { enqueue, firstNumber, newId, parseNumber, readQueue, settle, writeQueue, type QueueOp, type Storage } from "@/lib/set-queue";

function memory(): Storage & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  };
}

const set = (id: string, reps = 5): QueueOp => ({
  op: "save",
  set: { id, workout_exercise_id: "ex", set_index: 1, weight_kg: 60, reps, rir: 2 },
});

describe("setkön", () => {
  it("sparar och läser kön per pass", () => {
    const s = memory();
    writeQueue(s, "w1", [set("a")]);
    expect(readQueue(s, "w1")).toEqual([set("a")]);
    expect(readQueue(s, "w2")).toEqual([]);
    writeQueue(s, "w1", []);
    expect(s.data.size).toBe(0);
  });

  it("tål trasig data", () => {
    const s = memory();
    s.setItem("gameplan-gym-ko-w1", "{inte json");
    expect(readQueue(s, "w1")).toEqual([]);
  });

  it("senaste ändringen av ett set ersätter den förra", () => {
    let q = enqueue([], set("a", 5));
    q = enqueue(q, set("b"));
    q = enqueue(q, set("a", 6));
    expect(q).toHaveLength(2);
    expect(q[1]).toEqual(set("a", 6));
    q = enqueue(q, { op: "delete", id: "a" });
    expect(q).toEqual([set("b"), { op: "delete", id: "a" }]);
  });

  it("tar bort det som gått fram", () => {
    const q = [set("a"), set("b"), { op: "delete", id: "c" } as QueueOp];
    expect(settle(q, new Set(["a", "c"]))).toEqual([set("b")]);
  });

  it("skapar giltiga id:n", () => {
    expect(newId()).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  });

  it("tolkar inmatning", () => {
    expect(parseNumber("62,5")).toBe(62.5);
    expect(parseNumber(" ")).toBeNull();
    expect(parseNumber("-3")).toBeNull();
    expect(firstNumber("6–8")).toBe(6);
    expect(firstNumber("30 s")).toBe(30);
    expect(firstNumber("max")).toBeNull();
  });
});
