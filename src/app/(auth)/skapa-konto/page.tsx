import type { Metadata } from "next";
import Link from "next/link";
import { SignUpForm } from "./sign-up-form";

export const metadata: Metadata = { title: "Skapa konto" };

export default function SignUpPage() {
  return (
    <>
      <h1 className="font-display text-4xl font-extrabold uppercase">Skapa konto</h1>
      <p className="mt-2 text-muted">Det tar en minut. Resten fyller du i i din egen takt.</p>
      <div className="mt-8">
        <SignUpForm />
      </div>
      <p className="mt-8 text-center text-sm text-muted">
        Har du redan ett konto?{" "}
        <Link href="/logga-in" className="font-semibold text-text underline underline-offset-4">
          Logga in
        </Link>
      </p>
    </>
  );
}
