"use client";

import { useSearchParams } from "next/navigation";

export function DeletedNotice() {
  const params = useSearchParams();
  if (params.get("raderad") !== "1") return null;
  return (
    <p role="status" className="mt-6 rounded-2xl border border-ok/40 bg-ok-soft px-4 py-3 text-sm text-ok">
      Ditt konto och all din data är raderad.
    </p>
  );
}
