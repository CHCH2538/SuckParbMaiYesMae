import { beforeEach, describe, expect, it, vi } from "vitest";
import { at, fake, guy, memberIdOf, prae, resetSlipTrip, send, setup, slipImage, ton } from "@/test/slip-trip";
import { recordPoolExpense } from "./pool-expenses";
import { startSettlement } from "./settlement";
import { listSlipsToReviewFor } from "./slip-review";

// SUC-56 S14: the queue says which Slips can no longer be confirmed, so the screen can hide the button.
// The rules themselves stay in confirmSlip.

beforeEach(resetSlipTrip);

async function waitingSlip(ref: string) {
  const ids = await setup();
  await send(guy(), { ...ids, image: await slipImage(ref) });
  return ids;
}

const firstSlip = async (tripId: string) => (await listSlipsToReviewFor(prae(), tripId))!.slips[0];

describe("blocked Slips in the S14 queue (SUC-56)", () => {
  it("flags neither for a Slip from a Member, before any Settlement", async () => {
    const { tripId } = await waitingSlip("REF5700");
    expect(await firstSlip(tripId)).toMatchObject({ memberName: "กาย", isFromRemovedMember: false, settlingBlocked: false });
  });

  it("flags a Slip whose sender is no longer a Member, from the Member list and not from the name", async () => {
    const { tripId } = await waitingSlip("REF5701");
    await fake.db.deleteRow({ databaseId: "tp", tableId: "members", rowId: memberIdOf("กาย") });
    expect(await firstSlip(tripId)).toMatchObject({ isFromRemovedMember: true, settlingBlocked: false });
  });

  it("does not flag a Member just because their name is empty", async () => {
    const { tripId } = await waitingSlip("REF5702");
    await fake.db.updateRow({ databaseId: "tp", tableId: "members", rowId: memberIdOf("กาย"), data: { name: "" } });
    expect(await firstSlip(tripId)).toMatchObject({ memberName: "", isFromRemovedMember: false });
  });

  it("flags every waiting Slip once the Settlement has started, with one Settlement read", async () => {
    const ids = await waitingSlip("REF5703");
    at("2027-04-05T03:00:00.000Z");
    await recordPoolExpense.execute(prae(), { tripId: ids.tripId, title: "ราเมน", amount: "1,000", spentOn: "2027-04-05", categoryId: "food", note: "", chargedTo: "all" });
    at("2027-04-08T03:00:00.000Z");
    await startSettlement.execute(ton(), { tripId: ids.tripId });

    const spy = vi.spyOn(fake.db, "getRow");
    const queue = (await listSlipsToReviewFor(prae(), ids.tripId))!;
    expect(queue.slips.length).toBeGreaterThan(0);
    expect(queue.slips.every((s) => s.settlingBlocked)).toBe(true);
    const settlementReads = spy.mock.calls.filter(([p]) => (p as unknown as { tableId: string }).tableId === "settlements");
    expect(settlementReads).toHaveLength(1);
  });
});
