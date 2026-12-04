import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeTablesDb } from "@/test/fake-tables-db";
import { advanceVersionOf, approveAdvance, recordAdvance, recordAdvanceRepayment, rejectAdvance, type AdvanceRow } from "./advances";
import { listBalancesFor } from "./balance";
import { createCollection } from "./collections";
import { joinTrip, markMemberLeft } from "./members";
import type { MutationContext } from "./mutation";
import { recordPayment } from "./payments";
import { recordPoolExpense } from "./pool-expenses";
import { acceptMoneyHolder, proposeMoneyHolder } from "./pool-wallets";
import { getSettlementPreviewFor } from "./settlement";
import { recordSideExpense } from "./side-expenses";
import { createTrip } from "./trips";

const TON = "U0123456789abcdef0123456789abcdef"; // Trip creator
const PRAE = "Ufedcba9876543210fedcba9876543210"; // Money holder
const GUY = "U11111111111111111111111111111111"; // a plain Member
const MINT = "U33333333333333333333333333333333"; // pays part, then leaves
const STRANGER = "U22222222222222222222222222222222";

let fake: ReturnType<typeof fakeTablesDb>;
const as = (actor: MutationContext["actor"]): MutationContext => ({ actor, db: fake.db });
const ton = () => as({ userId: TON, name: "ต้น" });
const prae = () => as({ userId: PRAE, name: "แพร" });
const guy = () => as({ userId: GUY, name: "Guy" });
const mint = () => as({ userId: MINT, name: "มิ้นท์" });
const stranger = () => as({ userId: STRANGER, name: "คนอื่น" });
const memberIdOf = (name: string) => fake.tables("members").find((m) => m.name === name)!.$id;
const at = (iso: string) => vi.setSystemTime(new Date(iso));

/** advanceVersionOf the Advance as it is now: what a screen opened just before the action would bind. */
function versionNow(expenseId: string) {
  const row = fake.tables("pool_expenses").find((r) => r.$id === expenseId)!;
  const shares = fake.tables("pool_expense_shares").filter((r) => r.expenseId === expenseId) as unknown as Parameters<typeof advanceVersionOf>[1];
  const repaid = fake.tables("advance_repayments").filter((r) => r.expenseId === expenseId) as unknown as Parameters<typeof advanceVersionOf>[2];
  return advanceVersionOf(row as unknown as AdvanceRow, shares, repaid);
}

/** An Advance for everyone, with the Receipt approval needs (SUC-21). */
async function advanceBy(ctx: MutationContext, tripId: string, title: string, amount: string) {
  const { expenseId } = await recordAdvance.execute(ctx, { tripId, title, amount, spentOn: "2027-01-11", categoryId: "transport", note: "", chargedTo: "all" });
  fake.tables("pool_expenses").find((e) => e.$id === expenseId)!.receiptFileId = `receipt-${expenseId}`;
  return expenseId;
}

/**
 * A Trip with every kind of money record. ต้น, แพร (Money holder), Guy, มิ้นท์; a ฿1,000 Collection.
 * - Paid: ต้น ฿200 (part), Guy ฿1,000, มิ้นท์ ฿500 (part). แพร's ฿1,000 Slip still waits.
 * - ฿1,200 ราเมน from the Pool wallet for all four.
 * - Guy's ฿400 Advance for all four, approved; ฿100 of it paid back early.
 * - Guy's ฿999 Advance waits; ต้น's ฿777 Advance was rejected.
 * - แพร's ฿200 Side expense for ต้น and herself.
 * - มิ้นท์ leaves (a Left member).
 */
