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
  /** Position the region (e.g. fixed above the tab bar). */
  className?: string;
};

/** A short confirmation on round glass that leaves after 3 seconds. Keep the region mounted. */
export function Toast({ message, icon = Check, duration = 3000, onDismiss, className }: ToastProps) {
  useEffect(() => {
    if (!message || !onDismiss) return;
    const timer = setTimeout(onDismiss, duration);
    return () => clearTimeout(timer);
  }, [message, duration, onDismiss]);

  return (
    <div role="status" className={cn("pointer-events-none flex justify-center px-4", className)}>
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
