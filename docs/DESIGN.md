# GAMEPLAN GYM – design

Samma byggstenar som GAMEPLAN (glas, knappar med djup, kort, Barlow Condensed för rubriker och
Inter för text), men rött och svart i stället för grönt.

## Grundidéer

- **Mobil först.** En kolumn, max 672 px bred även på dator. Toppbar med logga och profil,
  flytande bottenmeny med Idag, Kalender, en upphöjd röd **Hem**-knapp i mitten (samma som i
  GAMEPLAN), Utveckling och Övningar. På hemsidan öppnar mittknappen "Alla sidor". Tränaren har
  Mina lag, Övningar och Profil.
- **Hemsidan** visar dagens MD-pass med "Starta passet", veckan och nästa match. Pågår ett pass
  visas det i stället, med hur långt man kommit.
- **Man är aldrig fast i passet.** Pågår ett pass syns en liten rad ovanför menyn på alla sidor
  ("Pass pågår · Fortsätt"). Set som inte hunnit sparas skickas därifrån också.
- **Stora tryckytor.** Minst 44 px, i loggningen 56 px. Ett tryck per set.
- **Inga popup-fönster under passet.** Byt övning öppnas i raden, avbryt kräver ett andra tryck
  på en knapp som visas på plats. Bekräftelsedialog används bara för att radera konto, grupp och
  gamla pass.
- **Ett huvudfokus och högst tre kompletterande.** Planera, gör, reflektera kort.

## Lite text

- Rubrik utan ingress. Frågan står i fältet ("Hur mår du?", "Mot vilka?").
- "Frivilligt" som liten etikett, inte som en mening.
- Långa listor visar tre och "Visa fler" (`ShowMore`).
- Förslag är förslag: "Förslag, inte medicinska råd" står längst ner på Idag.
- Aldrig vikt, kroppsform, kalorier eller jämförelser med andra.

## Färger (`src/app/globals.css`)

| Token | Värde | Används till |
|---|---|---|
| `bg` | `#1a0c10` | Bakgrund (mörkt vinrött, inte svart) |
| `red` | `#ff3346` | Primärknappar, aktiv meny, match |
| `orange` | `#ff8a3d` | Kraftpass, superset |
| `sky` | `#5cc8ff` | Återhämtning, skadeförebyggande |
| `amber` | `#ffc247` | Anpassningar och tips, explosivt |
| `ok` | `#9ff0c4` | Sparat |

MD-färger (`src/components/md-badge.tsx`): match röd, tungt ljusröd, extra tungt rosa, kraft
orange, extrapass ljusgrå, explosivt gul, priming ljusgul, återhämtning blå, vila nästan
genomskinlig. Samma färg överallt: veckoremsan, kalendern, Idag och Utveckling.

## Komponenter

- `ui.tsx` – knappar, kort, fält, märken, sidrubrik med tillbaka-rad.
- `choice.tsx` – radio och kryss som stora knappar (fungerar utan JavaScript).
- `md-badge.tsx` – MD-etikett och "Frivilligt".
- `show-more.tsx` – tre och "Visa fler".
- `app-nav.tsx` – bottenmenyn.

## Checklista för en ny sida

1. Rubrik med `PageHeader`, ingen ingress.
2. Fungerar i 375 px bredd, inget hamnar under bottenmenyn (`pb-36` i skalet).
3. Allt som kan vara frivilligt är märkt så.
4. Inga personliga data i service workerns cache.
5. Ny tabell eller funktion: RLS, `revoke` för `anon`, test i `tests/rls`.
