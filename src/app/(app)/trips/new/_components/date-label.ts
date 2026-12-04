import { formatThaiDate } from "@/domain/thai-date";
import { isCalendarDate } from "@/domain/trip-phase";

/**
 * The chosen date in Thai with the Buddhist-era year ("3 เม.ย. 2570"), shown under a native date
 * input, which writes the date in the phone's own format. Nothing for an empty or partial value.
 */
export function thaiDateLabel(date: string): string | undefined {
  if (!isCalendarDate(date)) return undefined;
  return `${formatThaiDate(date)} ${Number(date.slice(0, 4)) + 543}`;
}
