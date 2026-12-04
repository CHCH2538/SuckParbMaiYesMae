"use client";

import { useLinkStatus } from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** How far the icon turns. Static class strings, so Tailwind sees every one. */
const TURNS = {
  /** A ChevronDown flips to point up: the Trip switcher is opening My Trips. */
  flip: "group-active:rotate-180 data-[pending]:rotate-180",
  /** Lucide's Settings gear has six teeth, so a 60° notch lands on the same outline. */
  notch: "group-active:rotate-60 data-[pending]:rotate-60",
} as const;

export type LinkTurn = keyof typeof TURNS;

export type LinkPendingTurnProps = {
  turn: LinkTurn;
  /** The icon, drawn on the server (`<Icon icon={ChevronDown} />`): a component can't cross into here. */
  children: ReactNode;
  className?: string;
};

/**
 * Wraps an icon inside a `<Link className="group">` so it turns while the link is pressed, and stays
 * turned while the next screen loads (`useLinkStatus`). A small client leaf, so the link around it stays
 * on the server. Rotation only, on the ease-out; under reduced motion it turns without the slide.
 */
export function LinkPendingTurn({ turn, children, className }: LinkPendingTurnProps) {
  const { pending } = useLinkStatus();
  return (
    <span
      aria-hidden="true"
      data-pending={pending ? "" : undefined}
      className={cn(
        "inline-grid shrink-0 place-items-center transition-transform duration-160 ease-[cubic-bezier(.23,1,.32,1)] motion-reduce:transition-none",
        TURNS[turn],
        className,
      )}
    >
      {children}
    </span>
  );
}
