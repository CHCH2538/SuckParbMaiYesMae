// TODO: switch to @/domain/thai-date after #21
const dayMonth = new Intl.DateTimeFormat("th-TH", { day: "numeric", month: "short", timeZone: "UTC" });

/** "2027-04-03" → "3 เม.ย.": a calendar day in Thai, day and month only. Never shifts with the device's time zone. */
export function formatThaiDate(isoDay: string): string {
  const [year, month, day] = isoDay.split("-").map(Number);
  if (!year || !month || !day) return isoDay;
  return dayMonth.format(new Date(Date.UTC(year, month - 1, day)));
}
