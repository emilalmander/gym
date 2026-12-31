import { describe, expect, it } from "vitest";
import { addDays } from "@/lib/dates";
import { planDays } from "@/lib/md";

// Låser dagens matchcykel för 2–7 dagar mellan matcherna. Ny logik får inte ändra de här.
const START = "2027-01-02";
const LOCKED: Record<number, string> = {
  2: "MD Vila MD",
  3: "MD Vila MD-1 MD",
  4: "MD Vila MD-2 MD-1 MD",
  5: "MD Vila MD+1 MD-2 MD-1 MD",
  6: "MD Vila MD+1 MD+2 MD-2 MD-1 MD",
  7: "MD Vila MD+1 MD+2 MD+3 MD-2 MD-1 MD",
};
const TYPE: Record<string, string> = { MD: "match", Vila: "recovery", "MD+1": "heavy", "MD+2": "power", "MD+3": "extra", "MD-2": "explosive", "MD-1": "priming" };

describe("låst matchcykel", () => {
  for (const [gap, labels] of Object.entries(LOCKED)) {
    for (const options of [{}, { trainingDays: "available" }, { trainingDays: "available", extras: "roles" }] as const) {
      it(`${gap} dagar mellan matcherna ${JSON.stringify(options)}`, () => {
        const days = planDays(START, Number(gap) + 1, [{ date: START }, { date: addDays(START, Number(gap)) }], [], options);
        expect(days.map((d) => d.label).join(" ")).toBe(labels);
        expect(days.map((d) => d.type)).toEqual(labels.split(" ").map((l) => TYPE[l]));
      });
    }
  }
});
