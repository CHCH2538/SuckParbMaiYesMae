"use client";

import { useEffect, useState, type MouseEvent } from "react";
import { buttonVariants } from "@/components/tp";
import { cn } from "@/lib/utils";

type Props = { href: string; label: string; busyLabel: string };

/**
 * S01 "signing": a plain link to the start route (it sets the login cookie and redirects to LINE),
 * which shows progress once pressed and ignores a second press. Works without JavaScript.
 */
export function LineSignInLink({ href, label, busyLabel }: Props) {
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
        // TODO(A-1): switch to the `lineBrand` variant once it lands on main.
        className={cn(buttonVariants({ variant: "line", block: true }), busy && "cursor-progress")}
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
