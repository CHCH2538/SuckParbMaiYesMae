import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeTablesDb } from "@/test/fake-tables-db";
import { signedInJustNow } from "@/test/fresh-sign-in";
import { listBalancesFor } from "./balance";
import { findCelebrationToShareFor } from "./celebrations-sent";
import { getNewPoolExpenseFor, getTopUpFor, recordPoolExpense } from "./pool-expenses";
import { createCollection, getCollectionFor } from "./collections";
import { joinTrip } from "./members";
import { ForbiddenError, InvalidInputError, type MutationContext } from "./mutation";
import { getVoidPaymentFor, recordPayment, voidPayment } from "./payments";
import { getChangeHistoryFor, getPoolLogFor } from "./pool-log";
import { acceptMoneyHolder, proposeMoneyHolder } from "./pool-wallets";
import { getSettlementFor, startSettlement } from "./settlement";
import { getTripHomeFor } from "./trip-home";
import { archiveTrip } from "./trip-lifecycle";
import { createTrip, listTripsFor } from "./trips";

/** SUC-56 M5: the Money holder voids a payment recorded by hand (saved twice, say). */

const TON = "U0123456789abcdef0123456789abcdef"; // Trip creator
const PRAE = "Ufedcba9876543210fedcba9876543210"; // Money holder
const GUY = "U11111111111111111111111111111111"; // a plain Member
const STRANGER = "U22222222222222222222222222222222";

let fake: ReturnType<typeof fakeTablesDb>;
const as = (actor: MutationContext["actor"]): MutationContext => ({ actor, db: fake.db });
const ton = () => as({ userId: TON, name: "ต้น" });
const prae = () => as({ userId: PRAE, name: "แพร" });
const guy = () => as({ userId: GUY, name: "กาย" });
const stranger = () => as({ userId: STRANGER, name: "คนอื่น" });
const memberIdOf = (name: string) => fake.tables("members").find((m) => m.name === name)!.$id;
const at = (iso: string) => vi.setSystemTime(new Date(iso));

/**
 * ต้น's Trip, 10-12 Jan 2027: แพร is Money holder, กาย a Member. One ฿1,000 Collection for กาย only.
 * แพร records กาย's ฿1,000 twice (two forms): one is a phantom.
 */
async function savedTwice() {
  at("2027-01-01T03:00:00Z");
  const { tripId } = await createTrip.execute(ton(), {
    details: { name: "ญี่ปุ่น", destination: "Tokyo", startDate: "2027-01-10", endDate: "2027-01-12" },
    look: { code: "HND", theme: { kind: "preset", id: "tomato" }, sticker: "tokyo_tower" },
    promptPayId: "0812345678",
  });
  const token = fake.tables("invites")[0]!.token as string;
  for (const ctx of [prae(), guy()]) await joinTrip.execute(ctx, { token });
  await proposeMoneyHolder.execute(ton(), { tripId, memberId: memberIdOf("แพร") });
  await acceptMoneyHolder.execute(signedInJustNow(prae()), { tripId, promptPayId: "0898765432" });
  const { collectionId } = await createCollection.execute(ton(), {
    tripId,
    amount: "1,000",
    dueDate: "2027-01-05",
    amounts: { [memberIdOf("ต้น")]: "0", [memberIdOf("แพร")]: "0" },
  });
  const record = () =>
    recordPayment.execute(prae(), { tripId, collectionId, memberId: memberIdOf("กาย"), amount: "1,000", receivedDate: "2027-01-01", method: "cash" });
  const { paymentId: realId } = await record();
  const { paymentId } = await record();
  return { tripId, collectionId, realId, paymentId };
}

const issuesOf = async (promise: Promise<unknown>) => ((await promise.catch((e: unknown) => e)) as InvalidInputError).issues;

