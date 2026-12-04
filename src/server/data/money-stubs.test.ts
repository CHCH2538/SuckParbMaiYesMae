import { describe, expect, it } from "vitest";
import type { MutationContext } from "./mutation";
import { moneyRecords } from "./members";
import { moneyHolderLock } from "./pool-wallets";
import { SCHEMA } from "./schema";

/**
 * Guards the SUC-9 money checks. Removing a Member, claiming a Name-only Member and changing the
 * Money holder all depend on two answers: "is anything recorded for this Member?" and "is any
 * payment into the Pool wallet confirmed?". SUC-10 made both read payments. Whenever a money table
 * appears in schema.ts, these must answer true for a database where every table has a row, so a
 * constant stub fails loudly. Pool expenses and Advances must also extend hasMoneyRecorded.
 */

const tableIds = SCHEMA.map((t) => t.id);
const paymentTables = tableIds.filter((id) => /payment/i.test(id));
const moneyTables = tableIds.filter((id) => /payment|expense|advance/i.test(id));

/** A database where every table has a matching row: any stub that really reads it must say true. */
const everythingRecorded = {
  listRows: async () => ({ total: 1, rows: [{ $id: "r1", tripId: "t1", memberId: "m1", status: "confirmed" }] }),
  getRow: async () => ({ $id: "r1", tripId: "t1", memberId: "m1", status: "confirmed" }),
} as unknown as MutationContext["db"];

describe("SUC-10 placeholders", () => {
  it("moneyRecords.hasMoneyRecorded reads the money tables once they exist", async () => {
    const answer = await moneyRecords.hasMoneyRecorded(everythingRecorded, "t1", "m1");
    if (moneyTables.length === 0) {
      expect(answer).toBe(false);
      return;
    }
    expect(
      answer,
      `schema.ts now has ${moneyTables.join(", ")}, but moneyRecords.hasMoneyRecorded (members.ts) still returns a constant. ` +
        "Make it read those tables: a Member with money recorded must not be removable, and a claim on them must wait for the Trip creator.",
    ).toBe(true);
  });

  it("moneyHolderLock.hasConfirmedPayment reads payments once they exist", async () => {
    const answer = await moneyHolderLock.hasConfirmedPayment(everythingRecorded, "t1");
    if (paymentTables.length === 0) {
      expect(answer).toBe(false);
      return;
    }
    expect(
      answer,
      `schema.ts now has ${paymentTables.join(", ")}, but moneyHolderLock.hasConfirmedPayment (pool-wallets.ts) still returns a constant. ` +
        "Make it read confirmed payments: the Money holder must lock after the first one.",
    ).toBe(true);
  });
});
