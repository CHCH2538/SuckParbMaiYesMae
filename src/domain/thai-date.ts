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
