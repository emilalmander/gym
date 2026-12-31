// Bygger Tavlan (den vita demon) till demo/dist/tavlan.html med appens riktiga matchcykelkod.
import { build } from "esbuild";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const result = await build({
  entryPoints: [`${root}demo/tavlan/engine.ts`],
  bundle: true,
  minify: true,
  charset: "utf8",
  write: false,
  format: "iife",
  globalName: "GP",
  target: "es2020",
  alias: { "@": `${root}src` },
});
const js = result.outputFiles[0].text.replace(/<\/script/gi, "<\\/script");
const source = readFileSync(`${root}demo/tavlan/index.html`, "utf8");
if (source.split("/*GP*/").length !== 2) throw new Error("demo/tavlan/index.html ska ha exakt en plats för /*GP*/");
const html = source.replace("/*GP*/", () => js);
mkdirSync(`${root}demo/dist`, { recursive: true });
writeFileSync(`${root}demo/dist/tavlan.html`, html);
console.log(`demo/dist/tavlan.html (${Math.round(html.length / 1024)} kB)`);
