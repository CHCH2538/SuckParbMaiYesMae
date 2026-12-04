"use client";

import { WifiOff } from "lucide-react";
import { getStrings } from "@/strings";
import { cn } from "@/lib/utils";
import { Button } from "./button";
import { Icon } from "./icon";

export type OfflineStateProps = {
  onRetry: () => void;
  /** True while the retry is running. */
  retrying?: boolean;
  /** Heading level for the title. */
  as?: "h1" | "h2";
  className?: string;
};

/**
 * S20: any screen that fails to load. One action: retry. Nothing typed is thrown away by showing it.
 * The glyph mixes shapes: a tomato disc behind a square with the icon.
 */
export function OfflineState({ onRetry, retrying = false, as: Heading = "h2", className }: OfflineStateProps) {
  const t = getStrings().tp.offline;
  return (
    <div className={cn("flex flex-col items-center gap-1.5 px-2 pt-9 pb-2 text-center", className)}>
      <span aria-hidden="true" className="relative block h-[100px] w-28">
        <i className="absolute top-0 right-1 size-[60px] rounded-full bg-tomato" />
        <b className="absolute bottom-0 left-2.5 grid size-[76px] place-items-center border-2 border-ink bg-surface">
          <Icon icon={WifiOff} size={36} strokeWidth={2.5} />
        </b>
      </span>
      <Heading className="m-0 mt-2.5 text-[22px] leading-[1.3] font-bold">{t.title}</Heading>
      <p className="m-0 max-w-[30ch] text-body text-ink-muted">{t.body}</p>
      <Button block busy={retrying} busyLabel={t.retrying} onClick={onRetry} className="mt-space-6">
        {t.retry}
      </Button>
    </div>
  );
}
