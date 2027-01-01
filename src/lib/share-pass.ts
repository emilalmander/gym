// Ett pass som text i en länk. Mottagaren får en egen kopia, utan koppling till
// originalet. Passets anteckning följer inte med, eftersom den kan vara privat.
export type SharedItem = { slug: string; sets: number; reps: string; rir: number | null; ss: string | null };
export type SharedPass = { name: string; category: string; items: SharedItem[] };

const MAX_ITEMS = 30;
const MARK = "pass=";

const encode = (s: string) => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const decode = (s: string) => new TextDecoder("utf-8", { fatal: true }).decode(Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0)));

export function sharePass(base: string, p: SharedPass): string {
  return `${base}#${MARK}${encode(JSON.stringify([p.name, p.category, p.items.map((i) => [i.slug, i.sets, i.reps, i.rir, i.ss ?? null])]))}`;
}

/** Läser en länk eller bara koden. Länken kommer från någon annan, så allt kontrolleras. */
export function readPass(text: string, knownSlug: (s: string) => boolean, knownCategory: (c: string) => boolean): SharedPass | null {
  const at = text.indexOf(MARK);
  const code = (at >= 0 ? text.slice(at + MARK.length) : text).trim().split(/[\s&#]/)[0];
  if (!/^[\w-]{8,8000}$/.test(code)) return null;
  let raw: unknown;
  try {
    raw = JSON.parse(decode(code));
  } catch {
    return null;
  }
  if (!Array.isArray(raw) || typeof raw[0] !== "string" || typeof raw[1] !== "string" || !Array.isArray(raw[2])) return null;
  const items = (raw[2] as unknown[]).slice(0, MAX_ITEMS).flatMap((x): SharedItem[] => {
    if (!Array.isArray(x) || typeof x[0] !== "string" || !knownSlug(x[0])) return [];
    const sets = Number.isInteger(x[1]) ? Math.min(10, Math.max(1, x[1])) : 3;
    const rir = Number.isInteger(x[3]) ? Math.min(9, Math.max(0, x[3])) : null;
    return [{ slug: x[0], sets, reps: typeof x[2] === "string" ? x[2].slice(0, 20) : "8", rir, ss: x[4] === "A" ? "A" : null }];
  });
  if (!items.length) return null;
  return { name: raw[0].trim().slice(0, 60) || "Delat pass", category: knownCategory(raw[1]) ? raw[1] : "eget", items };
}
