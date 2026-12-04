import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

/**
 * The primary's shape and press: square, with a flat offset block (`--ac`, else sun) that it slides
 * into when pressed. Shared by `primary` and `danger`.
 */
const block = [
  "rounded-0 shadow-offset",
  // The ring clears the offset block (6px) instead of merging into it on two sides (C-21, A-38).
  "focus-visible:outline-offset-[9px]",
  "not-aria-disabled:hover:-translate-x-px not-aria-disabled:hover:-translate-y-px not-aria-disabled:hover:shadow-offset-hover",
  "not-aria-disabled:active:translate-x-[3px] not-aria-disabled:active:translate-y-[3px] not-aria-disabled:active:shadow-offset-pressed",
];

/**
 * Button styles. One primary per screen: square, ink, with a flat offset block in the Trip's accent
 * (else sun) that it slides into when pressed. Secondary actions are round.
 * Use buttonVariants() on a <Link> for buttons that navigate.
 */
const variants = cva(
  [
    "relative inline-flex min-h-[52px] items-center justify-center gap-2 border-2 border-transparent px-[22px]",
    "font-sans text-[16px] leading-[1.2] font-bold no-underline select-none",
    "cursor-pointer transition-[transform,box-shadow,background-color] duration-160 ease-out",
    "aria-disabled:cursor-not-allowed",
  ],
  {
    variants: {
      variant: {
        primary: [...block, "bg-ink text-surface"],
        /**
         * The confirm in a step that can't be taken back (remove a Member, delete a Collection, turn a
         * link off): the primary's shape in tomato with navy text (6.1:1), on an ink block, so it never
         * looks like the safe action and keeps its block on a Trip whose accent is tomato (A-36, B-23).
         * The words and the icon still say what it does.
         */
        danger: [...block, "bg-tomato text-on-tomato [--ac:var(--ink)]"],
        secondary:
          "rounded-full border-current not-aria-disabled:hover:bg-[color-mix(in_srgb,currentColor_8%,transparent)] not-aria-disabled:active:scale-97",
        accent: "rounded-full bg-sun text-on-sun not-aria-disabled:active:scale-97",
        /** LINE green with navy text (8.33:1): share to the group, and every other LINE-green button. */
        line: "rounded-full bg-line-green text-on-line-green not-aria-disabled:active:scale-97",
        /**
         * Brand exception: white on LINE green (2.26:1, below AA) because LINE's brand rules ask for it on
         * the official Log in with LINE button. Use it there only. See docs/adr/0004-line-sign-in-brand-exception.md.
         */
        lineBrand: "rounded-full bg-line-green text-on-line-green-brand not-aria-disabled:active:scale-97",
        ghost:
          "min-h-11 px-1 underline decoration-2 underline-offset-5 not-aria-disabled:active:scale-97",
      },
      size: {
        md: "",
        sm: "min-h-11 px-4 text-[14px]",
      },
      block: {
        true: "flex w-full",
        false: "",
      },
    },
    compoundVariants: [
      {
        variant: ["primary", "danger"],
        size: "sm",
        className:
          "shadow-offset-sm not-aria-disabled:hover:shadow-offset-sm not-aria-disabled:active:translate-x-0.5 not-aria-disabled:active:translate-y-0.5 not-aria-disabled:active:shadow-[2px_2px_0_var(--ac,var(--sun))]",
      },
      { variant: "ghost", size: "sm", className: "px-1" },
    ],
    defaultVariants: { variant: "primary", size: "md", block: false },
  },
);

export type ButtonVariants = VariantProps<typeof variants>;

/**
 * The class list, merged: the base border-transparent must give way to a variant's border colour
 * (secondary's border-current), or a secondary <Link> renders with no outline.
 */
export function buttonVariants(props?: Parameters<typeof variants>[0]): string {
  return cn(variants(props));
}
