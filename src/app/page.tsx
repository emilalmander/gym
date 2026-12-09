import Link from "next/link";
import { Suspense } from "react";
import { DeletedNotice } from "@/components/deleted-notice";
import { Logo } from "@/components/logo";
import { ButtonLink } from "@/components/ui";

const POINTS = [
  ["Planerat efter matcherna", "Korta, täta pass. Tungt direkt efter matchen, snabbt och explosivt inför nästa."],
  ["Logga på sekunder", "Ett tryck per set. Allt sparas direkt, även utan nät."],
  ["Skadeförebyggande", "Axlar, knän, baksida, ljumskar och fotleder, med källor."],
  ["Privat", "Du väljer vad en tränare får se. Mående och anteckningar delas aldrig."],
];

export default function Landing() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col px-5 pb-10 pt-8">
      <Logo />
      <Suspense>
        <DeletedNotice />
      </Suspense>
      <h1 className="mt-14 font-display text-[52px] font-extrabold uppercase leading-[0.92] tracking-tight">
        Bli starkare <span className="text-red">mellan</span> matcherna
      </h1>
      <ul className="mt-8 grid gap-3">
        {POINTS.map(([title, text]) => (
          <li key={title} className="glass rounded-[20px] border p-4">
            <p className="font-semibold">{title}</p>
            <p className="mt-0.5 text-sm text-muted">{text}</p>
          </li>
        ))}
      </ul>
      <div className="mt-8 grid gap-3">
        <ButtonLink href="/skapa-konto" size="lg">
          Skapa konto
        </ButtonLink>
        <ButtonLink href="/logga-in" size="lg" variant="secondary">
          Logga in
        </ButtonLink>
      </div>
      <p className="mt-8 text-center text-sm text-faint">
        Gratis. Förslag, inte medicinska råd.{" "}
        <Link href="/om-dina-data" className="underline underline-offset-4">
          Om dina data
        </Link>
      </p>
    </main>
  );
}
