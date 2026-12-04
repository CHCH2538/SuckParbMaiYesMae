"use client";

import { useEffect } from "react";

/**
 * A sheet opened from the URL (`?member=`, `?edit=1`, `?confirm=`) closes by replacing the URL, and
 * the page renders again without it. Radix hands focus back when the sheet unmounts, in a timer of
 * its own, but only to what had focus when the sheet opened: nothing useful after a link from LINE,
 * and a node that may be gone after the render. If focus has dropped to the page body by then, this
 * moves it to the element that opens the sheet, found by ID (WCAG 2.4.3). It does nothing when the
 * close went to another screen (the opener is not there) or focus already landed somewhere.
 */
export function useReturnFocus(openerId: string | undefined) {
  useEffect(() => {
    if (!openerId) return;
    return () => {
      // Two timers: the first one runs before Radix's, the second after it.
      setTimeout(() =>
        setTimeout(() => {
          const active = document.activeElement;
          if (active && active !== document.body) return;
          document.getElementById(openerId)?.focus();
        }),
      );
    };
  }, [openerId]);
}
