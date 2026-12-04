import type { ComponentProps, ReactNode } from "react";
import { Info, TriangleAlert, type LucideIcon } from "lucide-react";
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
};

/** A full-width square block for something the whole screen depends on. One per screen, at the top. */
export function Banner({ variant = "alert", title, body, icon, live = "status", className, ...props }: BannerProps) {
  return (
    <div
      role={live}
      className={cn(
        "flex items-start gap-3 px-4 py-3.5",
        variant === "alert" ? "bg-tomato text-on-tomato" : "bg-sun text-on-sun",
        className,
      )}
      {...props}
    >
      <Icon icon={icon ?? (variant === "alert" ? TriangleAlert : Info)} className="mt-0.5" />
      <span>
        <span className="block text-[15px] leading-[1.35] font-bold">{title}</span>
        {body ? <span className="block text-[14px] leading-[1.45] font-medium">{body}</span> : null}
      </span>
    </div>
  );
}
