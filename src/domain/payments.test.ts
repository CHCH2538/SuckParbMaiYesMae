import { describe, expect, it } from "vitest";
import { standingOf } from "./collections";
import { isCountedPayment, isVoidablePayment } from "./payments";

const VOIDED = "2027-01-02T03:00:00.000Z";

describe("isCountedPayment (SUC-56 M5)", () => {
  it("counts a confirmed payment, never a waiting or voided one", () => {
    expect(isCountedPayment({ status: "confirmed" })).toBe(true);
    expect(isCountedPayment({ status: "confirmed", voidedAt: null })).toBe(true);
    expect(isCountedPayment({ status: "waiting" })).toBe(false);
    expect(isCountedPayment({ status: "confirmed", voidedAt: VOIDED })).toBe(false);
  });
});

describe("isVoidablePayment", () => {
  it("is a confirmed payment recorded by hand that isn't voided yet", () => {
    expect(isVoidablePayment({ status: "confirmed", via: "manual" })).toBe(true);
    expect(isVoidablePayment({ status: "confirmed", via: "slip" })).toBe(false);
    expect(isVoidablePayment({ status: "waiting", via: "manual" })).toBe(false);
    expect(isVoidablePayment({ status: "confirmed", via: "manual", voidedAt: VOIDED })).toBe(false);
  });
});

describe("standingOf skips a voided payment", () => {
  it("leaves the Member unpaid again when their only payment is voided", () => {
    expect(standingOf(1_000_000, [{ status: "confirmed", amountSatang: 1_000_000, voidedAt: VOIDED }])).toEqual({
      status: "unpaid",
      paidSatang: 0,
      remainingSatang: 1_000_000,
    });
  });

  it("keeps the payments that still count", () => {
    expect(
      standingOf(1_000_000, [
        { status: "confirmed", amountSatang: 1_000_000, voidedAt: VOIDED },
        { status: "confirmed", amountSatang: 400_000, voidedAt: null },
      ]),
    ).toMatchObject({ status: "partial", paidSatang: 400_000, remainingSatang: 600_000 });
  });
});
