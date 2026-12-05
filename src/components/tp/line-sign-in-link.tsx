"use client";

import { useEffect, useState, type MouseEvent } from "react";
import { cn } from "@/lib/utils";
import { buttonVariants } from "./button-variants";

export type LineSignInLinkProps = {
  /** The start route, built by dev (it sets the login cookie and redirects to LINE). */
  href: string;
  label: string;
  busyLabel: string;
  /** Id of a line that says what happens next (FreshSignIn's "you come back to this screen"). */
  describedBy?: string;
};

/**
 * The official "Log in with LINE" button (lineBrand, ADR 0004): a plain link to the start route,
 * which shows progress once pressed and ignores a second press. Works without JavaScript.
 * Used by Sign in (S01) and FreshSignIn (SUC-48).
 */
export function LineSignInLink({ href, label, busyLabel, describedBy }: LineSignInLinkProps) {
  const [busy, setBusy] = useState(false);

  // Back from LINE can restore this page from the back/forward cache, still busy: reset it.
  useEffect(() => {
    const reset = (event: PageTransitionEvent) => {
      if (event.persisted) setBusy(false);
    };
    window.addEventListener("pageshow", reset);
    return () => window.removeEventListener("pageshow", reset);
  }, []);

  const press = (event: MouseEvent<HTMLAnchorElement>) => {
    if (busy) {
      event.preventDefault();
      return;
    }
    setBusy(true);
  };

  return (
    <>
      <a
        href={href}
        onClick={press}
        aria-disabled={busy || undefined}
        aria-busy={busy || undefined}
        aria-describedby={describedBy}
        className={cn(buttonVariants({ variant: "lineBrand", block: true }), busy && "cursor-progress")}
      >
        {busy ? (
          <span
            aria-hidden="true"
            className="size-[18px] shrink-0 animate-spin rounded-full border-[2.5px] border-current border-r-transparent"
          />
        ) : null}
        <span>{busy ? busyLabel : label}</span>
      </a>
      <span role="status" className="sr-only">
        {busy ? busyLabel : ""}
      </span>
    </>
  );
}
