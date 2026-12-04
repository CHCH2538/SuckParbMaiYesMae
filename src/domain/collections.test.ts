import { describe, expect, it } from "vitest";
import { collectionTotals, isPayingEarly, memberStanding, nextCollectionNumber } from "./collections";

describe("memberStanding", () => {
  it("is unpaid with the whole amount left when nothing is confirmed", () => {
    expect(memberStanding({ owedSatang: 1000000, paidSatang: 0, isWaiting: false })).toEqual({
      status: "unpaid",
      remainingSatang: 1000000,
    });
  });

  it("is partial with what is left after a part payment", () => {
    expect(memberStanding({ owedSatang: 1000000, paidSatang: 500000, isWaiting: false })).toEqual({
      status: "partial",
      remainingSatang: 500000,
    });
  });

  it("is paid at exactly the amount owed", () => {
    expect(memberStanding({ owedSatang: 1000000, paidSatang: 1000000, isWaiting: false })).toEqual({
      status: "paid",
      remainingSatang: 0,
    });
  });

  it("stays paid with nothing left when they overpaid (the excess is not owed back here)", () => {
    expect(memberStanding({ owedSatang: 1000000, paidSatang: 1200050, isWaiting: false })).toEqual({
      status: "paid",
      remainingSatang: 0,
    });
  });

  it("is waiting while a Slip is unconfirmed, even after a part payment (waiting beats partial)", () => {
    expect(memberStanding({ owedSatang: 1000000, paidSatang: 0, isWaiting: true }).status).toBe("waiting");
    expect(memberStanding({ owedSatang: 1000000, paidSatang: 400000, isWaiting: true })).toEqual({
      status: "waiting",
      remainingSatang: 600000,
    });
  });

  it("is paid, not waiting, once confirmed money covers the amount", () => {
    expect(memberStanding({ owedSatang: 1000000, paidSatang: 1000000, isWaiting: true }).status).toBe("paid");
  });

  it("is exempt when they owe 0 this time, whatever was paid", () => {
    expect(memberStanding({ owedSatang: 0, paidSatang: 0, isWaiting: false })).toEqual({ status: "exempt", remainingSatang: 0 });
    expect(memberStanding({ owedSatang: 0, paidSatang: 500, isWaiting: true })).toEqual({ status: "exempt", remainingSatang: 0 });
  });

  it("works to the satang", () => {
    expect(memberStanding({ owedSatang: 333334, paidSatang: 333333, isWaiting: false })).toEqual({
      status: "partial",
      remainingSatang: 1,
    });
  });
});

describe("collectionTotals", () => {
  it("adds up what is owed and what came in, and counts only Members who owe something", () => {
    expect(
      collectionTotals([
        { owedSatang: 1000000, paidSatang: 1000000 }, // paid
        { owedSatang: 1000000, paidSatang: 500000 }, // partial
        { owedSatang: 1000000, paidSatang: 0 }, // unpaid
        { owedSatang: 0, paidSatang: 0 }, // exempt
      ]),
    ).toEqual({ totalSatang: 3000000, collectedSatang: 1500000, memberCount: 3, paidCount: 1 });
  });

  it("counts an overpaid Member once as paid, and collected includes the excess", () => {
    expect(collectionTotals([{ owedSatang: 500000, paidSatang: 700000 }])).toEqual({
      totalSatang: 500000,
      collectedSatang: 700000,
      memberCount: 1,
      paidCount: 1,
    });
  });

  it("is all zero for no Members", () => {
    expect(collectionTotals([])).toEqual({ totalSatang: 0, collectedSatang: 0, memberCount: 0, paidCount: 0 });
  });
});

describe("nextCollectionNumber", () => {
  it("starts at 1 and follows the highest number, even after one was deleted", () => {
    expect(nextCollectionNumber([])).toBe(1);
    expect(nextCollectionNumber([1, 2])).toBe(3);
    expect(nextCollectionNumber([1, 3])).toBe(4);
  });
});

describe("isPayingEarly", () => {
  const today = "2027-01-05";

  it("is false for the next Collection to fall due", () => {
    expect(isPayingEarly({ dueDate: "2027-01-15", otherDueDates: ["2027-03-01"], today })).toBe(false);
  });

  it("is true for a later Collection while an earlier one is still to come (pay collection 2 early)", () => {
    expect(isPayingEarly({ dueDate: "2027-03-01", otherDueDates: ["2027-01-15"], today })).toBe(true);
  });

  it("is false once the earlier Collection's due date has passed", () => {
    expect(isPayingEarly({ dueDate: "2027-03-01", otherDueDates: ["2027-01-04"], today })).toBe(false);
  });

  it("counts a Collection due today as still to come", () => {
    expect(isPayingEarly({ dueDate: "2027-03-01", otherDueDates: [today], today })).toBe(true);
  });

  it("is false for the only Collection, for one that is overdue, and for two due the same day", () => {
    expect(isPayingEarly({ dueDate: "2027-03-01", otherDueDates: [], today })).toBe(false);
    expect(isPayingEarly({ dueDate: "2027-01-01", otherDueDates: ["2026-12-01"], today })).toBe(false);
    expect(isPayingEarly({ dueDate: "2027-03-01", otherDueDates: ["2027-03-01"], today })).toBe(false);
  });
});
