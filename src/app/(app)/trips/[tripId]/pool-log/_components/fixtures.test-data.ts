// Test data for the Pool log component tests (not shipped; imported by *.test.tsx only).
import type { CollectionPaymentEntry, PoolExpenseEntry, PoolLogCollectionRef } from "./types";

export const C1: PoolLogCollectionRef = { collectionId: "c1", collectionNumber: 1, name: "เก็บเงินรอบที่ 1" };
export const C2: PoolLogCollectionRef = { collectionId: "c2", collectionNumber: 2, name: "ค่าที่พัก" };

export function payment(entryId: string, name: string, at: string, extra: Partial<CollectionPaymentEntry> = {}): CollectionPaymentEntry {
  return {
    kind: "collectionPayment",
    entryId,
    at,
    satang: 1_000_000,
    member: { memberId: `m-${entryId}`, displayName: name },
    collection: C1,
    via: "slip",
    confirmedByName: "แพร",
    ...extra,
  };
}

export function expense(entryId: string, title: string, at: string, extra: Partial<PoolExpenseEntry> = {}): PoolExpenseEntry {
  return {
    kind: "poolExpense",
    entryId,
    expenseId: entryId,
    at,
    satang: 594_000,
    title,
    category: { categoryId: "food", name: "อาหาร" },
    shareCount: 6,
    isAdvance: false,
    ...extra,
  };
}
