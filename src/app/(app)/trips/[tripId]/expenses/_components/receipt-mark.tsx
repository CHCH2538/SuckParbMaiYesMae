// No "use client": rows and Expense detail are server components.
import type { ReactNode } from "react";
import { ReceiptText, ShieldCheck } from "lucide-react";
import { Icon, Pill } from "@/components/tp";
import { formatTime } from "@/domain/dates";
import { cn } from "@/lib/utils";
import { format } from "@/strings";
import { memberLabel } from "./expense-format";
import type { ExpenseMember } from "./types";
import { useLocale, useStrings } from "@/strings/use-strings";

/**
 * "ขาดใบเสร็จ": a Pool expense with neither a Receipt nor a waiver. The unpaid pill's dashed outline
 * (something still owed) with a receipt icon; the words carry it, never the colour or the dash alone.
 */
export function ReceiptMissingPill({ className }: { className?: string }) {
  return (
    <Pill variant="unpaid" icon={ReceiptText} className={className}>
      {useStrings().receipts.missing.pill}
    </Pill>
  );
}

/**
 * A row title with the "ขาดใบเสร็จ" pill after it, for the Pool log row and any expense list. The
 * pill wraps under a long title instead of squeezing the amount. Pass `missing` straight from the
 * data; when false this is just the title.
 */
export function ReceiptMarkedTitle({ children, missing }: { children: ReactNode; missing: boolean }) {
  if (!missing) return <>{children}</>;
  return (
    <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
      {/* ListRow's title breaks anywhere, which lets a flex item shrink to one letter ("tes / t" beside the
          pill, SUC-63). break-word keeps a word whole, so the pill wraps under instead; a long unbroken
          name still breaks at the row edge. */}
      <span data-receipt-title className="[overflow-wrap:break-word]">{children}</span>
      {/* A space so a screen reader says the title and the pill as two phrases; flex hides it. */}{" "}
      <ReceiptMissingPill />
    </span>
  );
}

export type ReceiptWaivedLineProps = {
  /** The Trip creator or Money holder who waived it, by their name now. */
  by: ExpenseMember;
  /** ISO timestamp of the waiver. */
  at: string;
  className?: string;
};

/**
 * The line every Member sees on a waived Pool expense: "ไม่มีใบเสร็จ · ต้น ยกเว้นให้", then when.
 * Solid ink rule on the left and a shield: settled, on purpose, by a named person.
 */
export function ReceiptWaivedLine({ by, at, className }: ReceiptWaivedLineProps) {
  const locale = useLocale();
  const t = useStrings().receipts.waived;
  return (
    <p className={cn("m-0 flex items-start gap-2.5 border-l-4 border-ink py-1 pl-3", className)}>
      <Icon icon={ShieldCheck} size={20} className="mt-0.5 shrink-0" />
      <span className="min-w-0">
        <span className="block text-[15px] leading-[1.4] font-semibold [overflow-wrap:anywhere]">
          {format(t.line, { name: memberLabel(by) })}
        </span>
        <span className="block text-small text-ink-muted">{format(t.when, { time: formatTime(at, "", locale) })}</span>
      </span>
    </p>
  );
}
