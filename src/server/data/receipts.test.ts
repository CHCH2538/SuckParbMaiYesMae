import sharp from "sharp";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeSlipImages } from "@/test/fake-slip-images";
import { fakeTablesDb } from "@/test/fake-tables-db";
import { IMAGE_UPLOAD_MAX_BYTES } from "../limits";
import { createCollection } from "./collections";
import { addNameOnlyMember, joinTrip } from "./members";
import { ForbiddenError, InvalidInputError, type MutationContext } from "./mutation";
import { recordPayment } from "./payments";
import { acceptMoneyHolder, proposeMoneyHolder } from "./pool-wallets";
import { deletePoolExpense, getPoolExpenseFor, recordPoolExpense } from "./pool-expenses";
import { getPoolLogFor } from "./pool-log";
import { attachReceipt, getReceiptImageFor, waiveReceipt } from "./receipts";
import { archiveTrip } from "./trip-lifecycle";
import { createTrip } from "./trips";
import { signedInJustNow } from "@/test/fresh-sign-in";

const TON = "U0123456789abcdef0123456789abcdef"; // Trip creator
const PRAE = "Ufedcba9876543210fedcba9876543210"; // Money holder
const GUY = "U11111111111111111111111111111111"; // a plain Member
const MINT = "U33333333333333333333333333333333"; // a plain Member
const STRANGER = "U22222222222222222222222222222222";

let fake = fakeTablesDb();
let bucket = fakeSlipImages();
const as = (actor: MutationContext["actor"]): MutationContext => ({ actor, db: fake.db });
const ton = () => as({ userId: TON, name: "ต้น" });
const prae = () => as({ userId: PRAE, name: "แพร" });
const guy = () => as({ userId: GUY, name: "Guy" });
const mint = () => as({ userId: MINT, name: "มิ้นท์" });
const stranger = () => as({ userId: STRANGER, name: "คนอื่น" });

const memberIdOf = (name: string) => fake.tables("members").find((m) => m.name === name)!.$id;
const expenseRow = (expenseId: string) => fake.tables("pool_expenses").find((e) => e.$id === expenseId)!;
const receiptChanges = () => fake.tables("change_history").filter((c) => String(c.action).startsWith("receipt_"));
const at = (iso: string) => vi.setSystemTime(new Date(iso));

/** ต้น's Trip: ต้น (creator), แพร (Money holder), Guy, มิ้นท์, น้อง (name-only). ฿10,000 paid in. */
async function newTrip() {
  at("2027-01-01T03:00:00Z");
  const { tripId } = await createTrip.execute(ton(), {
    details: { name: "ญี่ปุ่น", destination: "Tokyo", startDate: "2027-04-03", endDate: "2027-04-07" },
    look: { code: "HND", theme: { kind: "preset", id: "tomato" }, sticker: "tokyo_tower" },
    promptPayId: "0812345678",
  });
  const token = fake.tables("invites")[0]!.token as string;
  await joinTrip.execute(prae(), { token });
  await joinTrip.execute(guy(), { token });
  await joinTrip.execute(mint(), { token });
  await addNameOnlyMember.execute(ton(), { tripId, name: "น้อง" });
  await proposeMoneyHolder.execute(ton(), { tripId, memberId: memberIdOf("แพร") });
  await acceptMoneyHolder.execute(signedInJustNow(prae()), { tripId, promptPayId: "0898765432" });
  const { collectionId } = await createCollection.execute(ton(), { tripId, name: "", amount: "10,000", dueDate: "2027-01-15" });
  await recordPayment.execute(prae(), { tripId, collectionId, memberId: memberIdOf("ต้น"), amount: "10,000", receivedDate: "2027-01-01", method: "cash" });
  const { expenseId } = await recordPoolExpense.execute(prae(), {
    tripId,
    title: "ราเมน",
    amount: "100",
    spentOn: "2027-01-01",
    categoryId: "food",
    note: "",
    chargedTo: "all",
  });
  return { tripId, expenseId };
}

/** A phone photo of a Receipt, with EXIF the server must drop. */
const photo = async () =>
  new Uint8Array(
    await sharp({ create: { width: 30, height: 80, channels: 3, background: "#ffffff" } })
      .withMetadata({ exif: { IFD0: { Make: "PhoneMaker" } } })
      .jpeg()
      .toBuffer(),
  );

const attach = (ctx: MutationContext, input: Record<string, unknown>) => attachReceipt({ images: bucket.images }).execute(ctx, input);

const issuesOf = async (promise: Promise<unknown>) => {
  const error = await promise.catch((e: unknown) => e);
  expect(error).toBeInstanceOf(InvalidInputError);
  return (error as InvalidInputError).issues;
};

