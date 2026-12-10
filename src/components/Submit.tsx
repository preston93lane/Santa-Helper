"use client";

import { useFormStatus } from "react-dom";

/**
 * A form's submit button that reacts the moment it's tapped: it dims, shows a small
 * spinner and ignores extra taps until the server answers, so a slow network never
 * looks like a dead button (and can't double-save).
 */
export function Submit({ children, className = "", disabled, ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  const { pending } = useFormStatus();
  return (
    <button {...rest} type="submit" disabled={disabled || pending} aria-busy={pending || undefined} className={`${className} ${pending ? "is-pending" : ""}`}>
      {children}
    </button>
  );
}
