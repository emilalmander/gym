"use client";

import { Button } from "@/components/ui";

export default function AppError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="py-16 text-center">
      <h1 className="font-display text-3xl font-bold uppercase">Något gick fel</h1>
      <p className="mt-2 text-muted">Det du redan har sparat finns kvar. Försök igen om en stund.</p>
      <Button className="mt-6" onClick={reset}>
        Försök igen
      </Button>
    </div>
  );
}
