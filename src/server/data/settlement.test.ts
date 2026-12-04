import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeTablesDb } from "@/test/fake-tables-db";
import { advanceVersionOf, approveAdvance, recordAdvance, recordAdvanceRepayment, rejectAdvance, type AdvanceRow } from "./advances";
import { listBalancesFor } from "./balance";
import { createCollection } from "./collections";
import { promptPayPayload } from "@/domain/promptpay-qr";
import { bringBackMember, joinTrip, markMemberLeft } from "./members";
import { ForbiddenError, InvalidInputError, type MutationContext } from "./mutation";
import { recordPayment } from "./payments";
import { recordPoolExpense } from "./pool-expenses";
import { acceptMoneyHolder, proposeMoneyHolder } from "./pool-wallets";
import { getSettlementFor, markTransferReceived, startSettlement, type SettlementView } from "./settlement";
import { recordSideExpense } from "./side-expenses";
import { archiveTrip } from "./trip-lifecycle";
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

const ref = (name: string) => ({ memberId: memberIdOf(name), displayName: name });

/**
 * The database, but in the first `misses` passes of reads the Pool expense shares lose a row: a write
 * landing between the reads. A pass ends with its one read of settlement_transfers.
 */
function racing(misses: number): MutationContext["db"] {
  let passes = 0;
  return new Proxy(fake.db, {
    get(target, prop, receiver) {
      if (prop !== "listRows") return Reflect.get(target, prop, receiver);
      return async (args: { tableId: string }) => {
        if (args.tableId === "settlement_transfers") passes += 1;
        const lose = args.tableId === "pool_expense_shares" && passes < misses;
        const result = await (target.listRows as (a: unknown) => Promise<{ rows: unknown[] }>)(args);
        return lose ? { ...result, rows: result.rows.slice(1) } : result;
      };
    },
  });
}

describe("getSettlementFor", () => {
  // Worked by hand from everyRecordTrip (satang):
  // ต้น   20,000 in − (30,000 + 10,000 + 10,000) shares                           = −30,000
  // แพร   10,000 for others − (30,000 + 10,000) shares                            = −30,000
  // Guy   100,000 in + 40,000 Advance − 10,000 paid back − (30,000 + 10,000)       =  90,000
  // มิ้นท์ 50,000 in − (30,000 + 10,000)                                           =  10,000
  // Pool wallet: 170,000 in − (120,000 ราเมน + 10,000 paid back) out              =  40,000
  // แพร holds the ฿400, so her position is −30,000 − 40,000 = −70,000. The greedy: แพร pays Guy
  // ฿700, ต้น pays Guy ฿200, ต้น pays มิ้นท์ ฿100.
  it("before it starts: the transfers that clear every Balance, with names, for a Trip with every kind of record", async () => {
    const { tripId } = await everyRecordTrip();
    const view = await getSettlementFor(guy(), tripId);
    expect(view).toEqual({
      started: false,
      startedAt: null,
      settled: false,
      settledAt: null,
      version: expect.stringMatching(/^[0-9a-f]{16}$/),
      remaining: [
        { from: ref("แพร"), to: ref("Guy"), satang: 70_000 },
        { from: ref("ต้น"), to: ref("Guy"), satang: 20_000 },
        { from: ref("ต้น"), to: ref("มิ้นท์"), satang: 10_000 },
      ],
      completed: [],
    });

    // Paid, the transfers bring every Balance to zero, the Money holder's after paying out the Pool wallet.
    const summary = (await listBalancesFor(guy(), tripId))!;
    const left = new Map([...summary.balances].map(([memberId, b]) => [memberId, b.balanceSatang ?? 0]));
    left.set(memberIdOf("แพร"), left.get(memberIdOf("แพร"))! - (summary.poolSatang - summary.shortfallSatang));
    for (const { from, to, satang } of (view as SettlementView).remaining) {
      left.set(from.memberId, left.get(from.memberId)! + satang);
      left.set(to.memberId, left.get(to.memberId)! - satang);
    }
    expect([...left.values()]).toEqual([0, 0, 0, 0]);
  });

  it("leaves an Advance still waiting for approval out, until it is approved", async () => {
    const { tripId } = await everyRecordTrip();
    const before = (await getSettlementFor(ton(), tripId)) as SettlementView;
    const waiting = fake.tables("pool_expenses").find((e) => e.title === "รอ")!.$id;
    expect(before.remaining.reduce((sum, t) => sum + t.satang, 0)).toBe(100_000);

    await approveAdvance.execute(ton(), { tripId, expenseId: waiting, version: versionNow(waiting) });
    const after = (await getSettlementFor(ton(), tripId)) as SettlementView;
    expect(after.remaining).not.toEqual(before.remaining);
    expect(after.version).not.toBe(before.version);
  });

  it("is for the Trip's Members only, a Left member included; null for anyone else", async () => {
    const { tripId } = await everyRecordTrip();
    expect(await getSettlementFor(mint(), tripId)).not.toBeNull();
    expect(await getSettlementFor(stranger(), tripId)).toBeNull();
    expect(await getSettlementFor(as(null), tripId)).toBeNull();
    expect(await getSettlementFor(guy(), "not a row id!")).toBeNull();
  });

  it("reads again once when the records changed between its reads, and logs only the Trip ID", async () => {
    const { tripId } = await everyRecordTrip();
    const steady = await getSettlementFor(guy(), tripId);
    const errors = vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect(await getSettlementFor({ actor: guy().actor, db: racing(1) }, tripId)).toEqual(steady);
    expect(errors.mock.calls).toEqual([[`Settlement reads disagreed: trip=${tripId}`]]);
    errors.mockRestore();
  });

  it("asks to try again when the second read disagrees too, logging no amount", async () => {
    const { tripId } = await everyRecordTrip();
    const errors = vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect(await getSettlementFor({ actor: guy().actor, db: racing(2) }, tripId)).toEqual({ tryAgain: true });
    expect(errors.mock.calls).toEqual([[`Settlement reads disagreed: trip=${tripId}`], [`Settlement reads disagreed: trip=${tripId}`]]);
    errors.mockRestore();
  });
});

