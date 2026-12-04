import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Amount } from "./amount";

export type DueBlockProps = Omit<ComponentProps<"div">, "children"> & {
  /** Round and due date: "เก็บเงินรอบที่ 1 · ภายใน 15 ม.ค." */
  label: ReactNode;
  /** My amount for this round, in integer satang. */
  satang: number;
  /** A status pill: what the viewer must do. */
  status: ReactNode;
  /** An extra line under the amount ("จ่ายไปแล้ว ฿5,000"). */
  note?: ReactNode;
};

/** One Collection from the viewer's side: round, due date, my amount, my status. */
export function DueBlock({ label, satang, status, note, className, ...props }: DueBlockProps) {
  return (
    <div
      className={cn(
        "relative mt-3 flex items-center justify-between gap-3 border-2 border-ink bg-surface-raised px-4 py-3.5",
        className,
      )}
      {...props}
    >
      <div className="min-w-0">
        <p className="m-0 text-small text-ink-muted">{label}</p>
        <Amount satang={satang} size="md" className="mt-0.5 block" />
        {note ? <p className="m-0 mt-1.5 text-[13px] leading-[1.3] font-medium text-ink-muted">{note}</p> : null}
      </div>
      <div className="shrink-0">{status}</div>
    </div>
  );
}
