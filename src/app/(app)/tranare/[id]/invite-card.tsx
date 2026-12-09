"use client";

import { useState } from "react";
import { buttonClass } from "@/components/ui";
import { formatInviteCode } from "@/lib/lag";

/** Visar inbjudningskoden stort, med knappar för att kopiera eller dela en länk. */
export function InviteCode({ code, groupName }: { code: string; groupName: string }) {
  const [copied, setCopied] = useState<"" | "kod" | "länk">("");
  const pretty = formatInviteCode(code);

  async function copy(text: string, what: "kod" | "länk") {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(what);
      setTimeout(() => setCopied(""), 2200);
    } catch {
      window.prompt("Kopiera:", text);
    }
  }

  async function share() {
    const url = `${window.location.origin}/profil/lag?kod=${code}`;
    const text = `Gå med i ${groupName} i GAMEPLAN. Koden är ${pretty}.`;
    if (navigator.share) {
      try {
        await navigator.share({ title: groupName, text, url });
        return;
      } catch {
        /* avbrutet – kopiera i stället */
      }
    }
    await copy(`${text} ${url}`, "länk");
  }

  return (
    <div className="grid gap-4">
      <p
        aria-label={`Kod: ${pretty.split("").join(" ")}`}
        className="font-display text-[40px] font-extrabold leading-none tracking-[0.08em] text-red sm:text-[46px]"
      >
        {pretty}
      </p>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={share} className={buttonClass("primary", "md")}>
          {copied === "länk" ? "Länken är kopierad" : "Dela länk"}
        </button>
        <button type="button" onClick={() => copy(pretty, "kod")} className={buttonClass("secondary", "md")}>
          {copied === "kod" ? "Kopierad" : "Kopiera kod"}
        </button>
      </div>
    </div>
  );
}
