import { describe, expect, it } from "vitest";
import { celebrationFor, collectionTotals, isFullyPaid, isPayingEarly, memberStanding, nextCollectionNumber } from "./collections";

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

describe("isFullyPaid", () => {
  it("is true when every Member who owes more than ฿0 has paid in full, overpaying included", () => {
    expect(isFullyPaid([{ owedSatang: 100000, paidSatang: 100000 }, { owedSatang: 50000, paidSatang: 80000 }])).toBe(true);
  });

  it("leaves exempt (฿0) Members out", () => {
    expect(isFullyPaid([{ owedSatang: 100000, paidSatang: 100000 }, { owedSatang: 0, paidSatang: 0 }])).toBe(true);
  });

  it("is false while anyone who owes is short, by even 1 satang", () => {
    expect(isFullyPaid([{ owedSatang: 100000, paidSatang: 100000 }, { owedSatang: 100000, paidSatang: 99999 }])).toBe(false);
  });
});

describe("celebrationFor", () => {
  const owes = (memberId: string, owedSatang: number, paidSatang: number) => ({ memberId, owedSatang, paidSatang });
  const confirmed = { memberId: "c", satang: 100000 };

  it("celebrates the Collection when this confirmation makes it fully paid, counting only Members who owe", () => {
    const collection = [owes("a", 100000, 100000), owes("b", 100000, 100000), owes("c", 100000, 100000), owes("x", 0, 0)];
    const unpaidOther = [owes("a", 50000, 0), owes("b", 50000, 50000)];
    expect(celebrationFor({ collection, confirmed, others: [unpaidOther] })).toEqual({ collection: { memberCount: 3 }, all: null });
  });

  it("adds the all-paid card when every other Collection is fully paid too, counting Members who owe on any", () => {
    const collection = [owes("a", 100000, 100000), owes("c", 100000, 100000), owes("x", 0, 0)];
    const other = [owes("a", 50000, 50000), owes("x", 50000, 60000), owes("c", 0, 0)];
    expect(celebrationFor({ collection, confirmed, others: [other] })).toEqual({
      collection: { memberCount: 2 },
      all: { collectionCount: 2, memberCount: 3 },
    });
  });

  it("is all paid for a Trip's only Collection", () => {
    const collection = [owes("a", 100000, 100000), owes("c", 100000, 100000)];
    expect(celebrationFor({ collection, confirmed, others: [] })?.all).toEqual({ collectionCount: 1, memberCount: 2 });
  });

  it("is null while the Collection is still short", () => {
    const collection = [owes("a", 100000, 0), owes("c", 100000, 100000)];
    expect(celebrationFor({ collection, confirmed, others: [] })).toBeNull();
  });

  it("is null when the Collection was already fully paid before this confirmation (an extra payment)", () => {
    const collection = [owes("a", 100000, 100000), owes("c", 100000, 200000)];
    expect(celebrationFor({ collection, confirmed, others: [] })).toBeNull();
  });

  it("sends nothing for a Collection or a Trip with one Member who owes", () => {
    const collection = [owes("c", 100000, 100000), owes("x", 0, 0)];
    expect(celebrationFor({ collection, confirmed, others: [] })).toEqual({ collection: null, all: null });
  });

  it("still offers the all-paid card when the Collection had one Member but the Trip's Collections had more", () => {
    const collection = [owes("c", 100000, 100000), owes("a", 0, 0)];
    const other = [owes("a", 50000, 50000), owes("c", 50000, 50000)];
    expect(celebrationFor({ collection, confirmed, others: [other] })).toEqual({
      collection: null,
      all: { collectionCount: 2, memberCount: 2 },
    });
  });
});
