import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeTablesDb } from "@/test/fake-tables-db";
import { getBalanceFor, listBalancesFor } from "./balance";
import { createCollection } from "./collections";
import { addNameOnlyMember, joinTrip } from "./members";
import type { MutationContext } from "./mutation";
import { recordPayment } from "./payments";
import { recordPoolExpense } from "./pool-expenses";
import { acceptMoneyHolder, proposeMoneyHolder } from "./pool-wallets";
import { getTripHomeFor } from "./trip-home";
import { createTrip } from "./trips";

const TON = "U0123456789abcdef0123456789abcdef"; // Trip creator
const PRAE = "Ufedcba9876543210fedcba9876543210"; // Money holder
const GUY = "U11111111111111111111111111111111"; // a plain Member
const STRANGER = "U22222222222222222222222222222222";

let fake = fakeTablesDb();
const as = (actor: MutationContext["actor"]): MutationContext => ({ actor, db: fake.db });
const ton = () => as({ userId: TON, name: "ต้น" });
const prae = () => as({ userId: PRAE, name: "แพร" });
const guy = () => as({ userId: GUY, name: "Guy" });
const stranger = () => as({ userId: STRANGER, name: "คนอื่น" });
const memberIdOf = (name: string) => fake.tables("members").find((m) => m.name === name)!.$id;
const at = (iso: string) => vi.setSystemTime(new Date(iso));

/**
 * ต้น's Trip: ต้น, แพร (Money holder), Guy, น้อง (name-only). Collection 1 is ฿3,000 each.
 * ต้น pays ฿3,000, Guy ฿1,000 (cash), แพร's ฿3,000 Slip waits. Then ฿1,000 of ราเมน for everyone
 * and ฿0.03 of ขนม for Guy and น้อง.
 */
async function newTrip() {
  at("2027-01-01T03:00:00Z");
  const { tripId } = await createTrip.execute(ton(), {
    details: { name: "ญี่ปุ่น", destination: "Tokyo", startDate: "2027-01-10", endDate: "2027-01-12" },
    look: { code: "HND", theme: { kind: "preset", id: "tomato" }, sticker: "tokyo_tower" },
    promptPayId: "0812345678",
  });
  const token = fake.tables("invites")[0]!.token as string;
  await joinTrip.execute(prae(), { token });
  await joinTrip.execute(guy(), { token });
  await addNameOnlyMember.execute(ton(), { tripId, name: "น้อง" });
  await proposeMoneyHolder.execute(ton(), { tripId, memberId: memberIdOf("แพร") });
  await acceptMoneyHolder.execute(prae(), { tripId, promptPayId: "0898765432" });
  const { collectionId } = await createCollection.execute(ton(), { tripId, name: "", amount: "3,000", dueDate: "2027-01-05" });
  at("2027-01-02T03:00:00Z");
  const { paymentId: tonPaid } = await recordPayment.execute(prae(), {
    tripId,
    collectionId,
    memberId: memberIdOf("ต้น"),
    amount: "3,000",
    receivedDate: "2027-01-02",
    method: "transfer",
  });
  await recordPayment.execute(prae(), { tripId, collectionId, memberId: memberIdOf("Guy"), amount: "1,000", receivedDate: "2027-01-02", method: "cash" });
  fake.tables("payments").push({
    $id: "waiting1",
    $createdAt: "2027-01-02T04:00:00.000Z",
    tripId,
    collectionId,
    memberId: memberIdOf("แพร"),
    amountSatang: 300_000,
    status: "waiting",
    via: "slip",
  });
  at("2027-01-03T03:00:00Z");
  const { expenseId: ramen } = await recordPoolExpense.execute(prae(), {
    tripId,
    title: "ราเมน",
    amount: "1,000",
    spentOn: "2027-01-03",
    categoryId: "food",
    note: "",
    chargedTo: "all",
  });
  at("2027-01-03T05:00:00Z");
  const { expenseId: snack } = await recordPoolExpense.execute(prae(), {
    tripId,
    title: "ขนม",
    amount: "0.03",
    spentOn: "2027-01-03",
    categoryId: "other",
    note: "",
    chargedTo: "some",
    member: [memberIdOf("น้อง"), memberIdOf("Guy")],
  });
  return { tripId, collectionId, tonPaid, ramen, snack };
}

