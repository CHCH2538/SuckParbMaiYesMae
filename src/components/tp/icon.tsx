import type { LucideIcon, LucideProps } from "lucide-react";
import { cn } from "@/lib/utils";

export type IconProps = Omit<LucideProps, "ref"> & {
  /** A lucide-react icon, e.g. `Check`. */
  icon: LucideIcon;
};

/**
 * A Lucide icon drawn the Trip Puan way: stroke 2.25, square caps, mitre joins, 20px by default.
 * Decorative: the text next to it carries the meaning.
 */
export function Icon({ icon: Glyph, size = 20, className, ...props }: IconProps) {
  return (
    <Glyph
      aria-hidden="true"
      focusable="false"
      size={size}
      strokeWidth={2.25}
      strokeLinecap="square"
      strokeLinejoin="miter"
      className={cn("shrink-0", className)}
      {...props}
    />
  );
}