async function everyRecordTrip() {
  at("2027-01-01T03:00:00Z");
  const { tripId } = await createTrip.execute(ton(), {
    details: { name: "ญี่ปุ่น", destination: "Tokyo", startDate: "2027-01-10", endDate: "2027-01-12" },
    look: { code: "HND", theme: { kind: "preset", id: "tomato" }, sticker: "tokyo_tower" },
    promptPayId: "0812345678",
  });
  const token = fake.tables("invites")[0]!.token as string;
  for (const ctx of [prae(), guy(), mint()]) await joinTrip.execute(ctx, { token });
  await proposeMoneyHolder.execute(ton(), { tripId, memberId: memberIdOf("แพร") });
  await acceptMoneyHolder.execute(prae(), { tripId, promptPayId: "0898765432" });
  const { collectionId } = await createCollection.execute(ton(), { tripId, name: "", amount: "1,000", dueDate: "2027-01-05" });
  at("2027-01-02T03:00:00Z");
  const pay = (name: string, amount: string) =>
    recordPayment.execute(prae(), { tripId, collectionId, memberId: memberIdOf(name), amount, receivedDate: "2027-01-02", method: "transfer" });
  await pay("ต้น", "200");
  await pay("Guy", "1,000");
  await pay("มิ้นท์", "500");
  fake.tables("payments").push({
    $id: "waiting1",
    $createdAt: "2027-01-02T04:00:00.000Z",
    tripId,
    collectionId,
    memberId: memberIdOf("แพร"),
    amountSatang: 100_000,
    status: "waiting",
    via: "slip",
  });

  at("2027-01-11T03:00:00Z");
  await recordPoolExpense.execute(prae(), { tripId, title: "ราเมน", amount: "1,200", spentOn: "2027-01-11", categoryId: "food", note: "", chargedTo: "all" });
  const taxi = await advanceBy(guy(), tripId, "ค่าแท็กซี่", "400");
  await approveAdvance.execute(ton(), { tripId, expenseId: taxi, version: versionNow(taxi) });
  await recordAdvanceRepayment.execute(prae(), { tripId, expenseId: taxi, amount: "100", paidOn: "2027-01-11", method: "transfer", version: versionNow(taxi) });
  await advanceBy(guy(), tripId, "รอ", "999");
  const rejected = await advanceBy(ton(), tripId, "ไม่ผ่าน", "777");
  await rejectAdvance.execute(prae(), { tripId, expenseId: rejected, reason: "ซ้ำ", version: versionNow(rejected) });
  await recordSideExpense.execute(prae(), {
    tripId,
    title: "กาแฟ",
    amount: "200",
    spentOn: "2027-01-11",
    categoryId: "food",
    note: "",
    chargedTo: "some",
    member: [memberIdOf("ต้น"), memberIdOf("แพร")],
  });
  await markMemberLeft.execute(ton(), { tripId, memberId: memberIdOf("มิ้นท์") });
  return { tripId };
}

beforeEach(() => {
  fake = fakeTablesDb();
  vi.useFakeTimers({ toFake: ["Date"] });
});
afterEach(() => vi.useRealTimers());

describe("getSettlementPreviewFor", () => {
  // Worked by hand from everyRecordTrip (satang):
  // ต้น   20,000 in − (30,000 + 10,000 + 10,000) shares                           = −30,000
  // แพร   10,000 for others − (30,000 + 10,000) shares                            = −30,000
  // Guy   100,000 in + 40,000 Advance − 10,000 paid back − (30,000 + 10,000)       =  90,000
  // มิ้นท์ 50,000 in − (30,000 + 10,000)                                           =  10,000
  // Pool wallet: 170,000 in − (120,000 ราเมน + 10,000 paid back) out              =  40,000
  // แพร holds the ฿400, so her position is −30,000 − 40,000 = −70,000. The greedy: แพร pays Guy
  // ฿700, ต้น pays Guy ฿200, ต้น pays มิ้นท์ ฿100.
  it("gives the transfers that clear every Balance, with names, for a Trip with every kind of record", async () => {
    const { tripId } = await everyRecordTrip();
    const preview = await getSettlementPreviewFor(guy(), tripId);
    const ref = (name: string) => ({ memberId: memberIdOf(name), displayName: name });
    expect(preview).toEqual({
      transfers: [
        { from: ref("แพร"), to: ref("Guy"), satang: 70_000 },
        { from: ref("ต้น"), to: ref("Guy"), satang: 20_000 },
        { from: ref("ต้น"), to: ref("มิ้นท์"), satang: 10_000 },
      ],
    });

    // Paid, the transfers bring every Balance to zero, the Money holder's after paying out the Pool wallet.
    const summary = (await listBalancesFor(guy(), tripId))!;
    const left = new Map([...summary.balances].map(([memberId, b]) => [memberId, b.balanceSatang ?? 0]));
    left.set(memberIdOf("แพร"), left.get(memberIdOf("แพร"))! - (summary.poolSatang - summary.shortfallSatang));
    for (const { from, to, satang } of preview!.transfers) {
      left.set(from.memberId, left.get(from.memberId)! + satang);
      left.set(to.memberId, left.get(to.memberId)! - satang);
    }
    expect([...left.values()]).toEqual([0, 0, 0, 0]);
  });

  it("leaves an Advance still waiting for approval out, until it is approved", async () => {
    const { tripId } = await everyRecordTrip();
    const before = await getSettlementPreviewFor(ton(), tripId);
    const waiting = fake.tables("pool_expenses").find((e) => e.title === "รอ")!.$id;
    expect(before!.transfers.reduce((sum, t) => sum + t.satang, 0)).toBe(100_000);

    await approveAdvance.execute(ton(), { tripId, expenseId: waiting, version: versionNow(waiting) });
    expect(await getSettlementPreviewFor(ton(), tripId)).not.toEqual(before);
  });

  it("is for the Trip's Members only, a Left member included; null for anyone else", async () => {
    const { tripId } = await everyRecordTrip();
    expect(await getSettlementPreviewFor(mint(), tripId)).not.toBeNull();
    expect(await getSettlementPreviewFor(stranger(), tripId)).toBeNull();
    expect(await getSettlementPreviewFor(as(null), tripId)).toBeNull();
    expect(await getSettlementPreviewFor(guy(), "not a row id!")).toBeNull();
  });
});
