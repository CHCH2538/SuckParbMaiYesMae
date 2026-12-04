import type { ComponentProps } from "react";
import { cva } from "class-variance-authority";
import { Check, CircleDashed, Clock, TriangleAlert, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Icon } from "./icon";

const pillVariants = cva(
  "inline-flex h-7 items-center gap-[5px] rounded-full border-[1.5px] border-current px-[11px] text-[13px] leading-none font-semibold whitespace-nowrap",
  {
    variants: {
      variant: {
        /** Outline. With the clock: waiting for the Money holder. */
        line: "",
        /** Solid ink with a tick: paid, confirmed, approved. */
        paid: "border-ink bg-ink text-surface",
        /** Dashed outline: owes money. Say the amount. */
        unpaid: "border-dashed",
        /** The current phase. */
        sun: "border-sun bg-sun text-on-sun",
        /** Tomato fill: overdue, rejected, Shortfall. */
        alert: "border-tomato bg-tomato text-on-tomato",
      },
    },
    defaultVariants: { variant: "line" },
  },
);

export type PillVariant = "line" | "paid" | "unpaid" | "sun" | "alert" | "wait";

// Status is a word plus an icon, never colour alone: each status variant brings its own icon.
const defaultIcons: Partial<Record<PillVariant, LucideIcon>> = {
  paid: Check,
  unpaid: CircleDashed,
  wait: Clock,
  alert: TriangleAlert,
};

export type PillProps = ComponentProps<"span"> & {
  variant?: PillVariant;
  /** Overrides the variant's icon; pass `null` for none. */
  icon?: LucideIcon | null;
};

/** A short status label: up to four words, with an icon. */
export function Pill({ variant = "line", icon, className, children, ...props }: PillProps) {
  const glyph = icon === null ? null : (icon ?? defaultIcons[variant]);
  return (
    <span className={cn(pillVariants({ variant: variant === "wait" ? "line" : variant }), className)} {...props}>
      {glyph ? <Icon icon={glyph} size={14} strokeWidth={2.5} /> : null}
      {children}
    </span>
  );
}
