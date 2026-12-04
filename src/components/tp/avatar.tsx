"use client";

import type { CSSProperties, ComponentProps } from "react";
import { Blobatar } from "@blobatar/react";
import { happy } from "blobatar/expression";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { Icon } from "./icon";

/**
 * Head colours, painted in the Trip palette. Eyes take the head's contrast colour.
 * `ink` flips with the theme so a head never vanishes on the surface.
 */
const HEADS = {
  cobalt: { head: "var(--cobalt)", eye: "var(--cream)" },
  sun: { head: "var(--sun)", eye: "var(--navy)" },
  tomato: { head: "var(--tomato)", eye: "var(--navy)" },
  ink: { head: "var(--ink)", eye: "var(--surface)" },
} as const;

export type AvatarHead = keyof typeof HEADS;
const HEAD_ORDER: AvatarHead[] = ["cobalt", "sun", "tomato", "ink"];

/** A stable head colour for a name, cycling the primaries. Pass `head` to choose one (skip the screen's own colour). */
export function headFor(name: string): AvatarHead {
  let hash = 0;
  for (const char of name) hash = (hash * 31 + char.codePointAt(0)!) >>> 0;
  return HEAD_ORDER[hash % HEAD_ORDER.length] ?? "cobalt";
}

const sizes = { sm: "size-8", md: "size-11", lg: "size-[72px]" } as const;

export type AvatarProps = {
  /** The Member's name: the same name always draws the same blob. */
  name: string;
  /** paid: filled head, happy face, tick badge. unpaid: an ink outline with idle eyes. Leave out for neither. */
  status?: "paid" | "unpaid";
  head?: AvatarHead;
  size?: keyof typeof sizes;
  /**
   * Accessible name ("นุ่น ยังไม่จ่าย"). Without it the avatar is decorative, for when the name
   * and status are already written next to it.
   */
  label?: string;
  /** Hold still (blink, look and breathe stop). Motion also stops under reduced motion. */
  still?: boolean;
  className?: string;
  style?: CSSProperties;
};

/** A Member as a blobatar (blobatar.dev, MIT): a blob face generated from their name, never a photo. */
export function Avatar({ name, status, head, size = "md", label, still, className, style }: AvatarProps) {
  const colors = HEADS[head ?? headFor(name)];
  const paid = status === "paid";
  const a11y: ComponentProps<"span"> = label ? { role: "img", "aria-label": label } : { "aria-hidden": true };
  return (
    <span
      {...a11y}
      className={cn(
        "tp-av relative inline-grid shrink-0 place-items-center rounded-full bg-surface-raised",
        sizes[size],
        status === "unpaid" && "tp-av--unpaid",
        still && "tp-av--still",
        className,
      )}
      style={{ "--h": colors.head, "--e": status === "unpaid" ? "var(--ink)" : colors.eye, ...style } as CSSProperties}
    >
      <Blobatar
        name={name}
        animate="always"
        background={false}
        contrast={false}
        palette={{ head: "var(--h)", eye: "var(--e)" }}
        expression={paid ? happy : undefined}
      />
      {paid ? (
        <span
          aria-hidden="true"
          className={cn(
            "absolute -right-[3px] -bottom-[3px] grid place-items-center bg-ink text-surface shadow-[0_0_0_2px_var(--surface-raised)]",
            size === "sm" ? "size-3.5" : "size-[18px]",
          )}
        >
          <Icon icon={Check} size={size === "sm" ? 10 : 12} strokeWidth={3.5} />
        </span>
      ) : null}
    </span>
  );
}

/** Overlapping avatars (who is in a Trip). */
export function AvatarStack({ className, ...props }: ComponentProps<"span">) {
  return (
    <span
      className={cn("flex pl-2.5 [&>.tp-av]:-ml-2.5 [&>.tp-av]:shadow-[0_0_0_2px_var(--surface)]", className)}
      {...props}
    />
  );
}
