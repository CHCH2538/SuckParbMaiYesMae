import type { ComponentProps } from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { Icon } from "./icon";

export type QuickPickProps = Omit<ComponentProps<"button">, "type"> & {
  pressed?: boolean;
};

/**
 * A round 44px chip that toggles (aria-pressed). Quick picks put a full, editable sentence in a
 * field; filter chips narrow a list. A tick joins the fill when pressed, so it is never colour alone.
 */
export function QuickPick({ pressed = false, className, children, ...props }: QuickPickProps) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      className={cn(
        "inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full border-2 border-ink bg-transparent px-4 text-[14px] leading-[1.2] font-semibold text-inherit",
        "aria-pressed:bg-ink aria-pressed:text-surface",
        className,
      )}
      {...props}
    >
      {pressed ? <Icon icon={Check} size={16} strokeWidth={3} /> : null}
      {children}
    </button>
  );
}

export type QuickPicksProps = ComponentProps<"div"> & {
  /** Id of the visible label ("เหตุผลที่ใช้บ่อย"). */
  labelledBy: string;
};

/** A wrapping row of QuickPick chips, grouped under a visible label. */
export function QuickPicks({ labelledBy, className, ...props }: QuickPicksProps) {
  return <div role="group" aria-labelledby={labelledBy} className={cn("flex flex-wrap gap-2", className)} {...props} />;
}
