import { describe, expect, it } from "vitest";
import { spendingTotals, tripDays } from "./spending";

const CATEGORIES = [
  { categoryId: "food", name: "อาหาร" },
  { categoryId: "stay", name: "ที่พัก" },
  { categoryId: "other", name: "อื่น ๆ" },
  { categoryId: "c-added", name: "ของฝาก" },
];
const TRIP = { startDate: "2027-04-03", endDate: "2027-04-05" };

describe("tripDays", () => {
  it("lists every day from start to end, across a month end", () => {
    expect(tripDays("2027-01-30", "2027-02-02")).toEqual(["2027-01-30", "2027-01-31", "2027-02-01", "2027-02-02"]);
    expect(tripDays("2027-04-03", "2027-04-03")).toEqual(["2027-04-03"]);
    expect(tripDays("2027-04-05", "2027-04-03")).toEqual([]);
  });
});

describe("spendingTotals", () => {
  it("adds up by category in Trip order and by Trip day, ฿0 days included", () => {
    const totals = spendingTotals(
      [
        { amountSatang: 30_000, spentOn: "2027-04-03", categoryId: "food" },
        { amountSatang: 20_000, spentOn: "2027-04-05", categoryId: "food" },
        { amountSatang: 50_000, spentOn: "2027-04-05", categoryId: "c-added" },
      ],
      CATEGORIES,
      TRIP,
      "other",
    );
    expect(totals.categories).toEqual([
      { categoryId: "food", name: "อาหาร", satang: 50_000 },
      { categoryId: "c-added", name: "ของฝาก", satang: 50_000 },
    ]);
    expect(totals.days).toEqual([
      { date: "2027-04-03", satang: 30_000 },
      { date: "2027-04-04", satang: 0 },
      { date: "2027-04-05", satang: 70_000 },
    ]);
    expect(totals.beforeTripSatang).toBe(0);
  });

  it("keeps the category total equal to every expense: paid ahead goes in beforeTrip, a removed category in other", () => {
    const expenses = [
      { amountSatang: 400_000, spentOn: "2027-02-01", categoryId: "stay" },
      { amountSatang: 10_000, spentOn: "2027-04-04", categoryId: "c-gone" },
      { amountSatang: 5_000, spentOn: "2027-04-09", categoryId: "food" },
    ];
    const totals = spendingTotals(expenses, CATEGORIES, TRIP, "other");
    const all = expenses.reduce((sum, e) => sum + e.amountSatang, 0);
    expect(totals.categories.reduce((sum, c) => sum + c.satang, 0)).toBe(all);
    expect(totals.categories.find((c) => c.categoryId === "other")?.satang).toBe(10_000);
    expect(totals.beforeTripSatang).toBe(400_000);
    // After the last day: counted in its category, not drawn as a day.
    expect(totals.days.reduce((sum, d) => sum + d.satang, 0)).toBe(10_000);
  });

  it("is empty with no expenses", () => {
    expect(spendingTotals([], CATEGORIES, TRIP, "other")).toEqual({
      categories: [],
      days: [
        { date: "2027-04-03", satang: 0 },
        { date: "2027-04-04", satang: 0 },
        { date: "2027-04-05", satang: 0 },
      ],
      beforeTripSatang: 0,
    });
  });
});
