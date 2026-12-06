# GAMEPLAN GYM – plan för etapp 1

Systerapp till GAMEPLAN. Samma stack (Next.js 16, Supabase, Tailwind 4), samma glastema och samma
integritetsprinciper, men i **rött och svart**.

## 1. MD-logik (`src/lib/md.ts`, ren funktion)

För varje dag räknas avståndet till **nästa** match (`dNext`) och **förra** matchen (`dPrev`).
"Glappet" är antalet dagar mellan förra och nästa match.

| Situation | Etikett | Passtyp |
|---|---|---|
| Matchdag | MD | `match` – inget gympass, uppvärmning/aktivering |
| Tätt (glapp ≤ 4 dagar, t.ex. två matcher i veckan, cup) | Nästa match styr (t.ex. MD-1), förra visas som extra etikett | `recovery` om nästa match är ≥ 3 dagar bort, annars `activation` |
| dNext = 1 | MD-1 | `activation` (~20 min) |
| dNext = 2 | MD-2 | `power` (hopp, kast, snabba lyft, måttlig volym) |
| dPrev = 1 | MD+1 | `recovery` (rörlighet, lätt cykel, kompensationspass för den som spelat lite) |
| dPrev = 2 | MD+2 | `reload` (måttlig styrka och teknik) |
| dNext = 3–4 | MD-3 / MD-4 | `main` (tung styrka, excentriskt) – högst ett huvudpass i rad, se nedan |
| Längre från match | MD-5 … eller UTV | `development` (utvecklingsdag) |

- **Krock:** MD-1 och MD-2 vinner över MD+1/MD+2 ("nästa match styr"). MD+1/MD+2 vinner över MD-3/MD-4.
- **Ett huvudpass i rad:** blir både MD-4 och MD-3 `main` väljs ett (det utan tuff planträning, annars MD-4).
  Den andra dagen blir `reload`. Samma sak i veckor utan match: utvecklingsdagar varvas med `reload`.
- **Planträningar:** en dag med tuff planträning får flaggan `avoidHeavyLowerBody`. Passförslaget blir då
  överkropp/bål i stället för tung underkropp.
- **Dubbelmatcher och cup:** varje matchdag är MD. Dagen efter sista matchen är MD+1.
- **Veckor utan match:** utvecklingsdagar (UTV) med mer belastning.

## 2. Passförslag (`src/lib/suggest.ts`, ren funktion)

In: passtyp, fokus (1 huvud + högst 3 kompletterande), vana, utrustning, position, flaggor, mående.
Ut: övningar med set, reps och ansträngning (RIR = reps kvar). Nybörjare får bara nivå 1-övningar,
kroppsvikt/lätt belastning och fler reps kvar. Måendet (sömn, ömhet, energi 1–5) kan sänka volymen.

## 3. Datamodell (Supabase, RLS på allt)

| Tabell | Innehåll |
|---|---|
| `profiles` | namn, födelseår (frivilligt), position, vana, utrustning, huvudfokus + kompletterande (högst 3), roll |
| `matches` | datum, motstånd |
| `field_sessions` | planträningar: datum, intensitet (lätt/normal/tuff) |
| `workouts` | gympass: datum, MD-etikett, passtyp, status, kort reflektion (privat) |
| `workout_exercises` | övningar i passet (slug från övningsbanken i koden), mål |
| `workout_sets` | set: vikt, reps, RIR/RPE, klart-tid. Klienten skapar id, så samma set kan skickas om utan dubbletter |
| `wellness_checks` | mående före passet (hälsodata, delas aldrig) |
| `groups`, `group_members` | tränargrupp med kod, spelarens delningsval |

Tränaren läser bara via `group_overview(gid)` (`security definer`): antal pass per vecka och fokus,
om spelaren delar det. Mående och anteckningar returneras aldrig. `anon` får inga rättigheter, inte heller
på funktioner.

## 4. Sidor

| Sida | Innehåll |
|---|---|
| `/idag` | Dagens MD-etikett, passförslag, frivilligt mående, starta passet |
| `/kalender` | Veckovy med MD-etikett per dag, lägg till match och planträning |
| `/pass/[id]` | Logga i gymmet: stora knappar, ett tryck per set, byt övning, skadeförebyggande block |
| `/utveckling` | Historik, graf per övning, pass per vecka och per MD-dag |
| `/ovningar` | Övningsbanken |
| `/profil` | Profil, fokus, utrustning, lag, export, radering |
| `/tranare` | Tränarens grupper (bara för tränarroll) |

## 5. Etapper

1. Plan, MD-logik med tester, övningsbank, klickbar demo.
2. Appskal: konto, kom igång, designsystem, PWA.
3. Kalender, dagens pass, loggning (offline-säker), utveckling.
4. Tränare, export/radering, RLS-tester, Playwright, dokumentation.

## Antaganden

- **Ålder 13+.** Födelseår är frivilligt. Ingen vikt, kroppsform, kalorier eller topplistor.
  Vikten som loggas är bara vikten på stången/hanteln.
- **Position** använder GAMEPLANs koder (V6, H6, V9, M9, H9, LS, MV) så att ett gemensamt konto blir enkelt senare.
- **Vana:** nybörjare, van, mycket van.
- **Tätt = glapp på högst 4 dagar** mellan två matcher.
- **Högst ett huvudpass i rad.** Två tunga dagar i följd föreslås aldrig.
- **Planträningens intensitet** anges av spelaren (lätt/normal/tuff). Bara "tuff" påverkar förslaget.
- **Matchtid** sparas inte, bara datum. En match räknas till den dag den spelas (svensk tid).
- **Mående sparas en gång per dag** och används bara för att sänka volymen.
- **Övningsbanken ligger i koden**, som situationsbanken. Pass sparar övningens `slug`, som aldrig får ändras.
- **Tränaren ser antal pass per vecka och fokus**, och bara om spelaren valt att dela det.