beforeEach(() => {
  fake = fakeTablesDb();
  vi.useFakeTimers({ toFake: ["Date"] });
});
afterEach(() => vi.useRealTimers());

describe("getBalanceFor (S16 breakdown)", () => {
  it("is paid in minus shares, with every record behind it, newest first", async () => {
    const { tripId, collectionId, tonPaid, ramen, snack } = await newTrip();
    const guyId = memberIdOf("Guy");
    const view = (await getBalanceFor(ton(), tripId, guyId, "2027-01-04"))!;
    expect(view).toEqual(
      expect.objectContaining({
        member: { memberId: guyId, displayName: "Guy", isLeft: false },
        isViewer: false,
        // ฿1,000 in − (฿250 + 2 satang) = ฿749.98
        balanceSatang: 74_998,
        totals: { paidInSatang: 100_000, sharesSatang: 25_002 },
        phase: "pre-trip",
        moneyHolderName: "แพร",
      }),
    );
    expect(view.pendingSatang).toBeUndefined();
    expect(view.items.map((i) => i.kind)).toEqual(["poolExpenseShare", "poolExpenseShare", "collectionPayment"]);
    expect(view.items[0]).toEqual(
      expect.objectContaining({
        kind: "poolExpenseShare",
        satang: 2,
        expense: { expenseId: snack, title: "ขนม", satang: 3, shareCount: 2, categoryName: "อื่นๆ" },
      }),
    );
    expect(view.items[1]).toEqual(expect.objectContaining({ satang: 25_000, expense: expect.objectContaining({ expenseId: ramen, shareCount: 4 }) }));
    expect(view.items[2]).toEqual(
      expect.objectContaining({ kind: "collectionPayment", satang: 100_000, collection: { collectionId, collectionNumber: 1, name: "เก็บเงินรอบที่ 1" } }),
    );
    expect(view.items[2]!.itemId).not.toBe(tonPaid);
  });

  it("is the viewer's own screen for themselves, and shows their Slip still waiting", async () => {
    const { tripId } = await newTrip();
    const view = (await getBalanceFor(prae(), tripId, memberIdOf("แพร"), "2027-01-04"))!;
    expect(view.isViewer).toBe(true);
    expect(view.balanceSatang).toBe(-25_000);
    expect(view.pendingSatang).toBe(300_000);
  });

  it("is null for anyone who isn't a Member, and for a memberId that isn't one of this Trip's", async () => {
    const { tripId } = await newTrip();
    const guyId = memberIdOf("Guy");
    expect(await getBalanceFor(stranger(), tripId, guyId)).toBeNull();
    expect(await getBalanceFor(as(null), tripId, guyId)).toBeNull();
    expect(await getBalanceFor(guy(), tripId, "nope")).toBeNull();
    expect(await getBalanceFor(guy(), tripId, "../x")).toBeNull();
    // Guy's own Trip: his Member row there is not a Member of ต้น's Trip.
    const other = await createTrip.execute(guy(), {
      details: { name: "อื่น", destination: "Bangkok", startDate: "2027-04-03", endDate: "2027-04-07" },
      look: { code: "BKK", theme: { kind: "preset", id: "tomato" }, sticker: "tokyo_tower" },
      promptPayId: "0811111111",
    });
    const guyElsewhere = fake.tables("members").find((m) => m.tripId === other.tripId)!.$id;
    expect(await getBalanceFor(ton(), tripId, guyElsewhere)).toBeNull();
    expect(await getBalanceFor(ton(), other.tripId, guyId)).toBeNull();
  });
});