beforeEach(() => {
  fake = fakeTablesDb();
  vi.useFakeTimers({ toFake: ["Date"] });
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("voidPayment", () => {
  it("marks the payment voided, keeps the row, and writes the change history with the reason", async () => {
    const { tripId, paymentId } = await savedTwice();
    at("2027-01-02T03:00:00Z");
    await voidPayment.execute(prae(), { tripId, paymentId, reason: "  กดบันทึกซ้ำ " });

    expect(fake.tables("payments")).toHaveLength(2);
    expect(fake.tables("payments").find((p) => p.$id === paymentId)).toMatchObject({
      status: "confirmed",
      voidedAt: "2027-01-02T03:00:00.000Z",
      voidedByMemberId: memberIdOf("แพร"),
    });
    const change = fake.tables("change_history").find((c) => c.action === "payment_voided")!;
    expect(change).toMatchObject({ tripId, memberId: memberIdOf("แพร"), memberName: "แพร", targetId: paymentId, reason: "กดบันทึกซ้ำ" });
    expect(JSON.parse(change.fields as string)).toEqual([{ field: "amountSatang", before: 100_000, memberId: memberIdOf("กาย") }]);
    expect(fake.openTransactions()).toBe(0);
  });

  it("takes no reason too", async () => {
    const { tripId, paymentId } = await savedTwice();
    await voidPayment.execute(prae(), { tripId, paymentId, reason: "" });
    expect(fake.tables("change_history").find((c) => c.action === "payment_voided")).toMatchObject({ reason: null });
  });

  it("stops the voided payment counting: Collection progress, the Balance, the Pool wallet and the Trip home", async () => {
    const { tripId, collectionId, paymentId } = await savedTwice();
    expect((await getCollectionFor(guy(), tripId, collectionId))!.totals.collectedSatang).toBe(200_000);

    await voidPayment.execute(prae(), { tripId, paymentId });

    const collection = (await getCollectionFor(guy(), tripId, collectionId))!;
    expect(collection.totals).toMatchObject({ collectedSatang: 100_000, paidCount: 1, memberCount: 1 });
    expect(collection.members.find((m) => m.displayName === "กาย")).toMatchObject({ status: "paid", paidSatang: 100_000, latestPaidSatang: 100_000 });

    const balances = (await listBalancesFor(guy(), tripId))!;
    expect(balances.balances.get(memberIdOf("กาย"))).toMatchObject({ balanceSatang: 100_000 });
    expect(balances.poolSatang).toBe(100_000);

    const home = (await getTripHomeFor(guy(), tripId, "2027-01-02"))!;
    expect(home.collections[0]).toMatchObject({ collectedSatang: 100_000, paidCount: 1 });
  });

  it("leaves a Member unpaid again when their only payment is voided", async () => {
    const { tripId, collectionId, realId, paymentId } = await savedTwice();
    await voidPayment.execute(prae(), { tripId, paymentId });
    await voidPayment.execute(prae(), { tripId, paymentId: realId });
    const collection = (await getCollectionFor(guy(), tripId, collectionId))!;
    expect(collection.members.find((m) => m.displayName === "กาย")).toMatchObject({ status: "unpaid", paidSatang: 0, remainingSatang: 100_000 });
    expect(collection.members.find((m) => m.displayName === "กาย")!.latestPaidSatang).toBeUndefined();
  });

  it("stops the voided payment counting in the Pool wallet the expense form shows, the top-up and My Trips", async () => {
    const { tripId, realId, paymentId } = await savedTwice();
    await recordPoolExpense.execute(prae(), { tripId, title: "ที่พัก", amount: "1,500", spentOn: "2027-01-01", categoryId: "other", note: "", chargedTo: "all" });
    expect(await getTopUpFor(prae(), tripId)).toBeNull();

    await voidPayment.execute(prae(), { tripId, paymentId });

    expect((await getNewPoolExpenseFor(prae(), tripId))!.poolSatang).toBe(0);
    expect(await getTopUpFor(prae(), tripId)).toMatchObject({ shortfallSatang: 50_000 });
    expect((await listTripsFor(guy(), "2027-01-02"))[0]).toMatchObject({ viewerRemainingSatang: 0 });
    await voidPayment.execute(prae(), { tripId, paymentId: realId });
    expect((await listTripsFor(guy(), "2027-01-02"))[0]).toMatchObject({ viewerRemainingSatang: 100_000 });
  });

  it("offers no celebration card to share for a voided payment", async () => {
    const { tripId, paymentId } = await savedTwice();
    fake.tables("celebrations_sent").push({ $id: "c-paid", tripId, collectionId: "c", kind: "collection", paymentId, result: "no-group" });
    expect(await findCelebrationToShareFor(prae(), tripId, paymentId)).toEqual({ kind: "collection", collectionId: "c" });
    await voidPayment.execute(prae(), { tripId, paymentId });
    expect(await findCelebrationToShareFor(prae(), tripId, paymentId)).toBeNull();
  });

  it("stops the Settlement paying the phantom back", async () => {
    const { tripId, paymentId } = await savedTwice();
    const transfersTo = async () => {
      at("2027-01-13T03:00:00Z");
      const view = await getSettlementFor(guy(), tripId, { today: "2027-01-13" });
      if (!view || "tryAgain" in view) throw new Error("no Settlement");
      return view.transfers.map((t) => ({ to: t.to, satang: t.satang }));
    };
    expect(await transfersTo()).toEqual([expect.objectContaining({ satang: 200_000 })]);
    at("2027-01-12T03:00:00Z");
    await voidPayment.execute(prae(), { tripId, paymentId });
    expect(await transfersTo()).toEqual([expect.objectContaining({ satang: 100_000 })]);
  });

  it("shows the voided payment in the Pool log, struck through, out of every total", async () => {
    const { tripId, realId, paymentId } = await savedTwice();
    await voidPayment.execute(prae(), { tripId, paymentId });
    const log = (await getPoolLogFor(guy(), tripId))!;
    expect(log.totals).toMatchObject({ inSatang: 100_000, poolSatang: 100_000 });
    expect(log.entries.map((e) => [e.entryId, "isVoided" in e && e.isVoided])).toEqual(
      expect.arrayContaining([
        [paymentId, true],
        [realId, false],
      ]),
    );
    // A search that matches both counts only the one that counts.
    expect((await getPoolLogFor(guy(), tripId, { q: "กาย" }))!.match).toMatchObject({ count: 2, inSatang: 100_000 });
  });

  it("names the void in the Change history", async () => {
    const { tripId, paymentId } = await savedTwice();
    await voidPayment.execute(prae(), { tripId, paymentId, reason: "ซ้ำ" });
    const history = (await getChangeHistoryFor(guy(), tripId, { record: paymentId }))!;
    expect(history.changes[0]).toMatchObject({
      action: "void",
      subject: { kind: "collectionPayment", recordId: paymentId, via: "manual" },
      fields: [{ field: "amount", before: 100_000 }],
      reason: "ซ้ำ",
    });
  });

  it("refuses anyone but the Money holder: the Trip creator, a Member, a stranger, someone signed out", async () => {
    const { tripId, paymentId } = await savedTwice();
    for (const ctx of [ton(), guy(), stranger(), as(null)]) {
      await expect(voidPayment.execute(ctx, { tripId, paymentId })).rejects.toBeInstanceOf(ForbiddenError);
    }
    expect(fake.tables("payments").every((p) => !p.voidedAt)).toBe(true);
    expect(fake.tables("change_history").some((c) => c.action === "payment_voided")).toBe(false);
  });

  it("refuses while a new Money holder is asked and hasn't answered", async () => {
    const { tripId, paymentId } = await savedTwice();
    // The Money holder lock refuses a proposal once money has moved, so set the open request on the row:
    // the void must refuse even if one is somehow open.
    fake.tables("pool_wallets").find((w) => w.tripId === tripId)!.pendingHolderMemberId = memberIdOf("กาย");
    await expect(voidPayment.execute(prae(), { tripId, paymentId })).rejects.toBeInstanceOf(ForbiddenError);
    expect(await getVoidPaymentFor(prae(), tripId, paymentId)).toBeNull();
    expect(fake.tables("payments").every((p) => !p.voidedAt)).toBe(true);
    expect(fake.tables("change_history").some((c) => c.action === "payment_voided")).toBe(false);
  });

  it("refuses on a Closed Trip and an archived one", async () => {
    const { tripId, paymentId } = await savedTwice();
    fake.tables("trips")[0]!.closedAt = "2027-01-20T00:00:00.000Z";
    await expect(voidPayment.execute(prae(), { tripId, paymentId })).rejects.toBeInstanceOf(ForbiddenError);
    fake.tables("trips")[0]!.closedAt = null;
    await archiveTrip.execute(ton(), { tripId });
    await expect(voidPayment.execute(prae(), { tripId, paymentId })).rejects.toBeInstanceOf(ForbiddenError);
    expect(fake.tables("payments").every((p) => !p.voidedAt)).toBe(true);
  });

  it("refuses once the Settlement has started, and says so", async () => {
    const { tripId, paymentId } = await savedTwice();
    at("2027-01-13T03:00:00Z");
    await startSettlement.execute(ton(), { tripId });
    expect(await issuesOf(voidPayment.execute(prae(), { tripId, paymentId }))).toEqual([{ path: "payment", code: "settling" }]);
    expect(fake.tables("payments").every((p) => !p.voidedAt)).toBe(true);
  });

  it("refuses when the Settlement starts between authorize and the write", async () => {
    const { tripId, paymentId } = await savedTwice();
    at("2027-01-13T03:00:00Z");
    const getRow = fake.db.getRow.bind(fake.db);
    let settlementReads = 0;
    vi.spyOn(fake.db, "getRow").mockImplementation(async (params) => {
      const read = getRow(params as never);
      if ((params as unknown as { tableId: string }).tableId === "settlements" && ++settlementReads === 1) {
        await read.catch(() => undefined);
        await startSettlement.execute(ton(), { tripId });
      }
      return read as never;
    });
    await expect(voidPayment.execute(prae(), { tripId, paymentId })).rejects.toBeInstanceOf(InvalidInputError);
    expect(fake.tables("payments").every((p) => !p.voidedAt)).toBe(true);
  });

  it("refuses a payment already voided, a Slip's payment, a waiting one and another Trip's", async () => {
    const { tripId, collectionId, paymentId } = await savedTwice();
    await voidPayment.execute(prae(), { tripId, paymentId });
    await expect(voidPayment.execute(prae(), { tripId, paymentId })).rejects.toBeInstanceOf(ForbiddenError);
    const base = { tripId, collectionId, memberId: memberIdOf("กาย"), amountSatang: 100_000, receivedDate: "2027-01-01" };
    fake.tables("payments").push({ ...base, $id: "slip1", status: "confirmed", via: "slip", slipId: "s1" });
    fake.tables("payments").push({ ...base, $id: "wait1", status: "waiting", via: "slip", slipId: "s2" });
    fake.tables("payments").push({ ...base, tripId: "other", $id: "other1", status: "confirmed", via: "manual" });
    for (const id of ["slip1", "wait1", "other1", "missing"]) {
      await expect(voidPayment.execute(prae(), { tripId, paymentId: id })).rejects.toBeInstanceOf(ForbiddenError);
    }
    expect(fake.tables("change_history").filter((c) => c.action === "payment_voided")).toHaveLength(1);
  });

  it("refuses a reason over 200 characters", async () => {
    const { tripId, paymentId } = await savedTwice();
    expect(await issuesOf(voidPayment.execute(prae(), { tripId, paymentId, reason: "ก".repeat(201) }))).toEqual([{ path: "reason", code: "too_big" }]);
  });
});

describe("getVoidPaymentFor", () => {
  it("gives the Money holder what the confirm sheet says", async () => {
    const { tripId, collectionId, paymentId } = await savedTwice();
    expect(await getVoidPaymentFor(prae(), tripId, paymentId)).toEqual({
      paymentId,
      memberName: "กาย",
      collectionId,
      collectionNumber: 1,
      satang: 100_000,
      method: "cash",
      receivedDate: "2027-01-01",
    });
  });

  it("is null for anyone else, a payment they can't void, and once the Settlement has started", async () => {
    const { tripId, paymentId } = await savedTwice();
    for (const ctx of [ton(), guy(), stranger(), as(null)]) expect(await getVoidPaymentFor(ctx, tripId, paymentId)).toBeNull();
    expect(await getVoidPaymentFor(prae(), tripId, "missing")).toBeNull();
    await voidPayment.execute(prae(), { tripId, paymentId });
    expect(await getVoidPaymentFor(prae(), tripId, paymentId)).toBeNull();
    const { realId } = { realId: fake.tables("payments").find((p) => !p.voidedAt)!.$id };
    at("2027-01-13T03:00:00Z");
    await startSettlement.execute(ton(), { tripId });
    expect(await getVoidPaymentFor(prae(), tripId, realId)).toBeNull();
  });

  it("canVoidPaymentsFor: true only for the Money holder of an open Trip before the Settlement", async () => {
    const { tripId } = await savedTwice();
    const { canVoidPaymentsFor } = await import("./payments");
    expect(await canVoidPaymentsFor(prae(), tripId)).toBe(true);
    expect(await canVoidPaymentsFor(ton(), tripId)).toBe(false);
    expect(await canVoidPaymentsFor(guy(), tripId)).toBe(false);
    at("2027-01-13T03:00:00Z");
    await startSettlement.execute(ton(), { tripId });
    expect(await canVoidPaymentsFor(prae(), tripId)).toBe(false);
  });
});
