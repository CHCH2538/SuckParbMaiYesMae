import { describe, expect, it } from "vitest";
import { isPoolExpenseComplete } from "./receipts";

describe("isPoolExpenseComplete", () => {
  it("is complete with a Receipt, with a waiver, or with both", () => {
    expect(isPoolExpenseComplete({ receiptFileId: "f1", receiptWaivedAt: null })).toBe(true);
    expect(isPoolExpenseComplete({ receiptFileId: null, receiptWaivedAt: "2027-01-01T03:00:00.000Z" })).toBe(true);
    expect(isPoolExpenseComplete({ receiptFileId: "f1", receiptWaivedAt: "2027-01-01T03:00:00.000Z" })).toBe(true);
  });

  it("is incomplete with neither, including a row from before Receipts existed (no columns at all)", () => {
    expect(isPoolExpenseComplete({ receiptFileId: null, receiptWaivedAt: null })).toBe(false);
    expect(isPoolExpenseComplete({})).toBe(false);
    expect(isPoolExpenseComplete({ receiptFileId: "", receiptWaivedAt: "" })).toBe(false);
  });
});
