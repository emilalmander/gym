// =====================================================================
// Integritetstester mot lokal Supabase. Går via samma API som appen, med
// riktiga konton från supabase/seed.sql.
//
// Kör: npm run db:reset && npm run test:rls
// =====================================================================
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Database } from "@/lib/database.types";

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "http://127.0.0.1:55321";
const KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH";

const ALEX = "11111111-1111-4111-8111-111111111111";
const SAM = "22222222-2222-4222-8222-222222222222";
const GROUP = "55555555-5555-4555-8555-555555555555";

const PLAYER_TABLES = ["matches", "field_sessions", "workouts", "workout_exercises", "workout_sets", "wellness_checks"] as const;
const ALL_TABLES = [...PLAYER_TABLES, "profiles", "groups", "group_members", "session_templates", "template_shares"] as const;

type Client = SupabaseClient<Database>;
const client = (): Client => createClient<Database>(URL, KEY, { auth: { persistSession: false, autoRefreshToken: false } });

async function signedIn(email: string): Promise<Client> {
  const c = client();
  const { error } = await c.auth.signInWithPassword({ email, password: "gameplan123" });
  if (error) throw new Error(`Kunde inte logga in ${email}: ${error.message}. Har du kört "npm run db:reset"?`);
  return c;
}

let alex: Client;
let sam: Client;
let kim: Client;
let robin: Client;
const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Stockholm" });

beforeAll(async () => {
  [alex, sam, kim, robin] = await Promise.all([
    signedIn("spelare@gym.test"),
    signedIn("annan@gym.test"),
    signedIn("tranare@gym.test"),
    signedIn("tranare2@gym.test"),
  ]);
});

afterAll(async () => {
  await alex.from("group_members").update({ share_sessions: true, share_focus: true }).eq("group_id", GROUP);
  await sam.from("group_members").delete().eq("user_id", SAM);
});

describe("anonyma besökare", () => {
  it("kan inte läsa någon tabell", async () => {
    for (const t of ALL_TABLES) {
      const { data, error } = await client().from(t).select("*");
      expect(error, t).not.toBeNull();
      expect(data, t).toBeNull();
    }
  });

  it("kan inte köra några funktioner", async () => {
    const anon = client();
    for (const [fn, args] of [
      ["export_my_data", {}],
      ["delete_my_account", {}],
      ["join_group", { code: "TEST2345" }],
      ["group_overview", { gid: GROUP }],
      ["is_group_coach", { gid: GROUP }],
      ["is_group_member", { gid: GROUP }],
      ["shared_templates", {}],
    ] as const) {
      const { error } = await anon.rpc(fn as never, args as never);
      expect(error, fn).not.toBeNull();
    }
  });
});

