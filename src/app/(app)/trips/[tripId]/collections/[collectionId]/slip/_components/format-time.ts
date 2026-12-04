// TODO: switch to formatThaiTime and bangkokDay from @/domain/thai-date (dev-lead's SUC-10 PR).
import { formatThaiDate } from "@/domain/thai-date";
import { bangkokDay } from "../../_components/bangkok-day";

const clock = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Bangkok",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** A time in Thailand: "14:32 น." when it is on `today` ("YYYY-MM-DD"), else "3 ม.ค. 14:32 น.". */
export function formatThaiTime(isoTimestamp: string, today: string): string {
  const time = `${clock.format(new Date(isoTimestamp))} น.`;
  const day = bangkokDay(isoTimestamp);
  return day === today ? time : `${formatThaiDate(day)} ${time}`;
}
