import { ButtonLink } from "@/components/ui";

export default function NotFound() {
  return (
    <main className="mx-auto grid min-h-[70dvh] max-w-md place-items-center px-5 text-center">
      <div>
        <p className="font-display text-7xl font-extrabold text-red">404</p>
        <h1 className="mt-2 font-display text-3xl font-bold uppercase">Sidan finns inte</h1>
        <p className="mt-2 text-muted">Den kan ha tagits bort, eller så har länken blivit fel.</p>
        <ButtonLink href="/idag" className="mt-6">
          Till startsidan
        </ButtonLink>
      </div>
    </main>
  );
}
