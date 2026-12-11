# GAMEPLAN GYM – plan för etapp 1

Systerapp till GAMEPLAN. Samma stack (Next.js 16, Supabase, Tailwind 4), samma glastema och samma
integritetsprinciper, men i **rött och svart**.

## 1. MD-modellen – microdosing (`src/lib/md.ts`, ren funktion)

Styrke- och fysträningen fördelas på flera korta, täta pass mellan matcherna i stället för på få långa.
Korta pass kan ändå vara tunga. **MD+1, MD+2, MD-2 och MD-1 räknar gympass, inte kalenderdagar.**

**Viktig skillnad:** microdosing är den övergripande strategin. MD+1, MD+2, MD-2 och MD-1 är de fyra
huvudkategorierna i just den här tillämpningen. Det är inte ett fast veckoschema: systemet styrs av
matcherna, är flexibelt och anpassas till varje spelare. Det finns därför ingen veckomall i koden,
bara matcher, passdagar och spelarens egen belastning.

| Etikett | Pass | Längd | Innehåll |
|---|---|---|---|
| MD | Matchdag | – | Inget gympass. Uppvärmningen räknas som träning (hopp/landning, aktivering, axel, fotled) |
| Vila | Dagen efter match | – | Återhämtning, rehab, massage, lugn cykel |
| Extra | Dagen efter match för den som spelat lite | 30–45 min | Extra tungt pass (individuellt, lagets cykel ändras inte) |
| MD+1 | Första passet efter vilodagen | 30–45 min | Tung helkroppsstyrka, låg–måttlig volym |
| MD+2 | Andra passet efter förra matchen | 20–25 min | Explosiva lyft, kompletterande styrka, skadeförebyggande, egna svagheter |
| MD+3 … | Pass däremellan | 15–20 min | Korta extrapass (skadeförebyggande, svagheter). Vid långt uppehåll varvas tungt och kraft |
| MD-2 | Näst sista passet före nästa match | ca 15 min | Laddade hopp, medicinboll, explosivt helkropp. Gärna i anslutning till sista taktiska planträningen |
| MD-1 | Sista passet före nästa match | ca 10 min | Toppning: 2–3 övningar (speed clean, boxhopp, accelererade hopp), mycket låg volym |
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
7. **Alla fyra passtyper behöver inte finnas i varje cykel** (princip 9). Med få passdagar faller MD+1 och MD+2 bort först.
8. **Testning, uppvärmning och supersets:** submaximala tester tips i tunga pass (syns i Utveckling),
   matchdagens uppvärmning är ett eget förslag, och press/drag i tunga pass görs som superset.

## 2. Passförslag (`src/lib/suggest.ts`, ren funktion)

In: passtyp, fokus (1 huvud + högst 3 kompletterande), vana, utrustning, position, flaggor, mående,
dagens planträning, täta matcher och ansträngningen i senaste passet.
Ut: övningar med set, reps och ansträngning (RIR = reps kvar). Nybörjare får bara nivå 1-övningar,
kroppsvikt/lätt belastning och fler reps kvar.

**Individuell belastning (princip 6–10, `loadAdjustments`).** Volymen (antal set) i tunga pass,
extra tunga pass, kraftpass och extrapass sänks av:

| Belastning | Effekt |
|---|---|
| Mående: ett lågt svar / två eller fler | × 0,75 / × 0,5 och en rep mer kvar |
| 6. Speltid | Spelade lite: extra tungt pass dagen efter matchen i stället för vila |
| 6. Förra passet kändes 9–10 av 10 (senaste två dagarna) | × 0,85 |
| 7. Tuff handbollsträning samma dag | × 0,8 och ingen tung underkropp |
| 10. Täta matcher (färre än fyra passdagar mellan två matcher) | × 0,75, inget extra fokusövning och inga fokusblock – fart och kvalitet går före |

Faktorerna multipliceras men går aldrig under 0,5. Toppning (MD-1) och explosivt (MD-2) är redan korta
och behåller sin volym: inför match prioriteras de.

**8. Kvalitet före antal.** Loggningen visar "avsluta serien när farten eller tekniken sjunker". Antal set
och reps är mål, inte krav – det spelaren faktiskt gör är det som sparas.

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
- **"Spelade lite"** sätts per match av spelaren själv och är privat. Speltid i minuter sparas inte.
- **Belastningen** mäts med det som redan finns: planträningens intensitet, ansträngningen efter passet
  (1–10), mående och täta matcher. Inga nya frågor till spelaren.
- **Planträningens intensitet** anges av spelaren (lätt/normal/tuff). Bara "tuff" påverkar förslaget.
- **Matchtid** sparas inte, bara datum. En match räknas till den dag den spelas (svensk tid).
- **Mående sparas en gång per dag** och används bara för att sänka volymen.
- **Övningsbanken ligger i koden**, som situationsbanken. Pass sparar övningens `slug`, som aldrig får ändras.
- **Tränaren ser antal pass per vecka och fokus**, och bara om spelaren valt att dela det.
