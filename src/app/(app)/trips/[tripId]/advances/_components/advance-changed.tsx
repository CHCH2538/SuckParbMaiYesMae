"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { RotateCw } from "lucide-react";
import { Banner, Button } from "@/components/tp";
import { cn } from "@/lib/utils";
import { getStrings } from "@/strings/thai";

export type AdvanceChangedProps = {
  /** In a sheet: close it onto this page, which loads the latest. Leave out to reload where it is. */
  closeHref?: string;
  /** Before reloading: an inline control clears its answer, so the fresh Advance shows without it. */
  onReload?: () => void;
  /** False where the sheet's footer already carries the way out. */
  withAction?: boolean;
  /** The control the person pressed went away: put focus on the way on. */
  focusAction?: boolean;
  className?: string;
};

/**
 * The Advance changed after this screen was opened: nothing was saved. The one way on is to see the
 * latest first, so nobody approves, rejects, edits or pays back something they haven't seen.
 */
export function AdvanceChanged({ closeHref, onReload, withAction = true, focusAction = false, className }: AdvanceChangedProps) {
  const t = getStrings().advances.changed;
  const router = useRouter();
  const actionRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (focusAction) actionRef.current?.focus();
  }, [focusAction]);
  return (
    <div className={cn("mt-2", className)}>
      <Banner live="alert" title={t.title} body={t.body} />
      {withAction ? (
        <Button
          ref={actionRef}
          variant="secondary"
          size="sm"
          icon={RotateCw}
          className="mt-2"
          onClick={() => {
            onReload?.();
            // Closing onto the page loads the latest (a dynamic page is fetched again on navigation).
            // A refresh() right after would cancel that navigation, so it is only for reloading in place.
            if (closeHref) router.replace(closeHref, { scroll: false });
            else router.refresh();
          }}
        >
          {t.action}
        </Button>
      ) : null}
    </div>
  );
}
