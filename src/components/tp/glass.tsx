import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export type GlassProps = HTMLAttributes<HTMLElement> & {
  as?: "div" | "nav" | "span" | "section";
  /** A denser lens for text that must stay readable (toast). */
  dense?: boolean;
};

/**
 * Liquid glass: a clear, round lens, only over bold colour or type (trip switcher, tab bar, toast, pay dock).
 * Always round. There is deliberately no radius prop.
 */
export function Glass({ as: Tag = "div", dense, className, ...props }: GlassProps) {
  return <Tag className={cn("tp-glass", dense && "tp-glass--dense", className, "rounded-full")} {...props} />;
}
