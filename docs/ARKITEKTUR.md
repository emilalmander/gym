# GAMEPLAN GYM – arkitektur

## Översikt

```
Webbläsare (mobil först, PWA)
   │  Server Components + Server Actions (inget eget API)
   ▼
Next.js 16 på Vercel (arn1) ── src/proxy.ts förnyar sessionen, skickar utloggade till /logga-in
   │  @supabase/ssr – alltid med användarens egen session
   ▼
Supabase (Stockholm): Postgres + Auth
   └─ Row Level Security på varje tabell (bara ägaren)
```

| Val | Varför |
|---|---|
| Next.js 16, App Router | Server Components läser data direkt, Server Actions för all skrivning. Allt är personligt och renderas per request. `proxy.ts` ersätter middleware. |
| TypeScript + Zod | Typer från databasen (`npm run db:types`) och validering av all indata i varje Server Action. |
| Tailwind CSS 4 | Tokens i `src/app/globals.css`, komponenter i `src/components/ui.tsx`. |
| Supabase | Postgres med RLS och inbyggd inloggning. Ingen service-nyckel i appen. |

## Kodstruktur

```
src/
├── app/
│   ├── page.tsx              Startsida för utloggade
│   ├── (auth)/               Logga in, skapa konto, glömt lösenord (förklarar SQL-återställning)
│   ├── kom-igang/            Profil första gången
│   ├── om-dina-data/         Klartext om datan
│   └── (app)/                Inloggad app med bottenmeny
│       ├── idag/             Dagens MD-dag, mående, passförslag, starta pass
│       ├── kalender/         Matcher, träningar, egna gympass
│       ├── pass/[id]/        Loggning (klient med offlinekö) och sammanfattning av gjorda pass
│       ├── utveckling/       Pass per vecka, kurva per övning, per MD-dag, historik
│       ├── ovningar/         Övningsbank och skadeförebyggande block med källor
│       ├── profil/           Profil, lag, export, nytt lösenord, radering
│       └── tranare/          Tränarens grupper och spelarnas delade översikt
├── components/               UI-komponenter
├── content/ovningar/         Övningsbanken och blocken (typad, versionerad i kod)
├── lib/
│   ├── md.ts                 MD-modellen (rena funktioner)
│   ├── suggest.ts            Passförslag (rena funktioner)
│   ├── focus.ts              Fokus, positioner, vana
│   ├── set-queue.ts          Offlinekön för set
│   ├── actions/              Server Actions
│   ├── data/                 Läsfunktioner (Data Access Layer)
│   ├── auth.ts               Session och profil
│   └── supabase/             Klienter för server och proxy
└── proxy.ts
supabase/migrations/          Schema, RLS och funktioner
supabase/seed.sql             Testdata (bara lokalt)
supabase/snippets/            SQL för tränarroll och nytt lösenord
tests/unit/                   Enhetstester
tests/rls/                    Integritetstester mot lokal databas
scripts/e2e-smoke.mjs         Helhetstest i mobilvy
demo/                         Klickbar demo (byggs till en HTML-fil)
```

## MD-modellen (`src/lib/md.ts`)

`planDays(from, count, matches, fieldSessions)` ger en `MdDay` per dag med etikett, typ av pass,
dagar till och från match och flaggor. Allt är rena funktioner utan databas, så modellen testas
fullt ut i `tests/unit/md.test.ts`.

1. Tiden delas i avsnitt: före första matchen, mellan två matcher, efter sista.
2. Dagen efter match är `recovery`, eller `compensation` (extra tungt) om spelaren markerat att
   hen spelade lite (vid dubbelmatch krävs det för alla matcher den dagen).
3. Passdagar är lagets träningar och egna gympass. Finns inga: alla dagar mellan två matcher,
   annars mån/tis/tor/fre.
4. Från slutet: MD-1 priming, MD-2 explosivt. Från början (om det finns en förra match):
   MD+1 tungt, MD+2 kraft. Pass i mitten heter MD+3 … och blir extrapass; vid 9+ dagar mellan
   matcherna växlar de mellan tungt och kraft.
