import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Integrationstest mot lokal Supabase (kräver `npx supabase start` + `npx supabase db reset`).
export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    include: ["tests/rls/**/*.test.ts"],
    testTimeout: 20000,
    fileParallelism: false,
  },
});
