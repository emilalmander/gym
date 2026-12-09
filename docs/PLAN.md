# GAMEPLAN GYM – plan för etapp 1

Systerapp till GAMEPLAN. Samma stack (Next.js 16, Supabase, Tailwind 4), samma glastema och samma
integritetsprinciper, men i **rött och svart**.

## 1. MD-modellen – microdosing (`src/lib/md.ts`, ren funktion)

Styrke- och fysträningen fördelas på flera korta, täta pass mellan matcherna i stället för på få långa.
Korta pass kan ändå vara tunga. **MD+1, MD+2, MD-2 och MD-1 räknar gympass, inte kalenderdagar.**

| Etikett | Pass | Längd | Innehåll |
|---|---|---|---|
| MD | Matchdag | – | Inget gympass. Uppvärmningen räknas som träning (hopp/landning, aktivering, axel, fotled) |
| Vila | Dagen efter match | – | Återhämtning, rehab, massage, lugn cykel |
| Extra | Dagen efter match för den som spelat lite | 30–45 min | Extra tungt pass (individuellt, lagets cykel ändras inte) |
| MD+1 | Första passet efter vilodagen | 30–45 min | Tung helkroppsstyrka, låg–måttlig volym |
| MD+2 | Andra passet efter förra matchen | 20–25 min | Explosiva lyft, kompletterande styrka, skadeförebyggande, egna svagheter |
| MD+3 … | Pass däremellan | 15–20 min | Korta extrapass (skadeförebyggande, svagheter). Vid långt uppehåll varvas tungt och kraft |
| MD-2 | Näst sista passet före nästa match | ca 15 min | Laddade hopp, medicinboll, explosivt helkropp. Gärna i anslutning till sista taktiska planträningen |
| MD-1 | Sista passet före nästa match | ca 10 min | Priming: 2–3 övningar (speed clean, boxhopp, accelererade hopp), mycket låg volym |
| UTV | Ingen match i närheten | – | Utvecklingspass som varvar tung styrka och kraft |

Så räknas passen:

1. Matchdatumen bestämmer cykeln. Passen placeras relativt matcherna, inte på fasta veckodagar.
2. **Passdagar** är dagar med planträning eller eget gympass. Har spelaren inte lagt in någon träning mellan två
   matcher räknas alla dagar. Utan match och utan inlagd träning räknas mån, tis, tor och fre.
3. Bakifrån: sista passdagen före matchen är MD-1, den näst sista MD-2. Framifrån, efter vilodagen: MD+1 och MD+2.
4. **Få passdagar (tätt mellan matcherna): nästa match styr.** 1 pass = MD-1, 2 = MD-2 och MD-1,
   3 = MD+1, MD-2 och MD-1.
5. **Spelade lite:** spelaren markerar det på matchen. Dagen efter blir då ett extra tungt pass i stället för vila.
6. **Tuff planträning** samma dag som ett tungt pass: förslaget undviker tung underkropp.
7. **Testning, uppvärmning och supersets:** submaximala tester tips i tunga pass (syns i Utveckling),
   matchdagens uppvärmning är ett eget förslag, och press/drag i tunga pass görs som superset.

## 2. Passförslag (`src/lib/suggest.ts`, ren funktion)

In: passtyp, fokus (1 huvud + högst 3 kompletterande), vana, utrustning, position, flaggor, mående.
Ut: övningar med set, reps och ansträngning (RIR = reps kvar). Nybörjare får bara nivå 1-övningar,
kroppsvikt/lätt belastning och fler reps kvar. Måendet (sömn, ömhet, energi 1–5) kan sänka volymen.

## 3. Datamodell (Supabase, RLS på allt)

| Tabell | Innehåll |
|---|---|
| `profiles` | namn, födelseår (frivilligt), position, vana, utrustning, huvudfokus + kompletterande (högst 3), roll |
| `matches` | datum, motstånd, spelade lite (privat) |
| `field_sessions` | planträningar (datum, intensitet) och egna planerade gympass |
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
- **Passdagar = planträningar + egna gympass.** Utan inlagd träning räknas alla dagar mellan två matcher.
- **Pass utöver de fyra** (MD+3 …) blir korta extrapass. Vid minst 9 dagar mellan matcherna varvas tungt och kraft.
- **"Spelade lite"** sätts per match av spelaren själv och är privat.
- **Planträningens intensitet** anges av spelaren (lätt/normal/tuff). Bara "tuff" påverkar förslaget.
- **Matchtid** sparas inte, bara datum. En match räknas till den dag den spelas (svensk tid).
- **Mående sparas en gång per dag** och används bara för att sänka volymen.
- **Övningsbanken ligger i koden**, som situationsbanken. Pass sparar övningens `slug`, som aldrig får ändras.
- **Tränaren ser antal pass per vecka och fokus**, och bara om spelaren valt att dela det.