5. Tuff planträning samma dag som ett tungt pass flaggar `avoidHeavyLowerBody`.

`suggestSession()` i `src/lib/suggest.ts` väljer övningar ur banken efter passtyp, vana,
utrustning, fokus, position (målvakter får ljumskblock), mående och valda block.

### Gymtillgänglighet (`src/lib/gym-access.ts`)

Gym finns alla dagar utom de som spelaren stänger: återkommande veckodagar (med valfritt slutdatum) eller
enstaka dagar, som går före. `planWithAccess()` kör `planDays()` med `trainingDays: "available"`, så att
planträningar bara räknas som belastning. `proposeForAccess()` ger ett förslag fram till nästa match, eller
`null` när cykeln inte påverkas. Används än så länge bara i Tavlan; appens sidor kör `trainingDays: "planned"`.

### Extrapass och vilodagar (`src/lib/cycle-planner.ts`)

Med `extras: "roles"` fylls inte dagarna mellan MD+2 och MD-2. MD+3 (core och rörlighet) läggs först.
`rankGap()` tar sedan fram alla tillåtna sätt att lägga MD-4, MD-3 och vila fram till MD-2 och
poängsätter dem, bäst först. Poängen är startvärden i `SCORE`. Över 14 dagar mellan matcherna blir
mittendelen utvecklingspass högst fyra dagar i veckan. `planWithAccess()` använder alltid det här läget.

### Förslag och godkännande (`src/lib/cycle-choice.ts`)

`showPlan()` visar appens cykel med spelarens sparade cykler ovanpå. En sparad cykel hör till två matcher,
så en ändrad match nollställer den. `searchCycle()` tar fram alla rimliga cykler, bäst först, med låsta
dagar och pass som redan är gjorda. Utan låsta dagar ger den samma cykel som `planWithAccess()` (testat).

- `proposeChange()`: match, gymtillgänglighet eller handboll ändras. `null` = fråga inte.
- `otherProposals()`, `changeDay()`, `moveMissed()`: annat förslag, egen ändring, flyttat pass.
- `keepShown()`, `approveShown()`, `savedWith()`: behåll, godkänn, välj ett förslag.

Dagar som varit ändras aldrig. Ett missat pass läggs bara in igen när spelaren flyttar det eller ber om
en ny cykel. Alternativ finns mellan två matcher med högst 14 dagar emellan.

Tavlan (den vita demon) ligger i `demo/tavlan/` och byggs med `npm run demo:tavlan` till `demo/dist/tavlan.html`.

## Loggning utan nät

Klienten skapar setets id (UUID). Ett avbockat set läggs i en kö i `localStorage`
(`src/lib/set-queue.ts`) och skickas med `saveSets()`, som gör upsert på id – samma set kan
skickas flera gånger utan dubbletter. Kön skickas när sidan öppnas, vid `online`-händelsen och
var tionde sekund. Avsluta passet kräver att kön är tom. Service workern cachar aldrig sidor med
personlig data, bara statiska filer och en offlinesida.

## Datamodell

| Tabell | Innehåll |
|---|---|
| `profiles` | Roll, namn, födelseår, position, vana, utrustning, huvudfokus, högst tre kompletterande. Skapas av trigger, alltid som `player`. |
| `matches` | Datum, motståndare, `played_little`. |
| `field_sessions` | Lagets träningar (`team`, lätt/normal/tuff) och egna gympass (`gym`). |
| `workouts` | Datum, MD-etikett, passtyp, status (högst ett pågående), ansträngning 1–10, anteckning. |
| `workout_exercises` | Övning (slug), ordning, källa (bas, fokus, block), mål för set/reps/RIR. |
| `workout_sets` | Klientens id, setnummer, vikt, reps, RIR. Unikt per övning och setnummer. |
| `wellness_checks` | Sömn, ömhet, energi 1–5. En rad per dag. |
| `session_templates` | Sparade pass: namn, kategori, anteckning, övningar (jsonb, 1–30 st med slug, set, reps, RIR). Bara ägaren. |
| `template_shares` | Tränarens delning av ett eget pass till en grupp (`member_id` null = hela gruppen) eller en spelare. |
| `groups`, `group_members` | Tränarens grupper och spelarens delningsval (`share_sessions`, `share_focus`). |

