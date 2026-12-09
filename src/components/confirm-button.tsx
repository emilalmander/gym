"use client";

import type { ComponentProps } from "react";

/** Skicka-knapp som ber om bekräftelse innan något raderas. */
export function ConfirmButton({
  message,
  ...props
}: ComponentProps<"button"> & { message: string }) {
  return (
    <button
      type="submit"
      {...props}
      onClick={(e) => {
        if (!window.confirm(message)) e.preventDefault();
      }}
    />
  );
}
