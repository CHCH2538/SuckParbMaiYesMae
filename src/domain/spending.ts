import type { Satang } from "./money";

/**
 * SUC-25: what a Trip's Pool expenses add up to, by category and by Trip day. Pure; the data layer
 * passes the rows and the Trip's categories in Trip order. Every Pool expense counts here, exactly as in
 * the home's "ใช้ไป" total (an Advance waiting for approval is not a Pool expense).
 */
export type SpendingTotals = {
  /** Categories with spending, in the Trip's category order. A category no longer listed counts under `fallback`. */
  categories: Array<{ categoryId: string; name: string; satang: Satang }>;
  /** Every Trip day from start to end, in order, days at ฿0 included. */
  days: Array<{ date: string; satang: Satang }>;
  /** Dated before the first Trip day (a hotel paid ahead): counted in the total, not drawn as a day. */
  beforeTripSatang: Satang;
};

type Expense = { amountSatang: number; spentOn: string; categoryId: string };
type Category = { categoryId: string; name: string };

/** "YYYY-MM-DD" days from start to end, both included. Empty when end is before start. */
export function tripDays(startDate: string, endDate: string): string[] {
  const days: string[] = [];
  const end = Date.parse(`${endDate}T00:00:00Z`);
  for (let at = Date.parse(`${startDate}T00:00:00Z`); at <= end && days.length < 366; at += 86_400_000) {
    days.push(new Date(at).toISOString().slice(0, 10));
  }
  return days;
}

export function spendingTotals(
  expenses: readonly Expense[],
  categories: readonly Category[],
  trip: { startDate: string; endDate: string },
  /** Where an expense whose category is gone is counted: the "other" default. */
  fallbackCategoryId: string,
): SpendingTotals {
  const known = new Set(categories.map((c) => c.categoryId));
  const byCategory = new Map<string, number>();
  const byDay = new Map(tripDays(trip.startDate, trip.endDate).map((date) => [date, 0]));
  let beforeTripSatang = 0;
  for (const e of expenses) {
    const categoryId = known.has(e.categoryId) ? e.categoryId : fallbackCategoryId;
    byCategory.set(categoryId, (byCategory.get(categoryId) ?? 0) + e.amountSatang);
    if (byDay.has(e.spentOn)) byDay.set(e.spentOn, byDay.get(e.spentOn)! + e.amountSatang);
    else if (e.spentOn < trip.startDate) beforeTripSatang += e.amountSatang;
    // After the last Trip day: in its category and the total, not drawn as a day.
  }
  return {
    categories: categories
      .map((c) => ({ categoryId: c.categoryId, name: c.name, satang: byCategory.get(c.categoryId) ?? 0 }))
      .filter((c) => c.satang > 0),
    days: [...byDay].map(([date, satang]) => ({ date, satang })),
    beforeTripSatang,
  };
}