describe("a confirmed payment with no Collection (a Slip sent in chat while none was open)", () => {
  async function withChatSlip() {
    const trip = await newTrip();
    fake.tables("payments").push({
      $id: "chatpay1",
      $createdAt: "2027-01-04T02:00:00.000Z",
      tripId: trip.tripId,
      collectionId: null,
      memberId: memberIdOf("Guy"),
      amountSatang: 50_000,
      status: "confirmed",
      via: "slip",
      receivedDate: "2027-01-04",
      confirmedAt: "2027-01-04T03:00:00.000Z",
      slipId: "slip1",
    });
    return trip;
  }

  it("is listed and counts in the figures", async () => {
    const { tripId } = await withChatSlip();
    const view = (await getBalanceFor(guy(), tripId, memberIdOf("Guy")))!;
    expect(view.items[0]).toEqual({
      kind: "poolPayment",
      itemId: "chatpay1",
      at: "2027-01-04T03:00:00.000Z",
      satang: 50_000,
      receivedDate: "2027-01-04",
      via: "slip",
      slipId: "slip1",
    });
    expect(view.totals.paidInSatang).toBe(150_000);
  });

  it("links its Slip only for whoever may see the Slip: the sender, the Money holder and the Trip creator", async () => {
    const { tripId } = await withChatSlip();
    const guyId = memberIdOf("Guy");
    const slipOf = async (ctx: MutationContext) => (await getBalanceFor(ctx, tripId, guyId))!.items.find((i) => i.kind === "poolPayment");
    expect(await slipOf(guy())).toMatchObject({ slipId: "slip1" });
    expect(await slipOf(prae())).toMatchObject({ slipId: "slip1" });
    expect(await slipOf(ton())).toMatchObject({ slipId: "slip1" });
    await joinTrip.execute(stranger(), { token: fake.tables("invites")[0]!.token as string });
    expect(await slipOf(stranger())).toMatchObject({ slipId: null });
  });
});

describe("listBalancesFor (S16 summary)", () => {
  it("gives every Member of this Trip their Balance; together they are what the Pool wallet holds", async () => {
    const { tripId } = await newTrip();
    const summary = (await listBalancesFor(guy(), tripId))!;
    expect(summary.balances).toEqual(
      new Map([
        [memberIdOf("ต้น"), { balanceSatang: 275_000, hasShares: true }],
        [memberIdOf("แพร"), { balanceSatang: -25_000, hasShares: true }],
        [memberIdOf("Guy"), { balanceSatang: 74_998, hasShares: true }],
        [memberIdOf("น้อง"), { balanceSatang: -25_001, hasShares: true }],
      ]),
    );
    // ฿4,000 in, ฿1,000.03 out: ฿2,999.97 in the Pool wallet.
    expect(summary).toEqual(expect.objectContaining({ poolSatang: 299_997, shortfallSatang: 0 }));
    const total = [...summary.balances.values()].reduce((sum, b) => sum + b.balanceSatang!, 0);
    expect(total).toBe(summary.poolSatang - summary.shortfallSatang);
  });

  it("says nothing is recorded for a Member with no money yet, and is null for non-Members", async () => {
    const { tripId } = await newTrip();
    const token = fake.tables("invites")[0]!.token as string;
    const MINT = "U33333333333333333333333333333333";
    await joinTrip.execute(as({ userId: MINT, name: "มิ้นท์" }), { token });
    const summary = (await listBalancesFor(guy(), tripId))!;
    expect(summary.balances.get(memberIdOf("มิ้นท์"))).toEqual({ balanceSatang: null, hasShares: false });
    expect(await listBalancesFor(stranger(), tripId)).toBeNull();
  });
});

describe("the Trip home's Balance", () => {
  it("uses the same calculation, and gives the bot's 1:1 card figures once the Trip has a Pool expense", async () => {
    const { tripId } = await newTrip();
    const home = (await getTripHomeFor(guy(), tripId, "2027-01-04"))!;
    expect(home.myBalance).toEqual({ satang: 74_998, hasShares: true });
    expect(home.balance).toEqual({
      satang: 74_998,
      asOf: "2027-01-04",
      paidInSatang: 100_000,
      advancesSatang: 0,
      shareSatang: 25_002,
      settlementSatang: 0,
      settledOn: null,
    });
  });

  it("before any expense: the home shows what was paid in, the bot its pre-Balance reply", async () => {
    at("2027-01-01T03:00:00Z");
    const { tripId } = await createTrip.execute(ton(), {
      details: { name: "ญี่ปุ่น", destination: "Tokyo", startDate: "2027-01-10", endDate: "2027-01-12" },
      look: { code: "HND", theme: { kind: "preset", id: "tomato" }, sticker: "tokyo_tower" },
      promptPayId: "0812345678",
    });
    const home = (await getTripHomeFor(ton(), tripId, "2027-01-02"))!;
    expect(home.myBalance).toEqual({ satang: 0, hasShares: false });
    expect(home.balance).toBeNull();
  });
});
