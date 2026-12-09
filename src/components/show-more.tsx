"use client";

import { Children, useState, type ReactNode } from "react";

/** Långa listor: visar tre och "Visa fler". */
export function ShowMore({ children, first = 3, className }: { children: ReactNode; first?: number; className?: string }) {
  const [all, setAll] = useState(false);
  const items = Children.toArray(children);
  return (
    <>
      <div className={className}>{all ? items : items.slice(0, first)}</div>
      {items.length > first && (
        <button
          type="button"
          onClick={() => setAll(!all)}
          className="mt-2 h-11 w-full rounded-2xl text-sm font-semibold text-muted hover:text-text"
        >
          {all ? "Visa färre" : `Visa ${items.length - first} till`}
        </button>
      )}
    </>
  );
}