/** The day after the Trip ends (12 Jan): the Settling phase. */
const settling = () => at("2027-01-13T03:00:00Z");
const rowsOf = (table: string, tripId: string) => fake.tables(table).filter((r) => r.tripId === tripId);
const actions = (tripId: string) => rowsOf("change_history", tripId).map((r) => r.action as string);
const viewOf = async (ctx: MutationContext, tripId: string) => (await getSettlementFor(ctx, tripId)) as SettlementView;

describe("startSettlement", () => {
  it("is refused before the Settling phase, to a plain Member, a Left member or anyone else, and on an archived Trip", async () => {
    const { tripId } = await everyRecordTrip();
    await expect(startSettlement.execute(ton(), { tripId })).rejects.toBeInstanceOf(ForbiddenError);
    settling();
    for (const ctx of [guy(), mint(), stranger(), as(null)]) {
      await expect(startSettlement.execute(ctx, { tripId })).rejects.toBeInstanceOf(ForbiddenError);
    }
    await archiveTrip.execute(ton(), { tripId });
    await expect(startSettlement.execute(ton(), { tripId })).rejects.toBeInstanceOf(ForbiddenError);
    expect(rowsOf("settlements", tripId)).toEqual([]);
  });

  it("starts once, by the Trip creator or the Money holder, with a Change history row; starting again does nothing", async () => {
    const { tripId } = await everyRecordTrip();
    settling();
    expect(await startSettlement.execute(prae(), { tripId })).toEqual({ alreadyStarted: false });
    expect(await startSettlement.execute(ton(), { tripId })).toEqual({ alreadyStarted: true });
    expect(rowsOf("settlements", tripId)).toEqual([
      expect.objectContaining({ $id: tripId, startedAt: "2027-01-13T03:00:00.000Z", startedByMemberId: memberIdOf("แพร"), settledAt: null }),
    ]);
    expect(actions(tripId).filter((a) => a.startsWith("settlement_"))).toEqual(["settlement_started"]);
    expect(await viewOf(guy(), tripId)).toEqual(expect.objectContaining({ started: true, startedAt: "2027-01-13T03:00:00.000Z", settled: false }));
  });

  it("two starts at once leave one Settlement", async () => {
    const { tripId } = await everyRecordTrip();
    settling();
    const results = await Promise.all([startSettlement.execute(ton(), { tripId }), startSettlement.execute(prae(), { tripId })]);
    expect(results.map((r) => r.alreadyStarted).toSorted()).toEqual([false, true]);
    expect(rowsOf("settlements", tripId)).toHaveLength(1);
    expect(actions(tripId).filter((a) => a === "settlement_started")).toHaveLength(1);
  });

  it("checks again, just before writing, that the actor still runs the Trip's money", async () => {
    const { tripId } = await everyRecordTrip();
    settling();
    // แพร is the Money holder when authorize reads it, and Guy is by the time run reads it.
    let walletReads = 0;
    const db = new Proxy(fake.db, {
      get(target, prop, receiver) {
        if (prop !== "listRows") return Reflect.get(target, prop, receiver);
        return async (args: { tableId: string }) => {
          const result = await (target.listRows as (a: unknown) => Promise<unknown>)(args);
          if (args.tableId === "pool_wallets" && ++walletReads === 1) fake.tables("pool_wallets")[0]!.moneyHolderMemberId = memberIdOf("Guy");
          return result;
        };
      },
    });
    await expect(startSettlement.execute({ actor: prae().actor, db }, { tripId })).rejects.toBeInstanceOf(ForbiddenError);
    expect(rowsOf("settlements", tripId)).toEqual([]);
  });

  it("is settled at once when nobody owes anything", async () => {
    at("2027-01-01T03:00:00Z");
    const { tripId } = await createTrip.execute(ton(), {
      details: { name: "ญี่ปุ่น", destination: "Tokyo", startDate: "2027-01-10", endDate: "2027-01-12" },
      look: { code: "HND", theme: { kind: "preset", id: "tomato" }, sticker: "tokyo_tower" },
      promptPayId: "0812345678",
    });
    settling();
    await startSettlement.execute(ton(), { tripId });
    expect(rowsOf("settlements", tripId)[0]).toEqual(expect.objectContaining({ settledAt: "2027-01-13T03:00:00.000Z" }));
    expect(actions(tripId).filter((a) => a.startsWith("settlement_"))).toEqual(["settlement_started", "settlement_settled"]);
    expect(await viewOf(ton(), tripId)).toEqual(expect.objectContaining({ started: true, settled: true, remaining: [] }));
  });

  it("asks to try again when its reads disagree twice, and writes nothing", async () => {
    const { tripId } = await everyRecordTrip();
    settling();
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const error = await startSettlement.execute({ actor: ton().actor, db: racing(2) }, { tripId }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(InvalidInputError);
    expect((error as InvalidInputError).issues).toEqual([{ path: "settlement", code: "try_again" }]);
    expect(rowsOf("settlements", tripId)).toEqual([]);
    vi.mocked(console.error).mockRestore();
  });
});

describe("the receiver's PromptPay in the Settlement", () => {
  /** SUC-38's stored PromptPay IDs stand in here: Guy has one, มิ้นท์ has none. */
  const promptPayIdOf = async (_db: unknown, _tripId: string, memberId: string) => (memberId === memberIdOf("Guy") ? "0812345678" : null);
  const GUY_ID = { kind: "phone", value: "0812345678" } as const;

  it("goes only to the payer of a transfer, only once started, and only to a receiver who has one", async () => {
    const { tripId } = await everyRecordTrip();
    settling();
    const before = (await getSettlementFor(ton(), tripId, { promptPayIdOf })) as SettlementView;
    expect(before.remaining.filter((t) => "receiverPromptPay" in t)).toEqual([]);

    await startSettlement.execute(ton(), { tripId });
    const tons = (await getSettlementFor(ton(), tripId, { promptPayIdOf })) as SettlementView;
    expect(tons.remaining).toEqual([
      { from: ref("แพร"), to: ref("Guy"), satang: 70_000 },
      // The QR carries the transfer's amount, so the bank app fills it in.
      { from: ref("ต้น"), to: ref("Guy"), satang: 20_000, receiverPromptPay: { kind: "phone", masked: "xxx-xxx-5678", payload: promptPayPayload(GUY_ID, 20_000) } },
      { from: ref("ต้น"), to: ref("มิ้นท์"), satang: 10_000 },
    ]);
    const praes = (await getSettlementFor(prae(), tripId, { promptPayIdOf })) as SettlementView;
    expect(praes.remaining[0]).toEqual({ from: ref("แพร"), to: ref("Guy"), satang: 70_000, receiverPromptPay: expect.objectContaining({ masked: "xxx-xxx-5678" }) });
    // The receiver, and anyone else, never sees it.
    for (const ctx of [guy(), mint()]) {
      const view = (await getSettlementFor(ctx, tripId, { promptPayIdOf })) as SettlementView;
      expect(view.remaining.filter((t) => "receiverPromptPay" in t)).toEqual([]);
    }
  });

  it("is never given outside the Settling phase", async () => {
    const { tripId } = await everyRecordTrip();
    settling();
    await startSettlement.execute(ton(), { tripId });
    const view = (await getSettlementFor(ton(), tripId, { today: "2027-01-12", promptPayIdOf })) as SettlementView;
    expect(view.remaining.filter((t) => "receiverPromptPay" in t)).toEqual([]);
  });

  it("is not given until SUC-38 stores Members' PromptPay IDs (the default hook has none)", async () => {
    const { tripId } = await everyRecordTrip();
    settling();
    await startSettlement.execute(ton(), { tripId });
    const view = await viewOf(ton(), tripId);
    expect(view.remaining.filter((t) => "receiverPromptPay" in t)).toEqual([]);
  });
});

