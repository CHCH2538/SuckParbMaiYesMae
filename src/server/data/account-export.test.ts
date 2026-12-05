import { beforeEach, describe, expect, it } from "vitest";
import { as, fake, GUY, guy, memberIdOf, MINT, mint, PRAE, prae, resetSlipTrip, setup, TON, ton } from "@/test/slip-trip";
import { getMyDataFor } from "./account-export";
import { setMyPromptPay } from "./account-promptpay";
import { recordAdvance } from "./advances";
import { recordPayment } from "./payments";
import { recordPoolExpense } from "./pool-expenses";
import { recordSideExpense } from "./side-expenses";

// SUC-54 download my data. ต้น created the Trip, แพร holds the money (PromptPay 0898765432), กาย and
// มิ้นท์ are Members, น้อง is name-only; one ฿10,000 Collection.

beforeEach(() => resetSlipTrip());

/** กาย paid ฿4,000 and มิ้นท์ ฿6,000 (both recorded by แพร); มิ้นท์ also has her own PromptPay. */
async function someMoney() {
  const ids = await setup();
  await recordPayment.execute(prae(), { ...ids, memberId: memberIdOf("กาย"), amount: "4,000", receivedDate: "2026-12-02", method: "cash" });
  await recordPayment.execute(prae(), { ...ids, memberId: memberIdOf("มิ้นท์"), amount: "6,000", receivedDate: "2026-12-02", method: "transfer", note: "ของมิ้นท์" });
  await setMyPromptPay.execute(mint(), { promptPayId: "0833333333" });
  await setMyPromptPay.execute(guy(), { promptPayId: "0811111111" });
  return ids;
}

describe("getMyDataFor", () => {
  it("is for the signed-in person only", async () => {
    expect(await getMyDataFor(as(null))).toBeNull();
  });

  it("holds their profile, the Trips they are in and what was recorded for them", async () => {
    const { tripId } = await someMoney();
    const data = (await getMyDataFor(guy()))!;

    expect(data.profile).toEqual({ lineUserId: GUY, name: "กาย", promptPayId: "0811111111" });
    expect(data.trips).toEqual([
      expect.objectContaining({
        id: tripId,
        name: "ญี่ปุ่น",
        me: expect.objectContaining({ memberId: memberIdOf("กาย"), name: "กาย", isTripCreator: false, isMoneyHolder: false, leftAt: null }),
        payments: [expect.objectContaining({ amountSatang: 400_000, status: "confirmed", paidByMe: true, recordedByMe: false })],
      }),
    ]);
  });

  it("holds the records they made: payments they recorded, Pool expenses, Advances, Side expenses", async () => {
    const { tripId } = await someMoney();
    await recordPoolExpense.execute(prae(), { tripId, title: "ข้าว", amount: "900", spentOn: "2026-12-03", categoryId: "food", chargedTo: "all" });
    await recordAdvance.execute(guy(), { tripId, title: "แท็กซี่", amount: "300", spentOn: "2026-12-03", categoryId: "transport", chargedTo: "all" });
    await recordSideExpense.execute(guy(), { tripId, title: "ขนม", amount: "120", spentOn: "2026-12-03", categoryId: "food", chargedTo: "all" });

    const holder = (await getMyDataFor(prae()))!.trips[0]!;
    expect(holder.me.isMoneyHolder).toBe(true);
    expect(holder.receivingPromptPayId).toBe("0898765432");
    expect(holder.payments.map((p) => [p.amountSatang, p.paidByMe, p.recordedByMe])).toEqual([
      [400_000, false, true],
      [600_000, false, true],
    ]);
    expect(holder.poolExpenses).toEqual([expect.objectContaining({ title: "ข้าว", amountSatang: 90_000 })]);

    const member = (await getMyDataFor(guy()))!.trips[0]!;
    expect(member.poolExpenses).toEqual([]);
    expect(member.advances).toEqual([expect.objectContaining({ title: "แท็กซี่", amountSatang: 30_000, status: "pending" })]);
    expect(member.sideExpenses).toEqual([expect.objectContaining({ title: "ขนม", amountSatang: 12_000 })]);
  });

  it("lists the Slips they sent, without the bank transfer's key or who decided", async () => {
    const { tripId, collectionId } = await setup();
    const guyId = memberIdOf("กาย");
    fake.tables("slips").push(
      { $id: "s1", $createdAt: "2026-12-03T03:00:00.000Z", tripId, collectionId, memberId: guyId, status: "rejected", qrStatus: "ok", qrKey: "abc", holderMemberId: memberIdOf("แพร"), decidedByName: "แพร", rejectReason: "ยอดไม่ตรง" },
      { $id: "s2", tripId, collectionId, memberId: memberIdOf("มิ้นท์"), status: "waiting", qrStatus: "ok", qrKey: "def" },
    );
    const slips = (await getMyDataFor(guy()))!.trips[0]!.slips;
    expect(slips).toEqual([expect.objectContaining({ id: "s1", status: "rejected", rejectReason: "ยอดไม่ตรง" })]);
    expect(JSON.stringify(slips)).not.toMatch(/abc|แพร|holderMemberId/);
  });

  it("never holds another person's private fields", async () => {
    await someMoney();
    const text = JSON.stringify(await getMyDataFor(guy()));

    for (const other of [TON, PRAE, MINT]) expect(text).not.toContain(other); // LINE user IDs
    expect(text).not.toContain("0833333333"); // มิ้นท์'s own PromptPay
    expect(text).not.toContain("0898765432"); // the Money holder's receiving PromptPay
    expect(text).not.toContain("600000"); // มิ้นท์'s payment
    expect(text).not.toContain("ของมิ้นท์"); // its note
    for (const name of ["แพร", "มิ้นท์", "ต้น", "น้อง"]) expect(text).not.toContain(name);
    expect(text).not.toMatch(/balance/i);
  });

  it("covers a Trip they left and a Closed one", async () => {
    const { tripId } = await someMoney();
    fake.tables("members").find((m) => m.userId === GUY)!.leftAt = "2026-12-04T00:00:00.000Z";
    fake.tables("trips")[0]!.closedAt = "2027-05-01T00:00:00.000Z";
    const trip = (await getMyDataFor(guy()))!.trips[0]!;
    expect(trip).toEqual(expect.objectContaining({ id: tripId, closed: true, me: expect.objectContaining({ leftAt: "2026-12-04T00:00:00.000Z" }) }));
    expect(trip.payments).toHaveLength(1);
    expect((await getMyDataFor(ton()))!.trips[0]!.me.isTripCreator).toBe(true);
  });
});