beforeEach(() => {
  fake = fakeTablesDb();
  bucket = fakeSlipImages();
  vi.useFakeTimers({ toFake: ["Date"] });
});
afterEach(() => vi.useRealTimers());

describe("attachReceipt", () => {
  it("stores a cleaned photo privately and records it on the expense and in the Change history", async () => {
    const { tripId, expenseId } = await newTrip();
    at("2027-01-02T05:00:00Z");
    await attach(ton(), { tripId, expenseId, image: await photo() });

    const fileId = expenseRow(expenseId).receiptFileId as string;
    expect(fileId).toBeTruthy();
    const stored = bucket.files.get(fileId)!;
    const meta = await sharp(stored).metadata();
    expect(meta.format).toBe("jpeg");
    expect(meta.exif).toBeUndefined();
    expect(receiptChanges()).toEqual([
      expect.objectContaining({ tripId, memberId: memberIdOf("ต้น"), memberName: "ต้น", action: "receipt_attached", targetId: expenseId, fields: null }),
    ]);
  });

  it("replaces an earlier Receipt and removes its file", async () => {
    const { tripId, expenseId } = await newTrip();
    await attach(prae(), { tripId, expenseId, image: await photo() });
    const first = expenseRow(expenseId).receiptFileId as string;
    await attach(prae(), { tripId, expenseId, image: await photo() });
    const second = expenseRow(expenseId).receiptFileId as string;
    expect(second).not.toBe(first);
    expect([...bucket.files.keys()]).toEqual([second]);
  });

  it("is for the Member who recorded it, the Trip creator and the Money holder, even once the recorder is no longer Money holder", async () => {
    const { tripId, expenseId } = await newTrip();
    // แพร recorded it as Money holder; Guy holds the money now.
    fake.tables("pool_wallets")[0]!.moneyHolderMemberId = memberIdOf("Guy");
    for (const who of [prae(), ton(), guy()]) await attach(who, { tripId, expenseId, image: await photo() });
    expect(receiptChanges().map((c) => c.memberName)).toEqual(["แพร", "ต้น", "Guy"]);
  });

  it("is refused for a plain Member, a non-Member, no one signed in, another Trip's expense and a Closed Trip", async () => {
    const { tripId, expenseId } = await newTrip();
    const image = await photo();
    for (const who of [mint(), stranger(), as(null)]) {
      await expect(attach(who, { tripId, expenseId, image })).rejects.toBeInstanceOf(ForbiddenError);
    }
    // ต้น's second Trip: the expense isn't in it.
    const { tripId: otherTripId } = await createTrip.execute(ton(), {
      details: { name: "เชียงใหม่", destination: "Chiang Mai", startDate: "2027-05-01", endDate: "2027-05-03" },
      look: { code: "CNX", theme: { kind: "preset", id: "tomato" }, sticker: "tokyo_tower" },
      promptPayId: "0812345678",
    });
    await expect(attach(ton(), { tripId: otherTripId, expenseId, image })).rejects.toBeInstanceOf(ForbiddenError);
    fake.tables("trips").find((t) => t.$id === tripId)!.closedAt = "2027-05-01T00:00:00.000Z";
    await expect(attach(ton(), { tripId, expenseId, image })).rejects.toBeInstanceOf(ForbiddenError);
    expect(expenseRow(expenseId).receiptFileId ?? null).toBeNull();
    expect(bucket.files.size).toBe(0);
    expect(receiptChanges()).toEqual([]);
  });

  it("refuses a file that isn't an image by its bytes, or is too big, and stores nothing", async () => {
    const { tripId, expenseId } = await newTrip();
    const svg = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"/>');
    expect(await issuesOf(attach(ton(), { tripId, expenseId, image: svg }))).toEqual([{ path: "receipt", code: "not_image" }]);
    const big = new Uint8Array(IMAGE_UPLOAD_MAX_BYTES + 1);
    big.set([0xff, 0xd8, 0xff]);
    expect(await issuesOf(attach(ton(), { tripId, expenseId, image: big }))).toEqual([{ path: "receipt", code: "too_big" }]);
    expect(bucket.files.size).toBe(0);
    expect(expenseRow(expenseId).receiptFileId ?? null).toBeNull();
  });

  it("removes the new file when the write fails", async () => {
    const { tripId, expenseId } = await newTrip();
    const failing = fakeTablesDb({ failOnCreate: (tableId) => tableId === "change_history" });
    for (const id of ["trips", "members", "pool_wallets", "pool_expenses"]) failing.tables(id).push(...fake.tables(id));
    const ctx = { actor: { userId: TON, name: "ต้น" }, db: failing.db };
    await expect(attachReceipt({ images: bucket.images }).execute(ctx, { tripId, expenseId, image: await photo() })).rejects.toThrow();
    expect(bucket.files.size).toBe(0);
  });
});

