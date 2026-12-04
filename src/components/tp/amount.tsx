import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

const MINUS = "−"; // a true minus sign, never a hyphen

export type FormatBahtOptions = {
  /** Decimal places. 0 unless the amount comes from a Slip that has them. */
  decimals?: number;
  /** Show + on positive amounts (money in, being owed). */
  plus?: boolean;
};

function parts(value: number, { decimals = 0, plus = false }: FormatBahtOptions) {
  const sign = value < 0 ? MINUS : plus && value > 0 ? "+" : "";
  const digits = Math.abs(value).toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  return { sign, digits };
}

/** `฿10,000`, `−฿770`, `+฿1,200`: baht sign first, comma thousands. */
export function formatBaht(value: number, options: FormatBahtOptions = {}): string {
  const { sign, digits } = parts(value, options);
  return `${sign}฿${digits}`;
}

const sizes = {
  lg: "text-amount-lg",
  md: "text-amount-md",
  sm: "text-amount-sm",
} as const;

export type AmountProps = Omit<ComponentProps<"span">, "children"> &
  FormatBahtOptions & {
    value: number;
    /**
     * lg: the one big number on a screen. md: cards, sheets, chat cards. sm: the end of a list row.
     * inline: inside a pill, button or sentence, in the label font with the ฿ on the baseline.
     */
    size?: keyof typeof sizes | "inline";
  };

/** A money amount. Display sizes use Unbounded with a small raised ฿; inline sits in running text. */
export function Amount({ value, size = "md", decimals, plus, className, ...props }: AmountProps) {
  const { sign, digits } = parts(value, { decimals, plus });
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
