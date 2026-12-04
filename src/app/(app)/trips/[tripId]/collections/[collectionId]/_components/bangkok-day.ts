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
