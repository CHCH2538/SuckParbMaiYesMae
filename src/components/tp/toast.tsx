"use client";

import { useEffect, type ReactNode } from "react";
import { Check, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Glass } from "./glass";
import { Icon } from "./icon";

export type ToastProps = {
  /** The one line to show. Nothing renders while empty, but the live region stays ready to announce. */
  message?: ReactNode;
  icon?: LucideIcon;
  /** Milliseconds before onDismiss. 3 seconds by default. */
  duration?: number;
  onDismiss?: () => void;
  /**
   * Fixed to the bottom of the screen, clear of the Trip's TabBar and the safe area (Trip home).
   * Without it the region sits where it is placed: position it with className.
   */
  aboveTabBar?: boolean;
  /** Position the region (e.g. fixed at the bottom of a screen with no tab bar). */
  className?: string;
};

/** The TabBar's gap and height (globals.css), plus one more gap between the toast and the bar. */
const ABOVE_TAB_BAR =
  "fixed inset-x-0 z-50 bottom-[calc(var(--tab-bar-gap)*2+var(--tab-bar-height)+env(safe-area-inset-bottom))]";

/** A short confirmation on round glass that leaves after 3 seconds. Keep the region mounted. */
export function Toast({ message, icon = Check, duration = 3000, onDismiss, aboveTabBar, className }: ToastProps) {
  useEffect(() => {
    if (!message || !onDismiss) return;
    const timer = setTimeout(onDismiss, duration);
    return () => clearTimeout(timer);
  }, [message, duration, onDismiss]);

  return (
    <div role="status" className={cn("pointer-events-none flex justify-center px-4", aboveTabBar && ABOVE_TAB_BAR, className)}>
      {message ? (
        <Glass
          dense
          className="pointer-events-auto inline-flex max-w-full animate-in items-center gap-2 px-[18px] py-2.5 text-[14px] leading-[1.3] font-semibold fade-in-0 slide-in-from-bottom-2 duration-300"
        >
          <Icon icon={icon} />
          <span>{message}</span>
        </Glass>
      ) : null}
    </div>
  );
}
