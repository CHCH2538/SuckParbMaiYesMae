import { beforeEach, describe, expect, it } from "vitest";
import { at, bucket, fake, guy, issuesOf, memberIdOf, prae, resetSlipTrip, send, setup, slipDeps, slipImage, slipRow, ton } from "@/test/slip-trip";
import { recordPoolExpense } from "./pool-expenses";
import { getSettlementFor, markTransferReceived, startSettlement, type SettlementView } from "./settlement";
import { confirmSlip, rejectSlip } from "./slip-review";
import { receiveSlip, sendUnreadableSlip } from "./slips";

// SUC-56 M4: one bank transfer must not count both as a Settlement transfer and as a Slip's Payment.
// Once the Settlement has started, Slips are refused: new ones at send, waiting ones at confirm.
// ต้น's Trip "ญี่ปุ่น" (3–7 Apr 2027): แพร is the Money holder, กาย and มิ้นท์ Members; one ฿10,000 Collection.

beforeEach(resetSlipTrip);

const SETTLING = "2027-04-08T03:00:00.000Z";
const SETTLING_NOW = new Date(SETTLING);
const guySends = async (tripId: string, collectionId: string | null, ref: string | null) =>
  receiveSlip(fake.db, { tripId, collectionId, memberId: memberIdOf("กาย"), bytes: await slipImage(ref), now: SETTLING_NOW }, slipDeps());

/** setup(), plus a ฿1,000 Pool expense for everyone during the Trip, so every Member owes the Pool wallet. */
async function spentTrip() {
  const ids = await setup();
  at("2027-04-05T03:00:00.000Z");
  await recordPoolExpense.execute(prae(), { tripId: ids.tripId, title: "ราเมน", amount: "1,000", spentOn: "2027-04-05", categoryId: "food", note: "", chargedTo: "all" });
  at(SETTLING);
  return ids;
}

const viewOf = async (tripId: string) => (await getSettlementFor(guy(), tripId)) as SettlementView;

/** กาย pays his transfer by the Settlement QR and แพร marks it received. */
async function guyPaysHisTransfer(tripId: string) {
  const view = await viewOf(tripId);
  const mine = view.transfers.find((t) => t.from.kind === "member" && t.from.isMe)!;
  await markTransferReceived.execute(prae(), { tripId, transferId: mine.transferId, version: view.version });
  return mine.satang;
}

describe("Slips once the Settlement has started (SUC-56 M4)", () => {
  it("refuses a new Slip, with or without a Collection, from the app and the bot alike", async () => {
    const { tripId, collectionId } = await spentTrip();
    await startSettlement.execute(ton(), { tripId });

    expect(await issuesOf(guySends(tripId, null, "REF5600"))).toEqual([{ path: "slip", code: "settling" }]);
    expect(await issuesOf(guySends(tripId, collectionId, "REF5601"))).toEqual([{ path: "slip", code: "settling" }]);
    expect(await issuesOf(send(guy(), { tripId, collectionId, image: await slipImage("REF5602") }))).toEqual([{ path: "slip", code: "settling" }]);
    // Refused before the image is read or stored.
    expect(fake.tables("slips")).toHaveLength(0);
    expect(fake.tables("payments")).toHaveLength(0);
    expect(bucket.files.size).toBe(0);
  });

  it("refuses 'send anyway' for an unreadable draft kept from before it started", async () => {
    const { tripId } = await spentTrip();
    const draft = await guySends(tripId, null, null);
    expect(draft.outcome).toBe("unreadable");
    await startSettlement.execute(ton(), { tripId });

    const slipId = slipRow().$id;
    expect(await issuesOf(sendUnreadableSlip.execute(guy(), { tripId, collectionId: null, slipId }))).toEqual([{ path: "slip", code: "settling" }]);
    expect(slipRow().status).toBe("draft");
  });

  it("can't confirm a Slip that was waiting when it started, so a transfer received never reopens; it can still be rejected", async () => {
    const { tripId } = await spentTrip();
    await guySends(tripId, null, "REF5603");
    const slipId = slipRow().$id;
    await startSettlement.execute(ton(), { tripId });
    const paid = await guyPaysHisTransfer(tripId);

    const confirming = confirmSlip.execute(prae(), { tripId, slipId, amount: String(paid / 100), checkedBank: true });
    expect(await issuesOf(confirming)).toEqual([{ path: "amount", code: "settling" }]);
    expect(slipRow().status).toBe("waiting");
    expect(fake.tables("payments")).toHaveLength(0);
    // The bug: confirmed, the same ฿200 counted twice and opened a transfer back to กาย.
    expect((await viewOf(tripId)).transfers.filter((t) => t.to.kind === "member" && t.to.isMe)).toEqual([]);

    await rejectSlip.execute(prae(), { tripId, slipId, reason: "โอนตามรายการเคลียร์เงินแล้ว" });
    expect(slipRow().status).toBe("rejected");
  });

  it("can't confirm a waiting Collection Slip either: its Payment would count the same way", async () => {
    const { tripId, collectionId } = await spentTrip();
    await guySends(tripId, collectionId, "REF5604");
    const slipId = slipRow().$id;
    await startSettlement.execute(ton(), { tripId });

    expect(await issuesOf(confirmSlip.execute(prae(), { tripId, slipId, amount: "200" }))).toEqual([{ path: "amount", code: "settling" }]);
    expect(fake.tables("payments")).toEqual([expect.objectContaining({ status: "waiting" })]);
  });
});

describe("Slips before the Settlement starts are unchanged (SUC-56 M4)", () => {
  it("are sent and confirmed in the Pre-trip phase, the Trip phase, and the Settling phase until it starts", async () => {
    const { tripId, collectionId } = await setup();
    for (const [when, ref] of [
      ["2026-12-03T03:00:00.000Z", "REF5610"],
      ["2027-04-05T03:00:00.000Z", "REF5611"],
      [SETTLING, "REF5612"],
    ] as const) {
      at(when);
      const now = new Date(when);
      await receiveSlip(fake.db, { tripId, collectionId: null, memberId: memberIdOf("กาย"), bytes: await slipImage(ref), now }, slipDeps());
      expect(slipRow().status).toBe("waiting");
      await confirmSlip.execute(prae(), { tripId, slipId: slipRow().$id, amount: "100", checkedBank: true });
      expect(slipRow().status).toBe("confirmed");
    }
    await send(guy(), { tripId, collectionId, image: await slipImage("REF5613") });
    await confirmSlip.execute(prae(), { tripId, slipId: slipRow().$id, amount: "10,000" });
    expect(slipRow().status).toBe("confirmed");
  });
});
