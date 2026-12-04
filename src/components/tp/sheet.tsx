"use client";

import type { ReactNode } from "react";
import { X } from "lucide-react";
import { getStrings } from "@/strings";
import { cn } from "@/lib/utils";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";
import { IconButton } from "./icon-button";

export type SheetProps = {
  /** Controlled open state. Leave out (with `trigger`) to let the sheet manage itself. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  defaultOpen?: boolean;
  /** The element that opens the sheet (a Button). */
  trigger?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  /** The sheet's action, usually one full-width primary Button. Stays visible while the body scrolls. */
  footer?: ReactNode;
  className?: string;
};

/**
 * A bottom sheet over the screen it came from (New Collection, Pay, Add expense, Reject).
 * Focus moves in and is trapped; Escape, the close button, the scrim or a drag down closes it.
 */
export function Sheet({
  open,
  onOpenChange,
  defaultOpen,
  trigger,
  title,
  description,
  children,
  footer,
  className,
}: SheetProps) {
  const t = getStrings().tp;
  return (
    <Drawer open={open} onOpenChange={onOpenChange} defaultOpen={defaultOpen}>
      {trigger ? <DrawerTrigger asChild>{trigger}</DrawerTrigger> : null}
      <DrawerContent
        className={cn("rounded-t-lg bg-surface-raised text-ink shadow-sheet", className)}
        // Radix links the description itself; without one, opt out explicitly.
        {...(description ? {} : { "aria-describedby": undefined })}
      >
        <div aria-hidden="true" className="mx-auto mt-2.5 mb-1 h-[5px] w-11 shrink-0 rounded-full bg-line" />
        <div className="flex shrink-0 items-center gap-2 pr-2 pl-5">
          <DrawerTitle className="m-0 flex-1 text-[20px] leading-[1.3] font-bold">{title}</DrawerTitle>
          <DrawerClose asChild>
            <IconButton icon={X} label={t.close} />
          </DrawerClose>
        </div>
        {description ? (
          <DrawerDescription className="m-0 px-5 text-small">{description}</DrawerDescription>
        ) : null}
        <div className="min-h-0 flex-1 overflow-auto px-5 pt-1 pb-5">{children}</div>
        {footer ? (
          <div className="grid shrink-0 gap-2.5 border-t border-line px-5 pt-3 pb-[max(18px,env(safe-area-inset-bottom))]">
            {footer}
          </div>
        ) : null}
      </DrawerContent>
    </Drawer>
  );
}
