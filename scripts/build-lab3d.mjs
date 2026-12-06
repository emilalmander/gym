// Bygger 3D-labbet (fristående testmiljö) till lab/3d/dist/index.html – en enda fil.
import { build } from "esbuild";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const dir = `${root}lab/3d/`;
const result = await build({
  entryPoints: [`${dir}main.ts`],
  bundle: true,
  minify: true,
  write: false,
  format: "iife",
  target: "es2020",
  alias: { "@": `${root}src` },
});
const js = result.outputFiles[0].text.replace(/<\/script/gi, "<\\/script");
const html = `<!DOCTYPE html>
<html lang="sv">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>GAMEPLAN GYM – 3D-labb</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@600;700;800&family=Inter:wght@400;500;600;700&display=swap">
<style>${readFileSync(`${dir}style.css`, "utf8")}</style>
</head>
<body>
${readFileSync(`${dir}body.html`, "utf8")}
<script>${js}</script>
</body>
</html>
`;
mkdirSync(`${dir}dist`, { recursive: true });
writeFileSync(`${dir}dist/index.html`, html);
console.log(`lab/3d/dist/index.html (${Math.round(html.length / 1024)} kB)`);
