import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { ChevronRight, Info, TriangleAlert, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Icon } from "./icon";

export type BannerProps = Omit<ComponentProps<"div">, "title"> & {
  /** alert: tomato (Shortfall, overdue, sign-in failed, form errors). info: sun (waiting for the Money holder). */
  variant?: "alert" | "info";
  title: ReactNode;
  body?: ReactNode;
  icon?: LucideIcon;
  /** `alert` interrupts the screen reader: use it for errors the person just caused. Defaults to `status`. */
  live?: "alert" | "status";
  /**
   * The whole Banner is one link, with a chevron at the end (a request waiting on another screen).
   * A link is not a live region, so `live` and the other div props are ignored; className still applies.
   */
  href?: string;
};

/** A full-width square block for something the whole screen depends on. One per screen, at the top. */
export function Banner({ variant = "alert", title, body, icon, live = "status", href, className, ...props }: BannerProps) {
  const boxClass = cn(
    "flex items-start gap-3 px-4 py-3.5",
    variant === "alert" ? "bg-tomato text-on-tomato" : "bg-sun text-on-sun",
    className,
  );
  const text = (
    <span className="min-w-0 flex-1">
      <span className={cn("block text-[15px] leading-[1.35] font-bold", href && "group-hover/banner:underline group-hover/banner:underline-offset-3")}>
        {title}
      </span>
      {body ? <span className="block text-[14px] leading-[1.45] font-medium">{body}</span> : null}
    </span>
  );
  const lead = <Icon icon={icon ?? (variant === "alert" ? TriangleAlert : Info)} className="mt-0.5" />;

  if (href) {
    return (
      <Link href={href} className={cn("group/banner min-h-11 text-inherit no-underline", boxClass)}>
        {lead}
        {text}
        <Icon icon={ChevronRight} className="mt-0.5 shrink-0 self-center" />
      </Link>
    );
  }
  return (
    <div role={live} className={boxClass} {...props}>
      {lead}
      {text}
    </div>
  );
}
