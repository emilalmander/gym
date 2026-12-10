// =====================================================================
// GAMEPLAN GYM – helhetstest i mobilvy (iPhone 13)
//
// Skapar ett nytt konto och går igenom spelarflödet:
// registrering → kom igång → kalender (match och träningar) → Idag med
// MD-etikett och mående → starta pass → logga set (även utan nät) →
// avsluta → utveckling → gå med i lag → tränaren ser bara det som delas →
// export → radering av kontot.
//
// Kräver att appen kör (npm run dev) mot lokal Supabase med testdata
// (npx supabase db reset). Kör: npm run test:e2e
// Miljövariabler: BASE_URL (standard http://localhost:3000), PW_CHROMIUM_PATH.
// =====================================================================
import { chromium, devices } from "playwright";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const SHOTS = process.env.SHOTS; // mapp för skärmbilder (frivilligt)
const email = `e2e-${Date.now()}@gym.test`;
const password = "testlosen123";

const browser = await chromium.launch(process.env.PW_CHROMIUM_PATH ? { executablePath: process.env.PW_CHROMIUM_PATH } : {});
const context = await browser.newContext({ ...devices["iPhone 13"], locale: "sv-SE", timezoneId: "Europe/Stockholm" });
await context.addInitScript(() =>
  document.addEventListener("DOMContentLoaded", () => {
    const style = document.createElement("style");
    style.textContent = "nextjs-portal{display:none!important}";
    document.head.appendChild(style);
  }),
);
const page = await context.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
if (SHOTS) mkdirSync(SHOTS, { recursive: true });

let step = 0;
async function check(name, fn) {
  step++;
  try {
    await fn();
    console.log(`✓ ${step}. ${name}`);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/${String(step).padStart(2, "0")}.png`, fullPage: true });
  } catch (e) {
    console.error(`✗ ${step}. ${name}\n  ${e.message}`);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/fel-${step}.png`, fullPage: true });
    await browser.close();
    process.exit(1);
  }
}

const iso = (d) => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Stockholm" }).format(d);
const inDays = (n) => iso(new Date(Date.now() + n * 86400000));

await check("startsidan", async () => {
  await page.goto(BASE);
  await page.getByRole("heading", { name: /Bli starkare/ }).waitFor();
});

await check("skapa konto", async () => {
  await page.getByRole("link", { name: "Skapa konto" }).click();
  await page.getByLabel("Namn").fill("Testa");
  await page.getByLabel("E-post").fill(email);
  await page.getByLabel("Lösenord").fill(password);
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Skapa konto" }).click();
  await page.waitForURL("**/kom-igang");
});

await check("kom igång", async () => {
  await page.getByText("V9", { exact: true }).click();
  await page.getByText("Van", { exact: true }).click();
  await page.getByText("Fullt gym").click();
  await page.getByText("Explosivitet", { exact: true }).click();
  await page.getByText("Axelstabilitet", { exact: true }).last().click();
  await page.getByRole("button", { name: "Kom igång" }).click();
  await page.waitForURL("**/kalender?ny=1");
});

await check("lägg in en match och lagets träningar", async () => {
  await page.getByLabel("Datum").fill(inDays(4));
  await page.getByLabel("Mot vilka?").fill("HK Testlaget");
  await page.getByRole("button", { name: "Lägg till match" }).click();
  await page.getByText("Matchen är tillagd.").waitFor();
  await page.getByRole("button", { name: "+ Träning" }).click();
  for (const n of [0, 1, 3]) {
    await page.getByLabel("Datum").fill(inDays(n));
    await page.getByRole("button", { name: "Lägg till träning" }).click();
    await page.getByText(/planträningar är tillagda/).waitFor();
  }
  await page.getByText("Match: HK Testlaget").waitFor();
  assert.ok(await page.getByText("MD-1").first().isVisible(), "MD-1 syns i kalendern");
});

await check("hemsidan: dagens pass och Alla sidor från hemknappen", async () => {
  await page.goto(`${BASE}/hem`);
  await page.getByRole("link", { name: /Se och anpassa passet|Visa dagen/ }).waitFor();
  await page.getByRole("button", { name: "Alla sidor" }).click();
  await page.getByRole("dialog", { name: "Alla sidor" }).getByRole("link", { name: /Utveckling/ }).waitFor();
  await page.keyboard.press("Escape");
});

await check("Idag: MD-dag, mående och förslag", async () => {
  await page.goto(`${BASE}/idag`);
  await page.getByRole("heading", { name: "Idag" }).waitFor();
  // Idag är första träningsdagen i en följd av tre före matchen: MD-2 eller tidigare.
  await page.getByRole("button", { name: "Starta passet" }).waitFor();
  for (const label of ["Sömn", "Energi", "Ömhet"]) {
    await page.getByRole("group", { name: label }).getByRole("button", { name: "3" }).click();
  }
  await page.getByRole("button", { name: "+ Axel" }).click();
  await page.getByRole("button", { name: "Byt" }).first().click();
});

