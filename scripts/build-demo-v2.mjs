// Bygger demo 2 (app-best practice) till demo-v2/dist/index.html (en enda fil).
// Demon använder appens riktiga MD-logik, övningsbank och passförslag.
import { build } from "esbuild";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const result = await build({
  entryPoints: [`${root}demo-v2/app.tsx`],
  bundle: true,
  minify: true,
  write: false,
  format: "iife",
  jsx: "automatic",
  target: "es2020",
  alias: { "@": `${root}src` },
  define: { "process.env.NODE_ENV": '"production"' },
});
const js = result.outputFiles[0].text.replace(/<\/script/gi, "<\\/script");
const css = readFileSync(`${root}demo-v2/style.css`, "utf8");
const html = `<!DOCTYPE html>
<html lang="sv">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>GAMEPLAN GYM – demo 2</title>
<meta name="claude:search" content="Klickbar mobilappsdemo av ett gymprogram för handbollsspelare som planerar pass utifrån matchdagar (MD). Man ser dagens pass, anpassar det, loggar set en övning i taget med vilotimer och följer sin utveckling. Mörkt rött glastema med bottenmeny, ark och tomma lägen.">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@600;700;800&family=Inter:wght@400;500;600;700&display=swap">
<style>${css}</style>
</head>
<body>
<div class="scene" aria-hidden="true"></div>
<div id="root"><p style="padding:24px;color:#c3aeb1">Laddar GAMEPLAN GYM…</p></div>
<script>${js}</script>
</body>
</html>
`;
mkdirSync(`${root}demo-v2/dist`, { recursive: true });
writeFileSync(`${root}demo-v2/dist/index.html`, html);
console.log(`demo-v2/dist/index.html (${Math.round(html.length / 1024)} kB)`);