describe("waiveReceipt", () => {
  it("lets the Trip creator or Money holder waive it, their own expense included, keeping their name and when", async () => {
    const { tripId, expenseId } = await newTrip();
    at("2027-01-03T02:00:00Z");
    // แพร recorded it and waives it herself.
    await waiveReceipt.execute(prae(), { tripId, expenseId });
    expect(expenseRow(expenseId)).toMatchObject({
      receiptWaivedByMemberId: memberIdOf("แพร"),
      receiptWaivedByName: "แพร",
      receiptWaivedAt: "2027-01-03T02:00:00.000Z",
    });
    expect(receiptChanges()).toEqual([
      expect.objectContaining({ memberId: memberIdOf("แพร"), memberName: "แพร", action: "receipt_waived", targetId: expenseId }),
    ]);
    // A second waiver changes nothing: the first one stands.
    await waiveReceipt.execute(ton(), { tripId, expenseId });
    expect(expenseRow(expenseId).receiptWaivedByName).toBe("แพร");
    expect(receiptChanges()).toHaveLength(1);
  });

  it("is refused for anyone else, another Trip's expense, a Closed Trip, and once a Receipt is attached", async () => {
    const { tripId, expenseId } = await newTrip();
    for (const who of [guy(), mint(), stranger(), as(null)]) {
      await expect(waiveReceipt.execute(who, { tripId, expenseId })).rejects.toBeInstanceOf(ForbiddenError);
    }
    const { tripId: otherTripId } = await createTrip.execute(ton(), {
      details: { name: "เชียงใหม่", destination: "Chiang Mai", startDate: "2027-05-01", endDate: "2027-05-03" },
      look: { code: "CNX", theme: { kind: "preset", id: "tomato" }, sticker: "tokyo_tower" },
      promptPayId: "0812345678",
    });
    await expect(waiveReceipt.execute(ton(), { tripId: otherTripId, expenseId })).rejects.toBeInstanceOf(ForbiddenError);
    fake.tables("trips").find((t) => t.$id === tripId)!.closedAt = "2027-05-01T00:00:00.000Z";
    await expect(waiveReceipt.execute(ton(), { tripId, expenseId })).rejects.toBeInstanceOf(ForbiddenError);
    expect(expenseRow(expenseId).receiptWaivedAt ?? null).toBeNull();
    expect(receiptChanges()).toEqual([]);
  });

  it("is refused once a Receipt is attached, but a Receipt may still come after a waiver", async () => {
    const { tripId, expenseId } = await newTrip();
    await attach(prae(), { tripId, expenseId, image: await photo() });
    expect(await issuesOf(waiveReceipt.execute(ton(), { tripId, expenseId }))).toEqual([{ path: "receipt", code: "attached" }]);

    const { expenseId: second } = await recordPoolExpense.execute(prae(), {
      tripId,
      title: "แท็กซี่",
      amount: "50",
      spentOn: "2027-01-01",
      categoryId: "transport",
      note: "",
      chargedTo: "all",
    });
    await waiveReceipt.execute(ton(), { tripId, expenseId: second });
    await attach(prae(), { tripId, expenseId: second, image: await photo() });
    expect(expenseRow(second).receiptFileId).toBeTruthy();
  });
});

