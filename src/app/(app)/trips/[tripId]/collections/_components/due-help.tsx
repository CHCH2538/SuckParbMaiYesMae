import { thaiDateLabel } from "@/domain/thai-date";

/**
 * Under a native date input, which writes the date in the phone's own format: the chosen date in
 * Thai ("3 เม.ย. 2570", PM decision 10), then what the date is for.
 */
export function DueHelp({ date, help }: { date: string; help: string }) {
  const label = thaiDateLabel(date);
  return (
    <>
      {label ? <span className="block font-semibold text-ink">{label}</span> : null}
      {help}
    </>
  );
}
