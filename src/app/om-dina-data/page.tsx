import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/logo";
import { NEVER_SHARED } from "@/lib/lag";

export const metadata: Metadata = { title: "Om dina data" };

const SECTIONS: { title: string; items: string[] }[] = [
  {
    title: "Det här sparar vi",
    items: [
      "E-post och ett krypterat lösenord, så att du kan logga in.",
      "Namn eller smeknamn, födelseår (frivilligt), position, hur van du är och var du tränar. Det styr passförslagen.",
      "Dina matcher och träningar, dina gympass med set, vikter och reps, och en kort anteckning om du skriver en.",
      "Mående före passet (sömn, ömhet, energi, 1–5) om du fyller i det. Det är hälsodata: frivilligt och bara för dig.",
    ],
  },
  {
    title: "Det här sparar vi inte",
    items: ["Kroppsvikt, kroppsform, kalorier eller bilder.", "Topplistor. Ingen jämför dig med någon annan.", "Spårning, reklam eller analysverktyg."],
  },
  {
    title: "Vem kan se det?",
    items: [
      "Bara du. Det säkerställs av databasens behörighetsregler, inte bara genom att saker göms i appen.",
      "Går du med i ett lag väljer du själv om tränaren får se antal pass per vecka och ditt fokus. Du kan ändra valen eller lämna laget när som helst.",
      NEVER_SHARED,
    ],
  },
  {
    title: "Du bestämmer",
    items: ["Ladda ner all din data som en fil under Profil.", "Radera ditt konto under Profil. Då raderas allt direkt."],
  },
  {
    title: "Var finns datan?",
    items: ["I en databas hos Supabase i Stockholm. Appen körs hos Vercel i Stockholm."],
  },
  {
    title: "Förslag, inte råd",
    items: [
      "Passen är förslag utifrån din kalender och dina val. De är inte medicinska råd. Har du ont, prata med en fysioterapeut eller läkare.",
      "Är du under 16? Prata gärna med en vårdnadshavare innan du skapar ett konto.",
    ],
  },
];

export default function PrivacyPage() {
  return (
    <main className="mx-auto max-w-xl px-5 pb-16 pt-8">
      <Link href="/" aria-label="Till startsidan">
        <Logo />
      </Link>
      <h1 className="mt-10 font-display text-4xl font-extrabold uppercase">Om dina data</h1>
      <div className="mt-8 grid gap-7 text-[15px] leading-relaxed">
        {SECTIONS.map((s) => (
          <section key={s.title}>
            <h2 className="font-display text-xl font-bold uppercase">{s.title}</h2>
            <ul className="mt-2 list-disc space-y-1.5 pl-5 text-muted">
              {s.items.map((i) => (
                <li key={i}>{i}</li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </main>
  );
}
