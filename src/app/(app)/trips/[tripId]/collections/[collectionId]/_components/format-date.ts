// TODO: switch to @/domain/thai-date after #21

const thaiDay = new Intl.DateTimeFormat("th-TH", { day: "numeric", month: "short", timeZone: "UTC" });

/** "2027-04-03" → "3 เม.ย.": day and month only, Thai short month. */
export function formatThaiDate(isoDay: string): string {
  const [year, month, day] = isoDay.split("-").map(Number);
  if (!year || !month || !day) return isoDay;
  return thaiDay.format(new Date(Date.UTC(year, month - 1, day)));
}

const bangkokIsoDay = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Bangkok",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** The day in Thailand of an ISO timestamp: "2027-01-03T18:30:00Z" → "2027-01-04". */
export function bangkokDay(isoTimestamp: string): string {
  return bangkokIsoDay.format(new Date(isoTimestamp));
}