describe("spelare", () => {
  it("ser sin egen data", async () => {
    const { data } = await alex.from("workouts").select("id");
    expect(data!.length).toBeGreaterThan(10);
  });

  it("ser aldrig någon annans data – inte heller mående", async () => {
    for (const t of PLAYER_TABLES) {
      const { data } = await sam.from(t).select("user_id");
      expect((data ?? []).every((r) => r.user_id === SAM), t).toBe(true);
    }
    const { data: profiles } = await sam.from("profiles").select("id");
    expect(profiles?.map((p) => p.id)).toEqual([SAM]);
  });

  it("kan inte ändra eller radera någon annans rader, inte ens med känt id", async () => {
    const { data: w } = await alex.from("workouts").select("id").limit(1).single();
    const upd = await sam.from("workouts").update({ note: "hackad" }).eq("id", w!.id).select("id");
    expect(upd.data).toEqual([]);
    const del = await sam.from("workouts").delete().eq("id", w!.id).select("id");
    expect(del.data).toEqual([]);
    const { data: still } = await alex.from("workouts").select("note").eq("id", w!.id).single();
    expect(still?.note).not.toBe("hackad");
  });

  it("kan inte skapa rader i någon annans namn", async () => {
    const { error } = await sam.from("matches").insert({ user_id: ALEX, match_date: today, opponent: "Fejk" });
    expect(error).not.toBeNull();
  });

  it("kan inte koppla en övning till någon annans pass (sammansatt främmande nyckel)", async () => {
    const { data: w } = await alex.from("workouts").select("id").limit(1).single();
    const { error } = await sam
      .from("workout_exercises")
      .insert({ workout_id: w!.id, exercise_slug: "planka", target_sets: 1, target_reps: "30 s" });
    expect(error).not.toBeNull();
  });

  it("kan inte ge sig själv tränarroll", async () => {
    const { error } = await sam.from("profiles").update({ role: "coach" } as never).eq("id", SAM);
    expect(error).not.toBeNull();
    const { data } = await sam.from("profiles").select("role").single();
    expect(data?.role).toBe("player");
  });

  it("databasen kräver högst tre kompletterande fokus och inget dubbelt huvudfokus", async () => {
    const four = await sam.from("profiles").update({ complement_focuses: ["bal", "underkropp", "overkropp", "explosivitet"] }).eq("id", SAM);
    expect(four.error?.code).toBe("23514");
    const dup = await sam.from("profiles").update({ main_focus: "bal", complement_focuses: ["bal"] }).eq("id", SAM);
    expect(dup.error?.code).toBe("23514");
  });

  it("ett set kan skickas igen med samma id utan att det blir dubbletter", async () => {
    const { data: w } = await sam
      .from("workouts")
      .insert({ workout_date: today, md_label: "MD+1", day_type: "heavy" })
      .select("id")
      .single();
    const { data: e } = await sam
      .from("workout_exercises")
      .insert({ workout_id: w!.id, exercise_slug: "goblet-knaboj", target_sets: 3, target_reps: "8" })
      .select("id")
      .single();
    const set = { id: crypto.randomUUID(), workout_exercise_id: e!.id, set_index: 1, weight_kg: 16, reps: 8, rir: 2 };
    for (let i = 0; i < 3; i++) {
      const { error } = await sam.from("workout_sets").upsert(set);
      expect(error).toBeNull();
    }
    const { data } = await sam.from("workout_sets").select("id").eq("workout_exercise_id", e!.id);
    expect(data).toHaveLength(1);
    // Bara ett pågående pass åt gången.
    const second = await sam.from("workouts").insert({ workout_date: today, md_label: "MD-1", day_type: "priming" });
    expect(second.error?.code).toBe("23505");
    await sam.from("workouts").delete().eq("id", w!.id);
  });

  it("exporten innehåller bara egen data", async () => {
    const { data } = await alex.rpc("export_my_data");
    const text = JSON.stringify(data);
    expect(text).toContain("HEMLIG anteckning");
    expect(text).toContain("knaboj-skivstang");
    expect(text).not.toContain("HEMLIGT: Sams");
  });
});