Alla barn har sammansatta främmande nycklar `(id, user_id)` mot sin förälder.

Funktioner (alla `revoke` för `public` och `anon`): `join_group`, `group_overview`
(`security definer`, kontrollerar tränaren, returnerar bara det som delas),
`is_group_coach`, `is_group_member`, `shared_templates` (`security definer`, pass som delats
med anroparen via en grupp den är med i), `export_my_data`, `delete_my_account`.

Ett sparat pass startas som ett vanligt pass (`startWorkout`) med källan `egen`. MD-etiketten är
dagens (eller "Extra" en dag utan gympass) och passtypen följer kategorin
(`src/lib/templates.ts`).

## Tester

- `tests/unit` – MD-modellen, passförslag, övningsbanken (varje rörelse har kroppsviktsalternativ),
  offlinekön.
- `tests/rls` – 29 tester: utloggade når ingenting, isolering mellan spelare, främmande nycklar,
  ingen egen tränarroll, tränaren läser inga tabeller, översikten innehåller inga hemligheter,
  delningsval respekteras, export, sparade pass och tränarens delning (hela laget, enskild
  spelare, inte efter att man lämnat, aldrig till någon utanför gruppen).
- `scripts/e2e-smoke.mjs` – 22 steg i iPhone 13-vy från nytt konto till radering, inklusive
  loggning utan nät, egna pass, tränarens delade pass och tränarens vy.

Tavlans profil har inte längre position eller fokus. Passen styrs av erfarenhet, utrustning, variation och passlängd.
`LEN` i `demo/tavlan/index.html` säger vad Kort behåller och Långt lägger till per passtyp, och `varied()` byter övningar
mellan veckorna med samma frö per vecka (`seededRandom` och `VARIATION` ur `src/lib/variation.ts`), inom samma rörelse,
kategori och belastning. Längd och utrustning för ett enskilt pass sparas i `S.tweak` och rör aldrig profilen.
Den riktiga appens profil, `focus.ts` och `suggest.ts` är oförändrade.

### Antal pass per vecka

`src/lib/training-amount.ts` håller normalt antal pass per vecka och val för en enskild vecka. Antalet är ett tak som
`showPlan` lägger på den färdiga matchcykeln: de minst viktiga passen blir vila, övriga ligger kvar på sina dagar.
Ordningen är MD-1, MD-2, MD+1, MD+2, sedan extrapassen, där det viktigaste utvecklingsmålet avgör vilket som går först.
Varje val gäller från ett datum, så dagar som har varit ändras inte. Ett pass som spelaren själv lägger till på en ledig
dag räknas utöver taket (`SavedCycle.added`). Utan val är matchcykeln exakt som förut. Används bara i Tavlan än så länge.

### Atlet

Atlet är samma app utan matcher. `src/lib/athlete-week.ts` föreslår veckan: mål och prioriteringar ger varje passtyp en vikt
(`weightsFor`), passen delas ut efter vikt och placeras efter regler och poäng (`suggestWeek`, `placePasses`, `replanWeek`).
Styrka ligger aldrig två dagar i rad och explosivt aldrig dagen efter styrka. Ett pass som inte får plats lämnas utanför.
I Tavlan ligger Atletens uppgifter i `S.ath`, skilt från Idrottarens matchcykel, så att man kan byta fram och tillbaka.
En godkänd vecka sparas i `S.ath.weeks` och ändras bara av användaren. Veckor utan godkännande räknas fram som förslag.

