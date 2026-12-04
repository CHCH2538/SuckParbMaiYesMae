// TODO: switch to `bangkokDay` and `formatThaiTime` from @/domain/thai-date once dev-lead's SUC-10 PR
// moves them there (same signatures), then delete this file.
import { formatThaiDate } from "@/domain/thai-date";

const isoDay = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Bangkok",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const clock = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Bangkok",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** The day in Thailand of an ISO timestamp: "2027-01-03T18:30:00Z" → "2027-01-04". */
export function bangkokDay(iso: string): string {
  return isoDay.format(new Date(iso));
}

/** "14:32 น." when the timestamp falls on `today` (a Bangkok day), else "3 ม.ค. 14:32 น.". */
export function formatThaiTime(iso: string, today: string): string {
  const time = `${clock.format(new Date(iso))} น.`;
  const day = bangkokDay(iso);
  return day === today ? time : `${formatThaiDate(day)} ${time}`;
}
