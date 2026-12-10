import { describe, expect, it } from "vitest";
import { getExercise } from "@/content/ovningar";
import { cleanItems, defaultItem, getCategory, TEMPLATE_CATEGORIES } from "@/lib/templates";

describe("sparade pass", () => {
  it("kategorierna följer övningsbankens flikar plus Eget, och matchar databasens lista", () => {
    expect(TEMPLATE_CATEGORIES.map((c) => c.key)).toEqual(["styrka", "power", "explosivt", "priming", "bal", "skadeforebyggande", "rorlighet", "eget"]);
  });

  it("varje kategori startar rätt passtyp", () => {
    expect(getCategory("styrka").dayType).toBe("heavy");
    expect(getCategory("power").dayType).toBe("power");
    expect(getCategory("explosivt").dayType).toBe("explosive");
    expect(getCategory("priming").dayType).toBe("priming");
    expect(getCategory("eget").dayType).toBe("extra");
    expect(getCategory("okänd").key).toBe("eget");
  });

  it("startdosen följer kategorin och övningens enhet", () => {
    expect(defaultItem("marklyft", "styrka")).toEqual({ slug: "marklyft", sets: 3, reps: "6–12", rir: 2 });
    expect(defaultItem("marklyft", "power").rir).toBeNull();
    const timed = [...["plankan", "sidoplanka"]].find((s) => getExercise(s)?.unit === "sek");
    if (timed) expect(defaultItem(timed, "bal").reps).toBe("30 sek");
  });

  it("övningar som tagits bort ur banken filtreras bort", () => {
    expect(cleanItems([{ slug: "marklyft", sets: 3, reps: "5", rir: 2 }, { slug: "finns-inte", sets: 3, reps: "5", rir: null }])).toHaveLength(1);
    expect(cleanItems(null)).toEqual([]);
  });
});