describe("reading Receipts", () => {
  it("gives the photo to every Member of the Trip, Closed or not, and the same nothing to anyone else", async () => {
    const { tripId, expenseId } = await newTrip();
    expect(await getReceiptImageFor(guy(), bucket.images, tripId, expenseId)).toBeNull();
    await attach(prae(), { tripId, expenseId, image: await photo() });
    fake.tables("trips")[0]!.closedAt = "2027-05-01T00:00:00.000Z";
    for (const who of [ton(), prae(), guy(), mint()]) {
      expect(await getReceiptImageFor(who, bucket.images, tripId, expenseId)).toBeInstanceOf(Uint8Array);
    }
    for (const who of [stranger(), as(null)]) expect(await getReceiptImageFor(who, bucket.images, tripId, expenseId)).toBeNull();
    expect(await getReceiptImageFor(guy(), bucket.images, tripId, "nope")).toBeNull();
    expect(await getReceiptImageFor(guy(), bucket.images, "../x", expenseId)).toBeNull();
  });

  it("refuses an expense of another Trip, even to a Member of both", async () => {
    const { tripId, expenseId } = await newTrip();
    await attach(prae(), { tripId, expenseId, image: await photo() });
    const { tripId: otherTripId } = await createTrip.execute(ton(), {
      details: { name: "เชียงใหม่", destination: "Chiang Mai", startDate: "2027-05-01", endDate: "2027-05-03" },
      look: { code: "CNX", theme: { kind: "preset", id: "tomato" }, sticker: "tokyo_tower" },
      promptPayId: "0812345678",
    });
    expect(await getReceiptImageFor(ton(), bucket.images, otherTripId, expenseId)).toBeNull();
  });

  it("S13 shows the Receipt, the waiver and who waived it, the incomplete mark, and who may act", async () => {
    const { tripId, expenseId } = await newTrip();
    const before = (await getPoolExpenseFor(mint(), tripId, expenseId))!;
    expect(before.expense).toMatchObject({ receipt: null, receiptWaiver: null, isIncomplete: true });
    expect(before).toMatchObject({ canAttachReceipt: false, canWaiveReceipt: false });
    expect(await getPoolExpenseFor(prae(), tripId, expenseId)).toMatchObject({ canAttachReceipt: true, canWaiveReceipt: true });

    at("2027-01-03T02:00:00Z");
    await waiveReceipt.execute(ton(), { tripId, expenseId });
    const waived = (await getPoolExpenseFor(mint(), tripId, expenseId))!;
    expect(waived.expense).toMatchObject({ receipt: null, receiptWaiver: { byName: "ต้น", at: "2027-01-03T02:00:00.000Z" }, isIncomplete: false });
    expect(await getPoolExpenseFor(prae(), tripId, expenseId)).toMatchObject({ canAttachReceipt: true, canWaiveReceipt: false });

    await attach(prae(), { tripId, expenseId, image: await photo() });
    const withReceipt = (await getPoolExpenseFor(mint(), tripId, expenseId))!;
    expect(withReceipt.expense.receipt).toEqual({ imageSrc: `/api/trips/${tripId}/expenses/${expenseId}/receipt` });
    expect(withReceipt.expense.isIncomplete).toBe(false);

    // Closed: nobody may attach or waive.
    fake.tables("trips")[0]!.closedAt = "2027-05-01T00:00:00.000Z";
    expect(await getPoolExpenseFor(prae(), tripId, expenseId)).toMatchObject({ canAttachReceipt: false, canWaiveReceipt: false });
  });

  it("is refused on an archived Trip: nobody may attach or waive (SUC-46)", async () => {
    const { tripId, expenseId } = await newTrip();
    await archiveTrip.execute(ton(), { tripId });
    await expect(attach(ton(), { tripId, expenseId, image: await photo() })).rejects.toBeInstanceOf(ForbiddenError);
    await expect(waiveReceipt.execute(ton(), { tripId, expenseId })).rejects.toBeInstanceOf(ForbiddenError);
    expect(await getPoolExpenseFor(prae(), tripId, expenseId)).toMatchObject({ canAttachReceipt: false, canWaiveReceipt: false });
    expect(expenseRow(expenseId).receiptFileId ?? null).toBeNull();
    expect(expenseRow(expenseId).receiptWaivedAt ?? null).toBeNull();
  });

  it("names a waiver by the name it kept once that Member is gone", async () => {
    const { tripId, expenseId } = await newTrip();
    await waiveReceipt.execute(prae(), { tripId, expenseId });
    const members = fake.tables("members");
    members.splice(members.findIndex((m) => m.name === "แพร"), 1);
    const view = (await getPoolExpenseFor(ton(), tripId, expenseId))!;
    expect(view.expense.receiptWaiver!.byName).toContain("แพร");
  });

  it("marks an incomplete Pool expense in the Pool log, and still counts it in the totals (for now)", async () => {
    const { tripId, expenseId } = await newTrip();
    const log = (await getPoolLogFor(guy(), tripId))!;
    expect(log.entries.find((e) => e.kind === "poolExpense")).toMatchObject({ expenseId, isIncomplete: true });
    expect(log.totals.outSatang).toBe(10_000);
    await waiveReceipt.execute(ton(), { tripId, expenseId });
    expect((await getPoolLogFor(guy(), tripId))!.entries.find((e) => e.kind === "poolExpense")).toMatchObject({ isIncomplete: false });
  });
});

describe("deleting a Pool expense", () => {
  it("says which Receipt file to remove", async () => {
    const { tripId, expenseId } = await newTrip();
    await attach(prae(), { tripId, expenseId, image: await photo() });
    const fileId = expenseRow(expenseId).receiptFileId;
    expect(await deletePoolExpense.execute(prae(), { tripId, expenseId })).toEqual({ receiptFileId: fileId });
  });
});