Bål (`core`) och rörlighet (`mobility`) är egna passtyper. Idrottarens MD+3 är fortfarande Core och rörlighet, enligt
dokumentet. Rörlighet kan läggas till för hand på en dag i båda profilerna (`mobStore()`) och räknas inte in i veckans antal.

### Ändra dagens pass och extrapass

I Tavlan har varje övning i dagens pass Justera, Byt och tärning, med samma rader (`editRows`) som i Mina pass. Ändringarna
sparas i `S.dayEdit` för den dagen och gäller så länge passtypen är densamma. Andra dagar, profilen och övningsurvalet
påverkas inte. Extrapass ligger i `S.extra`, skilt från matchcykeln och Atletens vecka, och räknas inte in i veckans antal.

### Personlig tränare (Tavlan)

`src/lib/coach.ts` läser hälsokollen och de loggade passen. Varje funktion svarar med det den ser, eller `null` när underlaget är för litet. Den ändrar aldrig något.

- **Tröghet:** minst tre av de fem senaste dagarna måste vara låga. Med minst 14 tidigare svar på fyra veckor jämförs svaren med spelarens egen nivå, annars gäller en fast gräns. En enskild dag ger bara små ändringar: en låg fråga ger en rep mer i reserv, två eller fler ger även en fjärdedel färre set (tidigare halverades passet).
- **Insikter:** vila eller lättare pass och mönster efter en passtyp (båda profilerna). Antal pass, bortglömd prioritering och övning som står still (bara Atlet).
- **Visning:** högst ett förslag, under dagens pass, med vad appen ser, varför, förslaget och valen ja, justera och nej. Efter ett svar är det tyst i tre dagar, och samma förslag väntar 7 dagar (vila) eller 21 dagar (övriga).
- **Idrottare:** bara extrapass (MD+3, MD-4, MD-3) kan bytas mot vila (`restInstead` i `cycle-choice.ts`). Passet flyttas inte till en annan dag.
- **Utveckling:** "Vad tränaren ser" skiljer på det som är loggat och appens tolkning.

Gränserna är startvärden och ligger överst i `coach.ts`. Läget sparas i `S.trainer` (`snooze`, `last`, `met`, `ease`, `swap`).

### Anteckningar, volym, påminnelser och delning (Tavlan)

- **Historik:** passets anteckning sparas som `note` i historiken och går att ändra i efterhand. Den delas aldrig. Alla pass går att öppna.
- **Volym:** `weekVolume` räknar klara set och kilo × reps per vecka. `volumeJump` kräver två veckor i rad klart över de fyra före.
- **Frågan om hur träningen känns:** bara Atlet, minst tre veckor och sex pass mellan gångerna (`askFeeling`). "För lätt" och "för tung" ger ett förslag att godkänna.
- **Omplanering:** är hälsokollen låg över tid (`wellTrend`) föreslår appen först att det missade passet släpps.
- **Delningslänk:** `src/lib/share-pass.ts` lägger hela passet i länken och kontrollerar allt vid inläsning. Anteckningen följer inte med. Den riktiga appen ska i stället spara en kopia och ge en kort länk.
- **Extern tränare och påminnelser** är simulerade. Den riktiga appen behöver läsrättigheter per mottagare, möjlighet att återkalla dem och notiser.

### Tavlan på telefon (högst 760 px)

- Menyn ligger längst ner med Idag, Matchcykeln, Mina pass, Utveckling och Mer (Övningar, Hälsa, Profil). Sidans viktigaste knappar (`.acts`) ligger fast ovanför.
- `phone()` körs efter varje `render()` och fäller ihop långa sidor. Vad som är öppet minns appen i `folds`. Datorns utseende påverkas inte.
- Paneler öppnas nerifrån med stängknappen längst ner. Rullningen behålls när innehållet ritas om, och meddelanden ligger i `#toast` så att tangentbordet inte stängs.
- Androids bakåtknapp stänger panelen eller passet (`syncBack`, `popstate`).
