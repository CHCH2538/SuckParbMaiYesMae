import Image from "next/image";
import { stickerSrc, type StickerId } from "@/domain/stickers";
import { cn } from "@/lib/utils";

export type StickerProps = {
  /** A sticker id from src/domain/stickers.ts, e.g. "tokyo_tower". */
  id: StickerId;
  /** Rendered size in px. */
  size?: number;
  className?: string;
  /** Load early: the sticker on a hero or celebration above the fold. */
  priority?: boolean;
};

/**
 * A Trip's one sticker: a Fluent 3D emoji (Microsoft, MIT) with a white die-cut edge.
 * Always decorative (alt=""). Never in buttons or rows, never more than one per area.
 */
export function Sticker({ id, size = 46, className, priority }: StickerProps) {
  return (
    <Image
      src={stickerSrc(id)}
      alt=""
      width={size}
      height={size}
      unoptimized
      priority={priority}
      className={cn("tp-stk block", className)}
    />
  );
}
