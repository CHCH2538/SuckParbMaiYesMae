import { beforeEach, describe, expect, it } from "vitest";
import { at, bucket, fake, guy, memberIdOf, mint, resetSlipTrip, send, setup, slipDeps, slipImage } from "@/test/slip-trip";
import { createCollection } from "./collections";
import { receiveSlip } from "./slips";
import { createTrip } from "./trips";

beforeEach(resetSlipTrip);

describe("reuse is blocked across every Trip (SUC-13)", () => {
  it("refuses a used transfer, with the date only when it was used in this Trip", async () => {
    const { tripId, collectionId } = await setup();
    await send(guy(), { tripId, collectionId, image: await slipImage("REF0100") });
    at("2026-12-04T03:00:00.000Z");
    expect(await send(mint(), { tripId, collectionId, image: await slipImage("REF0100") })).toEqual({
      outcome: "used",
      usedOn: "2026-12-03",
      usedForCollectionId: collectionId,
    });

    const other = await createTrip.execute(mint(), {
      details: { name: "เชียงใหม่", destination: "CNX", startDate: "2027-04-03", endDate: "2027-04-07" },
      look: { code: "CNX", theme: { kind: "preset", id: "tomato" }, sticker: "tokyo_tower" },
      promptPayId: "0811111111",
    });
    const { collectionId: otherCollection } = await createCollection.execute(mint(), { tripId: other.tripId, amount: "500", dueDate: "2027-01-15" });
    expect(await send(mint(), { tripId: other.tripId, collectionId: otherCollection, image: await slipImage("REF0100") })).toEqual({ outcome: "used" });
    expect(fake.tables("slips")).toHaveLength(1);
    expect(bucket.files.size).toBe(1);
  });

  it("lets the unique index decide when the same transfer is sent at the same moment", async () => {
    const { tripId, collectionId } = await setup();
    const image = await slipImage("REF0101");
    // Both sends read "not used" before either writes.
    const [a, b] = await Promise.all([send(guy(), { tripId, collectionId, image }), send(mint(), { tripId, collectionId, image })]);
    expect([a.outcome, b.outcome].sort()).toEqual(["sent", "used"]);
    expect(fake.tables("slips")).toHaveLength(1);
    expect(fake.tables("payments")).toHaveLength(1);
    expect(bucket.files.size).toBe(1);
  });

  it("holds for the bot's intake too, with or without a Collection", async () => {
    const { tripId, collectionId } = await setup();
    const now = new Date("2026-12-03T05:00:00.000Z");
    await receiveSlip(fake.db, { tripId, collectionId, memberId: memberIdOf("กาย"), bytes: await slipImage("REF0600"), now }, slipDeps());
    expect(await receiveSlip(fake.db, { tripId, collectionId: null, memberId: memberIdOf("มิ้นท์"), bytes: await slipImage("REF0600"), now }, slipDeps())).toEqual({
      outcome: "used",
      usedOn: "2026-12-03",
      usedForCollectionId: collectionId,
    });
  });
});
