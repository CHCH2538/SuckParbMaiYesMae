import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeTablesDb } from "@/test/fake-tables-db";
import { ForbiddenError, InvalidInputError, type MutationContext } from "./mutation";
import * as poolWallets from "./pool-wallets";
import { createTrip } from "./trips";

const { changeMoneyHolder, getMoneyHolderMemberId } = poolWallets;

const LINE_ID = "U0123456789abcdef0123456789abcdef";
const OTHER_LINE_ID = "Ufedcba9876543210fedcba9876543210";

let fake = fakeTablesDb();
const as = (actor: MutationContext["actor"]): MutationContext => ({ actor, db: fake.db });
const creator = () => as({ userId: LINE_ID, name: "ต้น" });
const other = () => as({ userId: OTHER_LINE_ID, name: "แพร" });

/** A Trip by ต้น with แพร (signed in with LINE) and จูน (name only) as Members. */
async function tripWithMembers() {
  const { tripId } = await createTrip.execute(creator(), {
    details: { name: "ญี่ปุ่น", destination: "Tokyo", startDate: "2027-04-03", endDate: "2027-04-07" },
    look: { code: "HND", theme: { kind: "preset", id: "tomato" }, sticker: "tokyo_tower" },
    promptPayId: "0812345678",
  });
  const members = fake.tables("members");
  members.push({ $id: "m-prae", tripId, userId: OTHER_LINE_ID, name: "แพร" });
  members.push({ $id: "m-june", tripId, userId: null, name: "จูน" });
  return { tripId, creatorMemberId: members[0]!.$id };
}

beforeEach(() => {
  fake = fakeTablesDb();
  vi.restoreAllMocks();
});

describe("changeMoneyHolder", () => {
  it("lets the Trip creator hand the Pool wallet to a Member with LINE, with their PromptPay ID", async () => {
    const { tripId } = await tripWithMembers();
    await changeMoneyHolder.execute(creator(), { tripId, memberId: "m-prae", promptPayId: "089-999-1234" });

    expect(fake.tables("pool_wallets")[0]).toMatchObject({ tripId, moneyHolderMemberId: "m-prae", promptPayId: "0899991234" });
    expect(await getMoneyHolderMemberId(fake.db, tripId)).toBe("m-prae");
  });

  it("refuses anyone but the Trip creator, and a Closed Trip", async () => {
    const { tripId, creatorMemberId } = await tripWithMembers();
    const input = { tripId, memberId: "m-prae", promptPayId: "0899991234" };
    await expect(changeMoneyHolder.execute(other(), input)).rejects.toBeInstanceOf(ForbiddenError);
    await expect(changeMoneyHolder.execute(as(null), input)).rejects.toBeInstanceOf(ForbiddenError);
    fake.tables("trips")[0]!.closedAt = "2027-05-01T00:00:00.000Z";
    await expect(changeMoneyHolder.execute(creator(), input)).rejects.toBeInstanceOf(ForbiddenError);
    expect(fake.tables("pool_wallets")[0]).toMatchObject({ moneyHolderMemberId: creatorMemberId, promptPayId: "0812345678" });
  });

  it("refuses a name-only Member and a Member of another Trip", async () => {
    const { tripId } = await tripWithMembers();
    fake.tables("members").push({ $id: "m-elsewhere", tripId: "other-trip", userId: "Uaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa", name: "x" });
    await expect(changeMoneyHolder.execute(creator(), { tripId, memberId: "m-june", promptPayId: "0899991234" })).rejects.toBeInstanceOf(ForbiddenError);
    await expect(changeMoneyHolder.execute(creator(), { tripId, memberId: "m-elsewhere", promptPayId: "0899991234" })).rejects.toBeInstanceOf(ForbiddenError);
    await expect(changeMoneyHolder.execute(creator(), { tripId, memberId: "missing", promptPayId: "0899991234" })).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("needs a valid PromptPay ID", async () => {
    const { tripId } = await tripWithMembers();
    await expect(changeMoneyHolder.execute(creator(), { tripId, memberId: "m-prae", promptPayId: "12345" })).rejects.toBeInstanceOf(InvalidInputError);
    await expect(changeMoneyHolder.execute(creator(), { tripId, memberId: "m-prae" })).rejects.toBeInstanceOf(InvalidInputError);
  });

  it("is locked once a payment into the Pool wallet is confirmed", async () => {
    const { tripId } = await tripWithMembers();
    vi.spyOn(poolWallets.moneyHolderLock, "hasConfirmedPayment").mockResolvedValue(true);
    await expect(changeMoneyHolder.execute(creator(), { tripId, memberId: "m-prae", promptPayId: "0899991234" })).rejects.toBeInstanceOf(ForbiddenError);
  });
});

describe("hasConfirmedPayment", () => {
  it("is false until Collections (SUC-10) record payments", async () => {
    const { tripId } = await tripWithMembers();
    expect(await poolWallets.moneyHolderLock.hasConfirmedPayment(fake.db, tripId)).toBe(false);
  });
});
