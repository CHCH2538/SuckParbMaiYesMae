import type { ComponentProps } from "react";
import { bahtParts, type FormatBahtOptions, type Satang } from "@/domain/money";
import { cn } from "@/lib/utils";

const sizes = {
  lg: "text-amount-lg",
  md: "text-amount-md",
  sm: "text-amount-sm",
} as const;

export type AmountProps = Omit<ComponentProps<"span">, "children"> &
  FormatBahtOptions & {
    /** The amount in integer satang (฿10,000 is 1000000). */
    satang: Satang;
    /**
     * lg: the one big number on a screen. md: cards, sheets, chat cards. sm: the end of a list row.
     * inline: inside a pill, button or sentence, in the label font with the ฿ on the baseline.
     */
    size?: keyof typeof sizes | "inline";
  };

/** A money amount. Display sizes use Unbounded with a small raised ฿; inline sits in running text. */
export function Amount({ satang, size = "md", plus, className, ...props }: AmountProps) {
  const { sign, digits } = bahtParts(satang, { plus });
  if (size === "inline") {
    return (
      <span className={cn("whitespace-nowrap tabular-nums", className)} {...props}>
        {sign}฿{digits}
      </span>
    );
  }
  return (
    <span className={cn("tp-amt", sizes[size], className)} {...props}>
      {sign}
      <span className="tp-cur">฿</span>
      {digits}
    </span>
  );
}