describe("tränaren", () => {
  const overview = async (c: Client = kim) => {
    const { data, error } = await c.rpc("group_overview", { gid: GROUP });
    expect(error).toBeNull();
    return data ?? [];
  };

  it("har inga läsrättigheter till spelarens tabeller", async () => {
    for (const t of PLAYER_TABLES) {
      const { data } = await kim.from(t).select("*");
      expect(data ?? [], t).toEqual([]);
    }
    const { data: profiles } = await kim.from("profiles").select("id");
    expect(profiles?.map((p) => p.id)).not.toContain(ALEX);
  });

  it("ser antal pass och fokus – men aldrig mående, anteckningar eller vikter", async () => {
    const rows = await overview();
    expect(rows).toHaveLength(1);
    const [row] = rows;
    expect(row.display_name).toBe("Alex #10");
    expect(row.sessions_last_week).toBe(2);
    expect(row.main_focus).toBe("explosivitet");
    expect(row.complement_focuses).toEqual(["axelstabilitet", "lopstyrka"]);
    const text = JSON.stringify(rows);
    expect(text).not.toContain("HEMLIG");
    expect(text).not.toMatch(/sleep|soreness|energy|weight|knaboj/);
  });

  it("ser ingenting när spelaren slutar dela", async () => {
    await alex.from("group_members").update({ share_sessions: false, share_focus: false }).eq("group_id", GROUP);
    const [row] = await overview();
    expect(row.sessions_this_week).toBeNull();
    expect(row.sessions_last_week).toBeNull();
    expect(row.last_session).toBeNull();
    expect(row.main_focus).toBeNull();
    expect(row.complement_focuses).toBeNull();
    await alex.from("group_members").update({ share_sessions: true, share_focus: true }).eq("group_id", GROUP);
  });

  it("kan inte ändra spelarens delningsval", async () => {
    await alex.from("group_members").update({ share_focus: false }).eq("group_id", GROUP);
    await kim.from("group_members").update({ share_focus: true }).eq("user_id", ALEX);
    const { data } = await alex.from("group_members").select("share_focus").eq("group_id", GROUP).single();
    expect(data?.share_focus).toBe(false);
    await alex.from("group_members").update({ share_focus: true }).eq("group_id", GROUP);
  });

  it("en annan tränare och en spelare utanför gruppen ser ingenting", async () => {
    expect(await overview(robin)).toEqual([]);
    expect(await overview(sam)).toEqual([]);
    expect((await robin.from("group_members").select("*")).data).toEqual([]);
    expect((await sam.from("groups").select("*")).data).toEqual([]);
  });

  it("en spelare kan inte skapa grupper", async () => {
    const { error } = await sam.from("groups").insert({ name: "Eget lag", invite_code: "ABCDEFGH" });
    expect(error?.code).toBe("42501");
  });
});

describe("gå med och lämna", () => {
  it("fel kod ger ett tydligt fel", async () => {
    const { error } = await sam.rpc("join_group", { code: "XXXX-XXXX" });
    expect(error?.message).toContain("Ingen grupp");
  });

  it("Sam går med, delar bara antal pass, och ser inte andra medlemmar", async () => {
    const { data, error } = await sam.rpc("join_group", { code: "test-2345", member_name: "Sam" });
    expect(error).toBeNull();
    expect(data).toBe(GROUP);
    expect((await sam.from("group_members").select("user_id")).data).toEqual([{ user_id: SAM }]);
    const { data: rows } = await kim.rpc("group_overview", { gid: GROUP });
    const samRow = rows!.find((r) => r.user_id === SAM)!;
    expect(samRow.sessions_this_week).toBeTypeOf("number");
    expect(samRow.main_focus).toBeNull();
    expect(JSON.stringify(rows)).not.toContain("HEMLIGT");
  });

  it("Sam kan lämna gruppen", async () => {
    await sam.from("group_members").delete().eq("group_id", GROUP);
    const { data: rows } = await kim.rpc("group_overview", { gid: GROUP });
    expect(rows!.map((r) => r.user_id)).toEqual([ALEX]);
  });

  it("tränaren kan inte gå med i sin egen grupp", async () => {
    const { error } = await kim.rpc("join_group", { code: "TEST2345" });
    expect(error?.message).toContain("tränare");
  });
});

