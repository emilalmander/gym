import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { Database } from "@/lib/database.types";
import { supabaseEnv } from "./env";

/**
 * Supabase-klient för Server Components, Server Actions och Route Handlers.
 * Använder alltid den inloggade användarens session, så databasens
 * Row Level Security gäller fullt ut. Ingen service-nyckel används i appen.
 */
export async function createClient() {
  const cookieStore = await cookies();
  const { url, key } = supabaseEnv();

  return createServerClient<Database>(url, key, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Anropat från en Server Component – sessionen förnyas i proxy.ts.
        }
      },
    },
  });
}