await check("starta passet", async () => {
  await page.getByRole("button", { name: "Starta passet" }).click();
  await page.waitForURL(/\/pass\/[0-9a-f-]{36}$/);
  await page.getByText(/av \d+ set/).waitFor();
});

await check("logga set med ett tryck", async () => {
  const first = page.getByRole("button", { name: /set 1 klart/ }).first();
  await first.click();
  await page.getByText("✓ Sparat").waitFor();
  assert.equal(await first.getAttribute("aria-pressed"), "true");
});

await check("utan nät: setet ligger kvar och sparas sedan", async () => {
  await context.setOffline(true);
  await page.getByRole("button", { name: /set 2 klart/ }).first().click();
  await page.getByText(/sparas när nätet är tillbaka/).waitFor();
  await context.setOffline(false);
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  await page.getByText("✓ Sparat").waitFor({ timeout: 15000 });
});

await check("använd appen under passet och kom tillbaka", async () => {
  await page.getByRole("link", { name: "Kalender", exact: true }).click();
  await page.waitForURL("**/kalender");
  await page.getByRole("link", { name: /Pass pågår/ }).click();
  await page.waitForURL(/\/pass\//);
  await page.getByRole("link", { name: "Hem" }).click();
  await page.getByText("Pass pågår").waitFor();
  await page.getByRole("link", { name: "Fortsätt passet" }).click();
  await page.waitForURL(/\/pass\//);
});

await check("sparade set finns kvar efter omladdning", async () => {
  await page.reload();
  await page.getByText(/^2 av \d+ set$/).waitFor();
});

await check("avsluta passet", async () => {
  await page.getByRole("button", { name: "7", exact: true }).click();
  await page.getByLabel(/Något att komma ihåg/).fill("Kändes bra");
  await page.getByRole("button", { name: "Avsluta passet" }).click();
  await page.waitForURL("**/utveckling?klart=1");
  await page.getByText("Bra jobbat!").waitFor();
  await page.getByRole("heading", { name: "Historik" }).waitFor();
});

await check("övningsbanken: flikar per passtyp", async () => {
  await page.goto(`${BASE}/ovningar`);
  for (const g of ["Ben", "Press", "Drag", "Komplex"]) await page.getByRole("heading", { name: g, exact: true }).waitFor();
  await page.getByRole("link", { name: /Explosivt/ }).click();
  await page.getByText(/Medicinbollskast/).first().waitFor();
  await page.getByRole("link", { name: /Skadeförebyggande/ }).click();
  await page.getByRole("link", { name: /^Axel/ }).first().click();
  await page.getByRole("heading", { name: "Källor" }).waitFor();
});

await check("gå med i laget och dela antal pass", async () => {
  await page.goto(`${BASE}/profil/lag`);
  await page.getByLabel(/Kod/).fill("TEST-2345");
  await page.getByLabel(/Ditt namn i gruppen/).fill("Testa #7");
  await page.getByRole("button", { name: "Gå med" }).click();
  await page.getByText("Du är med i F15 Testlaget.").waitFor();
});

await check("tränaren ser antal pass men inte anteckningar eller mående", async () => {
  const coach = await browser.newContext({ ...devices["iPhone 13"], locale: "sv-SE" });
  const cp = await coach.newPage();
  await cp.goto(`${BASE}/logga-in`);
  await cp.getByLabel("E-post").fill("tranare@gym.test");
  await cp.getByLabel("Lösenord").fill("gameplan123");
  await cp.getByRole("button", { name: "Logga in" }).click();
  await cp.waitForURL("**/tranare");
  await cp.getByRole("link", { name: /F15 Testlaget/ }).click();
  await cp.getByText("Testa #7").waitFor();
  await cp.getByText("1 pass den här veckan", { exact: false }).first().waitFor();
  const html = await cp.content();
  assert.ok(!html.includes("Kändes bra"), "anteckningen syns inte för tränaren");
  assert.ok(!html.includes("HEMLIG"), "hemliga testdata syns inte");
  await coach.close();
});

await check("exportera data", async () => {
  const res = await page.request.get(`${BASE}/profil/export`);
  assert.equal(res.status(), 200);
  const data = await res.json();
  assert.ok(JSON.stringify(data).includes("Kändes bra"), "exporten innehåller passet");
});

await check("radera kontot", async () => {
  await page.goto(`${BASE}/profil`);
  page.once("dialog", (d) => d.accept());
  await page.getByText("Radera konto").click();
  await page.getByRole("button", { name: "Radera mitt konto" }).click();
  await page.waitForURL("**/?raderad=1");
  await page.getByText("Ditt konto och all din data är raderad.").waitFor();
});

await browser.close();
assert.deepEqual(errors, [], `Fel i webbläsaren: ${errors.join("; ")}`);
console.log(`\nAlla ${step} steg gick igenom.`);
