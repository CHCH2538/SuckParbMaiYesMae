import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

const MINUS = "−"; // a true minus sign, never a hyphen

export type FormatBahtOptions = {
  /** Show + on positive amounts (money in, being owed). */
  plus?: boolean;
};

/**
 * Money is an integer number of satang everywhere (1 baht = 100 satang); only display divides by 100.
 * Whole baht show no decimals (฿10,000); an amount with satang shows two (฿10,000.50, as on a Slip).
 */
function parts(satang: number, { plus = false }: FormatBahtOptions) {
  if (!Number.isSafeInteger(satang)) {
    throw new TypeError(`Amounts are whole satang; got ${satang}`);
  }
  const sign = satang < 0 ? MINUS : plus && satang > 0 ? "+" : "";
  const abs = Math.abs(satang);
  const baht = Math.trunc(abs / 100);
  const rest = abs % 100;
  const digits = baht.toLocaleString("en-US") + (rest ? `.${String(rest).padStart(2, "0")}` : "");
  return { sign, digits };
}

/** `฿10,000`, `−฿770`, `+฿1,200`, `฿10,000.50`, from integer satang: baht sign first, comma thousands. */
export function formatBaht(satang: number, options: FormatBahtOptions = {}): string {
  const { sign, digits } = parts(satang, options);
  return `${sign}฿${digits}`;
}

const sizes = {
  lg: "text-amount-lg",
  md: "text-amount-md",
  sm: "text-amount-sm",
} as const;

export type AmountProps = Omit<ComponentProps<"span">, "children"> &
  FormatBahtOptions & {
    /** The amount in integer satang (฿10,000 is 1000000). */
    satang: number;
    /**
     * lg: the one big number on a screen. md: cards, sheets, chat cards. sm: the end of a list row.
     * inline: inside a pill, button or sentence, in the label font with the ฿ on the baseline.
     */
    size?: keyof typeof sizes | "inline";
  };

/** A money amount. Display sizes use Unbounded with a small raised ฿; inline sits in running text. */
export function Amount({ satang, size = "md", plus, className, ...props }: AmountProps) {
  const { sign, digits } = parts(satang, { plus });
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
