import Link from "next/link";
import type { ComponentProps } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Icon } from "./icon";

const base =
  "inline-grid size-11 shrink-0 cursor-pointer place-items-center rounded-full border-0 bg-transparent text-inherit no-underline hover:bg-[color-mix(in_srgb,currentColor_10%,transparent)] disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:bg-transparent aria-disabled:cursor-not-allowed aria-disabled:opacity-45 aria-disabled:hover:bg-transparent";

type Common = {
  icon: LucideIcon;
  /** The accessible name: what the button does ("ย้อนกลับ", "ปิด"). */
  label: string;
};

export type IconButtonProps =
  | (Common & { href: string } & Omit<ComponentProps<typeof Link>, "href" | "children">)
  | (Common & { href?: undefined } & Omit<ComponentProps<"button">, "children">);

/** A 44px round icon button. Always has an accessible name. */
export function IconButton(props: IconButtonProps) {
  if (props.href !== undefined) {
    const { icon, label, className, ...rest } = props;
    return (
      <Link aria-label={label} className={cn(base, className)} {...rest}>
        <Icon icon={icon} />
      </Link>
    );
  }
  const { icon, label, className, type = "button", ...rest } = props;
  return (
    <button type={type} aria-label={label} className={cn(base, className)} {...rest}>
      <Icon icon={icon} />
    </button>
  );
}
