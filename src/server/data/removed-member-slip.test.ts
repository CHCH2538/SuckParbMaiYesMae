import { beforeEach, describe, expect, it, vi } from "vitest";
import { fake, guy, issuesOf, memberIdOf, prae, resetSlipTrip, send, setup, slipImage, slipRow, ton } from "@/test/slip-trip";
import { removeMember } from "./members";
import { ForbiddenError } from "./mutation";
import { hasMoneyRecorded } from "./payments";
import { confirmSlip, rejectSlip } from "./slip-review";

// SUC-56 M3: a Slip must never become a payment for a Member who is no longer in the Trip.

beforeEach(resetSlipTrip);

describe("removing a Member who has a Slip (SUC-56 M3)", () => {
  it("is refused while a Slip with no Collection (so no waiting payment) waits for the Money holder", async () => {
    const ids = await setup();
    await fake.db.createRow({
      databaseId: "tp",
      tableId: "slips",
      rowId: "slip-no-collection",
      data: { tripId: ids.tripId, collectionId: null, memberId: memberIdOf("กาย"), status: "waiting", qrStatus: "ok", holderMemberId: memberIdOf("แพร"), holderChanged: false, paymentId: null },
    });
    expect(fake.tables("payments")).toEqual([]);

    await expect(removeMember.execute(ton(), { tripId: ids.tripId, memberId: memberIdOf("กาย") })).rejects.toBeInstanceOf(ForbiddenError);
    expect(fake.tables("members").some((m) => m.name === "กาย")).toBe(true);
  });

  it("is refused for a draft Slip (QR unreadable, not sent yet)", async () => {
    const ids = await setup();
    await send(guy(), { ...ids, image: await slipImage(null) });
    expect(slipRow()).toMatchObject({ status: "draft" });

    expect(await hasMoneyRecorded(fake.db, ids.tripId, memberIdOf("กาย"))).toBe(true);
    await expect(removeMember.execute(ton(), { tripId: ids.tripId, memberId: memberIdOf("กาย") })).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("is allowed again once the Slip is rejected, and a Member with no Slip is still removable", async () => {
    const ids = await setup();
    await send(guy(), { ...ids, image: await slipImage("REF0301") });
    await rejectSlip.execute(prae(), { tripId: ids.tripId, slipId: slipRow().$id, reason: "ไม่เห็นเงินเข้า" });

    expect(await hasMoneyRecorded(fake.db, ids.tripId, memberIdOf("กาย"))).toBe(false);
    await removeMember.execute(ton(), { tripId: ids.tripId, memberId: memberIdOf("กาย") });
    await removeMember.execute(ton(), { tripId: ids.tripId, memberId: memberIdOf("น้อง") });
    expect(fake.tables("members").map((m) => m.name)).not.toContain("กาย");
  });

  it("does not count another Member's Slip", async () => {
    const ids = await setup();
    await send(guy(), { ...ids, image: await slipImage("REF0302") });
    expect(await hasMoneyRecorded(fake.db, ids.tripId, memberIdOf("มิ้นท์"))).toBe(false);
  });

  it("re-checks in run: a Slip that arrives between authorize and the delete stops the removal", async () => {
    const ids = await setup();
    const listRows = fake.db.listRows.bind(fake.db);
    let slipReads = 0;
    vi.spyOn(fake.db, "listRows").mockImplementation(async (params) => {
      const result = await listRows(params as never);
      // authorize has read no waiting Slip; the Slip is sent before run reads again.
      if ((params as unknown as { tableId: string }).tableId === "slips" && ++slipReads === 1) {
        vi.mocked(fake.db.listRows).mockImplementation(listRows as never);
        await send(guy(), { ...ids, image: await slipImage("REF0303") });
      }
      return result as never;
    });
    await expect(removeMember.execute(ton(), { tripId: ids.tripId, memberId: memberIdOf("กาย") })).rejects.toBeInstanceOf(ForbiddenError);
    expect(fake.tables("members").some((m) => m.name === "กาย")).toBe(true);
    expect(fake.tables("slips")).toHaveLength(1);
  });
});

describe("deciding the Slip of a Member who is gone (SUC-56 M3)", () => {
  async function waitingThenRemoved() {
    const ids = await setup();
    await send(guy(), { ...ids, image: await slipImage("REF0310") });
    const slipId = slipRow().$id;
    // Removed some other way (an older Slip, or a race): the row is gone.
    await fake.db.deleteRow({ databaseId: "tp", tableId: "members", rowId: memberIdOf("กาย") });
    return { ...ids, slipId };
  }

  it("refuses to confirm, with its own issue code, and records no payment", async () => {
    const { tripId, slipId } = await waitingThenRemoved();
    expect(await issuesOf(confirmSlip.execute(prae(), { tripId, slipId, amount: "10,000" }))).toEqual([{ path: "amount", code: "member_removed" }]);
    expect(fake.tables("payments").every((p) => p.status !== "confirmed")).toBe(true);
    expect(slipRow()).toMatchObject({ status: "waiting" });
  });

  it("still lets the Money holder reject it, to clear the queue", async () => {
    const { tripId, slipId } = await waitingThenRemoved();
    await rejectSlip.execute(prae(), { tripId, slipId, reason: "ไม่ได้อยู่ในทริปแล้ว" });
    expect(slipRow()).toMatchObject({ status: "rejected" });
    expect(fake.tables("payments")).toEqual([]);
  });

  it("still confirms the Slip of a Member who is there", async () => {
    const ids = await setup();
    await send(guy(), { ...ids, image: await slipImage("REF0311") });
    await confirmSlip.execute(prae(), { tripId: ids.tripId, slipId: slipRow().$id, amount: "10,000" });
    expect(fake.tables("payments")[0]).toMatchObject({ status: "confirmed" });
  });
});
