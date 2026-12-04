import type { CSSProperties } from "react";
import type { StickerId } from "@/domain/stickers";
import { cn } from "@/lib/utils";
import { Sticker } from "./sticker";
import { tripStyle, type TripThemeProp } from "./trip-style";

export type CoverProps = {
  /** The Trip's stored colour key: "mint" or "mix-200-sod". */
  theme: TripThemeProp;
  /** The 3-letter place code, e.g. "HND". */
  code: string;
  sticker: StickerId;
  /** Cover height in px. */
  height?: number;
  /** Code size in px. */
  codeSize?: number;
  /** Bleed to the screen edges (no side borders). */
  bleed?: boolean;
  className?: string;
};

/**
 * A Trip's poster outside a tile (Invite, Join): the code bleeding off the bottom, an accent disc cut
 * by the corner, an outlined square and the sticker. Decorative: the Trip's name is said in text nearby.
 */
export function Cover({ theme, code, sticker, height = 140, codeSize = 88, bleed, className }: CoverProps) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "relative overflow-hidden border-2 border-ink bg-trip text-on-trip",
        bleed && "border-x-0 border-t-0",
        className,
      )}
      style={{ ...tripStyle(theme), height } as CSSProperties}
    >
      <span className="absolute -top-10 -right-[34px] size-[150px] rounded-full bg-trip-accent" />
      <span className="absolute top-4 left-[58%] size-7 border-2 border-current opacity-60" />
      <span
        className="absolute bottom-[-0.15em] left-2.5 font-display leading-[0.86] font-extrabold tracking-[-0.05em] text-trip-code"
        style={{ fontSize: codeSize }}
      >
        {code}
      </span>
      <Sticker id={sticker} size={72} className="absolute top-3.5 right-4 rotate-8" />
    </div>
  );
}
