"use client";

import type { ReactNode } from "react";
import { cx } from "./ui";

/** Stora tryckytor för radio- och kryssval. Fungerar utan JavaScript. */
export function Choice({
  type = "radio",
  name,
  value,
  checked,
  defaultChecked,
  onChange,
  disabled,
  children,
  sub,
  block = false,
}: {
  type?: "radio" | "checkbox";
  name: string;
  value: string;
  checked?: boolean;
  defaultChecked?: boolean;
  onChange?: (checked: boolean) => void;
  disabled?: boolean;
  children: ReactNode;
  sub?: ReactNode;
  block?: boolean;
}) {
  return (
    <label
      className={cx(
        "relative flex cursor-pointer select-none items-center gap-2 rounded-2xl border px-4 transition",
        "border-line-strong bg-surface-2/40 hover:border-line-strong has-[:checked]:border-red/60 has-[:checked]:bg-red-soft has-[:checked]:text-text",
        "has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-red/40 has-[:disabled]:opacity-40",
        block ? "min-h-14 py-3" : "min-h-11 py-2",
      )}
    >
      <input
        type={type}
        name={name}
        value={value}
        checked={checked}
        defaultChecked={defaultChecked}
        disabled={disabled}
        onChange={onChange ? (e) => onChange(e.target.checked) : undefined}
        className="sr-only"
      />
      <span className="min-w-0">
        <span className="block font-semibold">{children}</span>
        {sub && <span className="block text-sm text-muted">{sub}</span>}
      </span>
    </label>
  );
}
