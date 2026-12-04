import type { ComponentProps, ReactNode } from "react";
import type { Satang } from "@/domain/money";
import { cn } from "@/lib/utils";
import { Amount } from "./amount";

export type DueBlockProps = Omit<ComponentProps<"div">, "children"> & {
  /** The Collection's name: "เก็บเงินรอบที่ 1" (the Thai term for a Collection). */
  collection: ReactNode;
  /** The Collection's due date, as shown: "ภายใน 15 ม.ค." */
  due?: ReactNode;
  /** What the viewer owes this Collection, in integer satang. */
  satang: Satang;
  /** A status pill: what the viewer must do. */
  status: ReactNode;
  /** An extra line under the amount ("จ่ายไปแล้ว ฿5,000"). */
  note?: ReactNode;
};

/** One Collection from the viewer's side: its name, due date, my amount and my status. */
export function DueBlock({ collection, due, satang, status, note, className, ...props }: DueBlockProps) {
  return (
    <div
      className={cn(
        "relative mt-3 flex items-center justify-between gap-3 border-2 border-ink bg-surface-raised px-4 py-3.5",
        className,
      )}
      {...props}
    >
      <div className="min-w-0">
        <p className="m-0 text-small text-ink-muted">
          {collection}
          {/* The dot stays with the date, never alone at the end of a line (C-17). */}
          {due ? (
            <>
              {" "}
              <span className="whitespace-nowrap">· {due}</span>
            </>
          ) : null}
        </p>
        <Amount satang={satang} size="md" className="mt-0.5 block" />
        {note ? <p className="m-0 mt-1.5 text-[13px] leading-[1.3] font-medium text-ink-muted">{note}</p> : null}
      </div>
      <div className="shrink-0">{status}</div>
    </div>
  );
}
