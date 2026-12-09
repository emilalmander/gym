import type { Metadata } from "next";
import Link from "next/link";
import { SignInForm } from "./sign-in-form";

export const metadata: Metadata = { title: "Logga in" };

export default async function SignInPage({ searchParams }: PageProps<"/logga-in">) {
  const { next } = await searchParams;
  return (
    <>
      <h1 className="font-display text-4xl font-extrabold uppercase">Logga in</h1>
      <p className="mt-2 text-muted">Välkommen tillbaka.</p>
      <div className="mt-8">
        <SignInForm next={typeof next === "string" ? next : undefined} />
      </div>
      <p className="mt-8 text-center text-sm text-muted">
        Inget konto än?{" "}
        <Link href="/skapa-konto" className="font-semibold text-text underline underline-offset-4">
          Skapa konto
        </Link>
      </p>
    </>
  );
}
