import type { ComponentProps } from "react";
import { format, getStrings } from "@/strings";
import { cn } from "@/lib/utils";

export type ProgressBarProps = Omit<ComponentProps<"div">, "children"> & {
  /** 0–100. */
  value: number;
  /** Accessible name. Defaults to "<value>%". Always pair the bar with the count in words nearby. */
  label?: string;
};

/** How much of a Collection or Settlement is done. The fill is currentColor; the track is `line` or --track. */
export function ProgressBar({ value, label, className, style, ...props }: ProgressBarProps) {
  const pct = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={pct}
      aria-label={label ?? format(getStrings().tp.progress, { value: pct })}
      className={cn("h-3 overflow-hidden rounded-full bg-[var(--track,var(--line))]", className)}
      style={style}
      {...props}
    >
      <i
        className="block h-full rounded-[inherit] bg-current transition-[width] duration-800 ease-out"
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}