describe("sparade pass och pass från tränaren", () => {
  const items = [{ slug: "knaboj-skivstang", sets: 3, reps: "5", rir: 2 }];
  let kimTemplate = "";
  let alexTemplate = "";

  afterAll(async () => {
    await kim.from("session_templates").delete().neq("id", "00000000-0000-4000-8000-000000000000");
    await alex.from("session_templates").delete().neq("id", "00000000-0000-4000-8000-000000000000");
    await sam.from("group_members").delete().eq("user_id", SAM);
  });

  it("en spelare sparar egna pass som bara hen ser", async () => {
    const { data, error } = await alex.from("session_templates").insert({ name: "HEMLIGT eget pass", category: "styrka", items }).select("id").single();
    expect(error).toBeNull();
    alexTemplate = data!.id;
    expect((await sam.from("session_templates").select("*")).data).toEqual([]);
    expect((await kim.from("session_templates").select("*")).data).toEqual([]);
    await sam.from("session_templates").update({ name: "Kapat" }).eq("id", alexTemplate);
    await kim.from("session_templates").delete().eq("id", alexTemplate);
    const { data: still } = await alex.from("session_templates").select("name").eq("id", alexTemplate).single();
    expect(still?.name).toBe("HEMLIGT eget pass");
  });

  it("databasen kräver namn, giltig kategori och 1–30 övningar", async () => {
    expect((await alex.from("session_templates").insert({ name: "", category: "styrka", items })).error).not.toBeNull();
    expect((await alex.from("session_templates").insert({ name: "X", category: "fel", items })).error).not.toBeNull();
    expect((await alex.from("session_templates").insert({ name: "X", category: "styrka", items: [] })).error).not.toBeNull();
  });

  it("tränaren delar till hela gruppen – medlemmar ser passet, andra inte", async () => {
    const { data } = await kim.from("session_templates").insert({ name: "Lagets styrka", category: "styrka", items }).select("id").single();
    kimTemplate = data!.id;
    const { error } = await kim.from("template_shares").insert({ template_id: kimTemplate, group_id: GROUP });
    expect(error).toBeNull();
    // Spelaren läser aldrig tränarens tabell direkt, bara via funktionen.
    expect((await alex.from("session_templates").select("id").eq("id", kimTemplate)).data).toEqual([]);
    const { data: shared } = await alex.rpc("shared_templates");
    expect(shared?.map((t) => t.name)).toEqual(["Lagets styrka"]);
    expect(shared?.[0].personal).toBe(false);
    expect((await sam.rpc("shared_templates")).data).toEqual([]);
    expect((await robin.rpc("shared_templates")).data).toEqual([]);
  });

  it("ett individuellt pass syns bara för den spelaren", async () => {
    await sam.rpc("join_group", { code: "TEST2345", member_name: "Sam" });
    const { data } = await kim.from("session_templates").insert({ name: "Bara Alex", category: "power", items }).select("id").single();
    const { error } = await kim.from("template_shares").insert({ template_id: data!.id, group_id: GROUP, member_id: ALEX });
    expect(error).toBeNull();
    const alexNames = (await alex.rpc("shared_templates")).data!.map((t) => t.name).sort();
    const samNames = (await sam.rpc("shared_templates")).data!.map((t) => t.name);
    expect(alexNames).toEqual(["Bara Alex", "Lagets styrka"]);
    expect(samNames).toEqual(["Lagets styrka"]);
    // Sam ser inte vilka andra som fått pass.
    expect((await sam.from("template_shares").select("*")).data).toEqual([]);
  });

  it("den som lämnar gruppen ser inte längre lagets pass", async () => {
    await sam.from("group_members").delete().eq("user_id", SAM);
    expect((await sam.rpc("shared_templates")).data).toEqual([]);
  });

  it("tränaren kan inte dela till någon utanför gruppen eller i någon annans grupp", async () => {
    expect((await kim.from("template_shares").insert({ template_id: kimTemplate, group_id: GROUP, member_id: SAM })).error).not.toBeNull();
    const { data: robinT } = await robin.from("session_templates").insert({ name: "Robins", category: "bal", items }).select("id").single();
    expect((await robin.from("template_shares").insert({ template_id: robinT!.id, group_id: GROUP })).error).not.toBeNull();
    await robin.from("session_templates").delete().eq("id", robinT!.id);
  });

  it("en spelare kan inte dela pass och inte dela någon annans pass", async () => {
    expect((await alex.from("template_shares").insert({ template_id: alexTemplate, group_id: GROUP })).error).not.toBeNull();
    expect((await robin.from("template_shares").insert({ template_id: kimTemplate, group_id: GROUP })).error).not.toBeNull();
  });

  it("exporten innehåller egna sparade pass", async () => {
    const { data } = await alex.rpc("export_my_data");
    expect(JSON.stringify(data)).toContain("HEMLIGT eget pass");
    expect(JSON.stringify((await sam.rpc("export_my_data")).data)).not.toContain("HEMLIGT eget pass");
  });
});
