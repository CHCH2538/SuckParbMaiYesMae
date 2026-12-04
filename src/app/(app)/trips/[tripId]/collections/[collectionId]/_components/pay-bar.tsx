import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * S08's one action for the viewer ("จ่าย ฿X", or "ดูสลิปที่ส่ง"), pinned to the bottom of the screen as
 * ui-v1 S08 draws it, so it is in view however many Members the list has (B-8). It stays above the
 * iPhone home indicator. S08 has no TabBar; a screen with one would sit this above the bar instead.
 * The page's own bottom padding goes: the bar is the last thing on the screen.
 */
export function PayBar({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "sticky bottom-0 z-10 -mx-4 mt-auto border-t border-line bg-surface px-4 pt-3 pb-[max(16px,env(safe-area-inset-bottom))]",
        className,
      )}
    >
      {children}
    </div>
  );
}
