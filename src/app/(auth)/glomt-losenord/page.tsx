import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Glömt lösenordet" };

/** Appen skickar inga e-postmeddelanden (gratis drift). Lösenord återställs av den som driver appen. */
export default function ForgotPasswordPage() {
  return (
    <>
      <h1 className="font-display text-4xl font-extrabold uppercase">Glömt lösenordet</h1>
      <p className="mt-4 text-muted">
        Appen skickar inga mejl. Be din tränare eller den som driver appen att sätta ett tillfälligt lösenord åt dig. Byt
        sedan till ett eget under Profil.
      </p>
      <p className="mt-8 text-center text-sm text-muted">
        <Link href="/logga-in" className="underline underline-offset-4">
          Tillbaka till inloggningen
        </Link>
      </p>
    </>
  );
}
