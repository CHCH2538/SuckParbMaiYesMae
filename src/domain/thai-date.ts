/** Short Thai month names, as the design writes dates ("3 เม.ย."). */
const MONTHS = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];

function parts(date: string) {
  const [year, month, day] = date.split("-").map(Number) as [number, number, number];
  return { year, month: MONTHS[month - 1]!, day };
}

/** "3 เม.ย." for a YYYY-MM-DD date. */
export function formatThaiDate(date: string): string {
  const { day, month } = parts(date);
  return `${day} ${month}`;
}

/**
 * A Trip's dates as tiles show them: "3–7 เม.ย.", "28 มี.ค. – 2 เม.ย.", or a single day "3 เม.ย.".
 * Across years both ends get the Buddhist-era year: "30 ธ.ค. 2570 – 2 ม.ค. 2571".
 */
export function formatThaiDateRange(start: string, end: string): string {
  const a = parts(start);
  const b = parts(end);
  if (start === end) return formatThaiDate(start);
  if (a.year !== b.year) return `${a.day} ${a.month} ${a.year + 543} – ${b.day} ${b.month} ${b.year + 543}`;
  if (a.month !== b.month) return `${a.day} ${a.month} – ${b.day} ${b.month}`;
  return `${a.day}–${b.day} ${b.month}`;
}

/** Bangkok is UTC+7 all year (no daylight saving). */
const BANGKOK_OFFSET_MS = 7 * 60 * 60 * 1000;

/** The Bangkok calendar day of an ISO timestamp: "2027-01-03T18:30:00Z" → "2027-01-04". */
export function bangkokDay(isoTimestamp: string): string {
  return new Date(Date.parse(isoTimestamp) + BANGKOK_OFFSET_MS).toISOString().slice(0, 10);
}

/**
 * A moment in Bangkok time: "14:32 น." when it is on `today` (YYYY-MM-DD, Bangkok), otherwise with
 * the day, "3 ม.ค. 14:32 น.".
 */
export function formatThaiTime(isoTimestamp: string, today: string): string {
  const shifted = new Date(Date.parse(isoTimestamp) + BANGKOK_OFFSET_MS).toISOString();
  const day = shifted.slice(0, 10);
  const time = `${shifted.slice(11, 16)} น.`;
  return day === today ? time : `${formatThaiDate(day)} ${time}`;
}
