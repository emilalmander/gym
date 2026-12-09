"use client";

import { useEffect } from "react";

/** Får ett fält (eller dess synliga ruta, närmaste [data-nudge]) att skaka till och blinka rött. */
export function nudgeField(el: HTMLElement | null) {
  if (!el) return;
  const box = (el.closest("[data-nudge]") as HTMLElement | null) ?? el;
  box.classList.remove("nudge");
  void box.offsetWidth; // starta om animationen
  box.classList.add("nudge");
  window.setTimeout(() => box.classList.remove("nudge"), 950);
  el.focus();
}

/**
 * Trycker man "Lägg till" eller "Spara" med ett tomt fält som måste fyllas i
 * händer annars ingenting synligt. Den här lyssnaren stoppar sådana formulär
 * och visar i stället vilket fält som är tomt. Fält markeras med `data-required`.
 */
export function EmptyFieldNudge() {
  useEffect(() => {
    function onSubmit(e: Event) {
      const form = e.target;
      if (!(form instanceof HTMLFormElement)) return;
      const empty = Array.from(
        form.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("input[data-required], textarea[data-required]"),
      ).filter((el) => !el.disabled && el.value.trim() === "");
      if (empty.length === 0) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      empty.forEach((el, i) => {
        nudgeField(el);
        if (i === 0) el.focus();
      });
      empty[0].focus();
    }
    window.addEventListener("submit", onSubmit, true);
    return () => window.removeEventListener("submit", onSubmit, true);
  }, []);
  return null;
}
