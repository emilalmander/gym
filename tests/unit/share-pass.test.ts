import { expect, it } from "vitest";
import { readPass, sharePass, type SharedPass } from "@/lib/share-pass";

const pass: SharedPass = { name: "Överkropp åäö 💪", category: "styrka", items: [{ slug: "a", sets: 3, reps: "6–8", rir: 2, ss: "A" }, { slug: "b", sets: 2, reps: "30 s", rir: null, ss: null }] };
const read = (s: string) => readPass(s, (x) => "ab".includes(x), (c) => c === "styrka");
const code = (x: unknown) => btoa(JSON.stringify(x)).replace(/=+$/, "");

it("länken ger tillbaka samma pass", () => {
  const link = sharePass("https://exempel.se/", pass);
  expect(read(link)).toEqual(pass);
  expect(read(`Kolla här: ${link} hej`)).toEqual(pass);
});
it("trasiga och påhittade länkar stoppas", () => {
  for (const s of ["", "hej", "https://exempel.se/#pass=", "#pass=%%%", `#pass=${code({ a: 1 })}`, `#pass=${code(["x", "styrka", [["okänd", 3, "8", 2]]])}`]) expect(read(s)).toBeNull();
});
it("orimliga värden begränsas", () => {
  expect(read(code(["", "fel", [["a", 999, "x".repeat(100), -4, "<b>"]]]))).toEqual({ name: "Delat pass", category: "eget", items: [{ slug: "a", sets: 10, reps: "x".repeat(20), rir: 0, ss: null }] });
});
