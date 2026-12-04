// Example data for SUC-25's tests and the /dev/preview demos (ui-v1 S06b's day-3 and day-4 figures).
// Made-up amounts only; no Member names, no places.
import type { SpendingCategory, SpendingDay } from "./types";

const LOG = "/trips/t1/pool-log";
const cat = (categoryId: string, name: string, satang: number): SpendingCategory => ({
  categoryId,
  name,
  satang,
  href: `${LOG}?category=${categoryId}`,
});

export const SPENDING_POOL_LOG_HREF = `${LOG}?dir=out`;

/** Day 3 of 5: 5 categories, ฿56,880 (S06b cats). */
export const CATEGORIES_D3: SpendingCategory[] = [
  cat("food", "อาหาร", 1_026_000),
  cat("drinks", "เครื่องดื่ม", 348_000),
  cat("stay", "ที่พัก", 2_400_000),
  cat("transport", "เดินทาง", 1_344_000),
  cat("activities", "กิจกรรม", 570_000),
];

/** Day 4, 7 categories: a long renamed one, an added one and the real "อื่นๆ" (S06b long). */
export const CATEGORIES_LONG: SpendingCategory[] = [
  cat("food", "อาหาร", 1_446_000),
  cat("drinks", "เครื่องดื่ม", 348_000),
  cat("stay", "ที่พัก", 2_400_000),
  cat("transport", "เดินทาง", 1_344_000),
  cat("c-tickets", "บัตรสวนสนุกกับพิพิธภัณฑ์ที่จองไว้ล่วงหน้าทั้งหมด", 570_000),
  cat("other", "อื่นๆ", 86_000),
  cat("c-shop", "ช้อปปิ้ง", 130_000),
];

/** Exactly 6: all show, nothing folds. */
export const CATEGORIES_SIX: SpendingCategory[] = [...CATEGORIES_D3, cat("c-shop", "ช้อปปิ้ง", 216_000)];

/** One expense: one category, one day. */
export const CATEGORIES_ONE: SpendingCategory[] = [cat("stay", "ที่พัก", 2_400_000)];

/** Trip days from `start` (YYYY-MM-DD, April) with the amounts given; the rest ฿0. */
export function tripDays(start: number, count: number, amounts: number[]): SpendingDay[] {
  return Array.from({ length: count }, (_, i) => ({
    date: `2027-04-${String(start + i).padStart(2, "0")}`,
    satang: amounts[i] ?? 0,
  }));
}

/** 3–7 เม.ย., today the 5th: ฿31,800, ฿9,780, ฿15,300. */
export const DAYS_D3 = tripDays(3, 5, [3_180_000, 978_000, 1_530_000]);
export const TODAY_D3 = "2027-04-05";

/** A 2-day Trip on its second day. */
export const DAYS_TWO = tripDays(3, 2, [1_200_000, 450_000]);
export const TODAY_TWO = "2027-04-04";

/** A 14-day Trip on day 9, with ฿0 days in it. */
export const DAYS_FOURTEEN = tripDays(3, 14, [3_180_000, 978_000, 0, 1_530_000, 636_000, 0, 412_000, 1_890_000, 255_000]);
export const TODAY_FOURTEEN = "2027-04-11";
