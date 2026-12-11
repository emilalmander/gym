# GAMEPLAN GYM

Styrka och fys för handbollsspelare (13+), planerat efter matcherna. Systerapp till
[GAMEPLAN](https://github.com/emilalmander/handboll): samma teknik, samma designsystem
(fast rött och svart) och samma integritetsprinciper.

Träningen fördelas på korta, täta gympass mellan matcherna (**microdosing**). MD-etiketterna
räknar gympass, inte kalenderdagar: MD+1 och MD+2 är de två första passen efter förra matchen,
MD-2 och MD-1 de två sista före nästa. Dagen efter match är vilodag, eller ett extra tungt pass
för den som spelade lite. Se [docs/PLAN.md](docs/PLAN.md).

- [docs/PLAN.md](docs/PLAN.md) – plan, MD-modellen och antaganden
- [docs/ARKITEKTUR.md](docs/ARKITEKTUR.md) – teknik, datamodell, säkerhet
- [docs/DESIGN.md](docs/DESIGN.md) – designsystem och skrivregler
- `npm run demo` – bygger en klickbar demo (en HTML-fil) med appens riktiga logik

## Vad fungerar i steg 1

- **Konto och kom igång:** namn, födelseår (frivilligt), position, vana och utrustning
  (gym, hemma, kroppsvikt). Huvudfokus och högst tre kompletterande. Nybörjare börjar med
  kroppsvikt och teknik.
- **Kalender:** matcher, lagets träningar (en gång eller samma dag varje vecka, lätt/normal/tuff)
  och egna gympass. Veckovy med MD-etiketter.
- **Idag:** veckoremsa, dagens MD-dag och syfte, frivilligt mående (sömn, energi, ömhet 1–5) som
  sänker volymen vid låga värden, förslag på pass, byt övning, lägg till skadeförebyggande block,
  "Jag spelade lite eller inte alls" dagen efter match.
- **Loggning:** stora knappar, ett tryck per set, vikt + reps och reps kvar (RIR). Varje set
  sparas direkt och ligger i en kö i telefonen om nätet går – skickas när det kommer tillbaka.
  Inga popup-fönster under passet. Avsluta med ansträngning 1–10 och en anteckning (frivilligt).
- **Utveckling:** pass per vecka, tyngsta set per övning som kurva, pass per MD-dag och historik.
- **Mina pass:** bygg egna pass med övningar från banken, spara dem i kategorier (Styrka MD+1,
  Power MD+2, Explosivt MD-2, Toppning MD-1, Bål, Skadeförebyggande, Rörlighet, Eget) och starta
  dem. Före start kan man ändra set, reps, reps kvar, byta, flytta eller ta bort övningar –
  för just det passet eller sparat.
- **Pass från tränaren:** tränaren gör pass och delar dem med hela laget eller enskilda spelare.
  Spelaren ser dem under "Från tränaren", kan köra dem som de är, ändra innan start eller spara
  en egen kopia. Tränarens original ändras aldrig.
- **Övningsbank** (versionerad i kod) och fem **skadeförebyggande block** med källor: axel, knä
  och landning, baksida lår, ljumske, fotled.
- **Lag:** tränaren skapar en grupp och delar en kod. Spelaren väljer själv om tränaren får se
  antal pass per vecka och/eller fokus. Mående, anteckningar, vikter och övningar delas aldrig.
- **Dina data:** export av allt (JSON), radering av kontot, sida i klartext om datan.
- **PWA:** kan läggas till på hemskärmen. Service workern cachar aldrig personliga sidor.

## Kom igång lokalt

Krav: Node 20+, Docker (för lokal Supabase).

```bash
npm install
npx supabase start          # lokal Supabase på portarna 553xx (krockar inte med GAMEPLAN)
cp .env.example .env.local  # värdena stämmer för lokal Supabase
npm run dev                 # http://localhost:3000
```

`npx supabase db reset` laddar om schemat och testdatan i `supabase/seed.sql`.

### Testkonton (endast lokalt, lösenord `gameplan123`)

| E-post | Roll |
|---|---|
| `spelare@gym.test` | Alex, spelare med 8 veckors pass, matcher på lördagar och med i F15 Testlaget |
| `annan@gym.test` | Sam, annan spelare (för integritetstester) |
| `tranare@gym.test` | Kim, tränare för F15 Testlaget (kod `TEST-2345`) |
| `tranare2@gym.test` | Robin, tränare utan lag |

### Kommandon

| Kommando | Gör |
|---|---|
| `npm test` | Enhetstester (MD-modellen, passförslag, övningsbank, setkö) |
| `npm run test:rls` | Integritetstester mot lokal Supabase (kräver `supabase start`) |
| `npm run test:e2e` | Helhetstest i mobilvy (iPhone 13) mot en körande app (`npm run dev`) efter `db reset` |
| `npm run typecheck` / `npm run lint` | Typkontroll och lint |
| `npm run db:types` | Genererar `src/lib/database.types.ts` från lokal databas |
| `npm run demo` | Bygger `demo/dist/index.html` |

## Driftsättning (gratis: Supabase Free + Vercel Hobby)

### 1. Supabase

1. Skapa ett projekt på [supabase.com](https://supabase.com) i regionen **Stockholm (eu-north-1)**.
2. Skicka upp schemat:
   ```bash
   npx supabase login
   npx supabase link --project-ref <projekt-id>
   npx supabase db push
   ```
   `db push` kör bara migreringarna. **Testdatan i `supabase/seed.sql` körs aldrig i produktion.**
3. **Authentication → Providers → Email:** stäng av **Confirm email**. Appen skickar inga mejl.
4. **Authentication → Policies:** minsta lösenordslängd 8.
5. **Authentication → URL Configuration:** sätt *Site URL* till appens adress.

### 2. Vercel

1. Importera repot i Vercel. `vercel.json` lägger funktionerna i Stockholm (`arn1`), nära databasen.
2. Miljövariabler: `NEXT_PUBLIC_SUPABASE_URL` och `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
   (Supabase → Project Settings → API). **Ingen** service- eller secret-nyckel behövs.

### 3. Drift utan e-post

- **Glömt lösenord:** kör `supabase/snippets/nytt-losenord.sql` i Supabase SQL-editor med
  spelarens e-post och ett tillfälligt lösenord. Spelaren byter under Profil.
- **Göra någon till tränare:** tränaren skapar ett vanligt konto, sedan körs
  `supabase/snippets/gor-till-tranare.sql`. Nya konton är alltid spelare.
- Supabase Free pausar projekt som inte använts på en vecka. Starta igen i Supabase.

## Integritet och säkerhet

- Row Level Security på alla tabeller: bara ägaren läser och skriver sina rader.
- Sammansatta främmande nycklar `(id, user_id)` – ett set kan aldrig hamna i någon annans pass.
- Tränaren har inga rättigheter till spelarnas tabeller. Översikten går via `group_overview()`
  (`security definer`), som kontrollerar att anroparen är gruppens tränare och bara returnerar
  det spelaren delar just nu.
- Utloggade (`anon`) har inga rättigheter till tabeller eller funktioner. Nya funktioner får
  automatiskt `execute` borttaget för `public` och `anon`.
- Sparade pass är privata. Spelaren läser tränarens delade pass bara via
  `shared_templates()` (`security definer`), som kräver att spelaren är med i gruppen just nu
  och att passet är delat med hela gruppen eller just den spelaren. Tränaren kan bara dela till
  sina egna grupper och till spelare som är med i dem.
- Mående är hälsodata: frivilligt, en rad per dag, delas aldrig och ingår i export och radering.
- Ingen kroppsvikt, inga kalorier, inga topplistor. Förslagen är inte medicinska råd.

## Antaganden

- Microdosing-beskrivningen kom avkortad vid punkt 6 ("Individual playing time and …"). Det som
  byggts: spelare som spelade lite kan markera det dagen efter matchen och får då ett extra tungt
  pass i stället för vila. Resten av punkt 6 läggs in när den finns.
- Färre pass mellan matcherna: nästa match styr (1 pass → MD-1, 2 → MD-2 och MD-1, 3 → MD+1,
  MD-2 och MD-1). Pass i mitten blir extrapass; vid uppehåll på 9+ dagar växlar tungt och kraft.
- Veckor utan match visas som UTV (utveckling) och växlar mellan tungt och kraft.

## Senare (inte i steg 1)

Tränaren lägger in lagets matcher, gemensamt konto med GAMEPLAN, fysiska tester.
