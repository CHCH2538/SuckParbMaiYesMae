import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeTablesDb } from "@/test/fake-tables-db";
import { ForbiddenError, InvalidInputError, type MutationContext } from "./mutation";
import * as poolWallets from "./pool-wallets";
import { createTrip } from "./trips";

const {
  acceptMoneyHolder,
  cancelMoneyHolderRequest,
  declineMoneyHolderRequest,
  getMoneyHolderMemberId,
  getMoneyHolderRequestFor,
  proposeMoneyHolder,
} = poolWallets;

const TON = "U0123456789abcdef0123456789abcdef";
const PRAE = "Ufedcba9876543210fedcba9876543210";
const GUY = "U11111111111111111111111111111111";

let fake = fakeTablesDb();
const as = (actor: MutationContext["actor"]): MutationContext => ({ actor, db: fake.db });
const ton = () => as({ userId: TON, name: "ต้น" });
const prae = () => as({ userId: PRAE, name: "แพร" });
const guy = () => as({ userId: GUY, name: "กาย" });

/** A Trip by ต้น (Money holder, PromptPay 0812345678) with แพร and กาย (LINE) and จูน (Name-only Member). */
async function trip() {
  const { tripId } = await createTrip.execute(ton(), {
    details: { name: "ญี่ปุ่น", destination: "Tokyo", startDate: "2027-04-03", endDate: "2027-04-07" },
    look: { code: "HND", theme: { kind: "preset", id: "tomato" }, sticker: "tokyo_tower" },
    promptPayId: "0812345678",
  });
  const members = fake.tables("members");
  members.push({ $id: "m-prae", tripId, userId: PRAE, name: "แพร" });
  members.push({ $id: "m-guy", tripId, userId: GUY, name: "กาย" });
  members.push({ $id: "m-june", tripId, userId: null, name: "จูน" });
  return { tripId, tonMemberId: members[0]!.$id };
}

const wallet = () => fake.tables("pool_wallets")[0]!;
const lock = () => vi.spyOn(poolWallets.moneyHolderLock, "hasConfirmedPayment").mockResolvedValue(true);

beforeEach(() => {
  fake = fakeTablesDb();
  vi.restoreAllMocks();
});

describe("proposeMoneyHolder", () => {
  it("asks a Member with LINE to hold the money; nothing changes until they accept", async () => {
    const { tripId, tonMemberId } = await trip();
    await proposeMoneyHolder.execute(ton(), { tripId, memberId: "m-prae" });
    expect(wallet()).toMatchObject({ moneyHolderMemberId: tonMemberId, promptPayId: "0812345678", pendingHolderMemberId: "m-prae" });
    expect(await getMoneyHolderMemberId(fake.db, tripId)).toBe(tonMemberId);
  });

  it("refuses anyone but the Trip creator, a Closed Trip and a locked Money holder", async () => {
    const { tripId } = await trip();
    await expect(proposeMoneyHolder.execute(prae(), { tripId, memberId: "m-guy" })).rejects.toBeInstanceOf(ForbiddenError);
    await expect(proposeMoneyHolder.execute(as(null), { tripId, memberId: "m-guy" })).rejects.toBeInstanceOf(ForbiddenError);
    lock();
    await expect(proposeMoneyHolder.execute(ton(), { tripId, memberId: "m-prae" })).rejects.toBeInstanceOf(ForbiddenError);
    vi.restoreAllMocks();
    fake.tables("trips")[0]!.closedAt = "2027-05-01T00:00:00.000Z";
    await expect(proposeMoneyHolder.execute(ton(), { tripId, memberId: "m-prae" })).rejects.toBeInstanceOf(ForbiddenError);
    expect(wallet().pendingHolderMemberId ?? null).toBeNull();
  });

  it("never asks a Name-only Member, the current Money holder or a Member of another Trip", async () => {
    const { tripId, tonMemberId } = await trip();
    fake.tables("members").push({ $id: "m-else", tripId: "other", userId: "Uaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa", name: "x" });
    for (const memberId of ["m-june", tonMemberId, "m-else", "missing"]) {
      await expect(proposeMoneyHolder.execute(ton(), { tripId, memberId })).rejects.toBeInstanceOf(ForbiddenError);
    }
  });
});

describe("acceptMoneyHolder", () => {
  it("makes the nominee the Money holder with their own PromptPay ID, in one write", async () => {
    const { tripId } = await trip();
    await proposeMoneyHolder.execute(ton(), { tripId, memberId: "m-prae" });
    await acceptMoneyHolder.execute(prae(), { tripId, promptPayId: "089-999-1234" });
    expect(wallet()).toMatchObject({ moneyHolderMemberId: "m-prae", promptPayId: "0899991234", pendingHolderMemberId: null });
  });

  it("records when the new holder took over in the same write as the change (SUC-13 check b)", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-01T03:00:00.000Z"));
    const { tripId } = await trip();
    expect(wallet().holderSince).toBe("2026-12-01T03:00:00.000Z");
    await proposeMoneyHolder.execute(ton(), { tripId, memberId: "m-prae" });
    vi.setSystemTime(new Date("2026-12-02T05:00:00.000Z"));
    const updateRow = vi.spyOn(fake.db, "updateRow");
    await acceptMoneyHolder.execute(prae(), { tripId, promptPayId: "0899991234" });
    expect(updateRow).toHaveBeenCalledTimes(1);
    expect((updateRow.mock.calls[0]![0] as unknown as { data: object }).data).toMatchObject({ moneyHolderMemberId: "m-prae", holderSince: "2026-12-02T05:00:00.000Z" });
    vi.useRealTimers();
  });

  it("puts holderSince back with the holder when a confirmed payment wins the race", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-01T03:00:00.000Z"));
    const { tripId, tonMemberId } = await trip();
    await proposeMoneyHolder.execute(ton(), { tripId, memberId: "m-prae" });
    vi.setSystemTime(new Date("2026-12-02T05:00:00.000Z"));
    // Unlocked for authorize and the first re-check, locked once the change is written.
    vi.spyOn(poolWallets.moneyHolderLock, "hasConfirmedPayment").mockResolvedValueOnce(false).mockResolvedValueOnce(false).mockResolvedValue(true);
    await expect(acceptMoneyHolder.execute(prae(), { tripId, promptPayId: "0899991234" })).rejects.toBeInstanceOf(ForbiddenError);
    expect(wallet()).toMatchObject({ moneyHolderMemberId: tonMemberId, holderSince: "2026-12-01T03:00:00.000Z" });
    vi.useRealTimers();
  });

  it("is the nominee's only: not the Trip creator, not another Member, not without a request", async () => {
    const { tripId, tonMemberId } = await trip();
    await expect(acceptMoneyHolder.execute(prae(), { tripId, promptPayId: "0899991234" })).rejects.toBeInstanceOf(ForbiddenError);
    await proposeMoneyHolder.execute(ton(), { tripId, memberId: "m-prae" });
    await expect(acceptMoneyHolder.execute(ton(), { tripId, promptPayId: "0899991234" })).rejects.toBeInstanceOf(ForbiddenError);
    await expect(acceptMoneyHolder.execute(guy(), { tripId, promptPayId: "0899991234" })).rejects.toBeInstanceOf(ForbiddenError);
    await expect(acceptMoneyHolder.execute(as(null), { tripId, promptPayId: "0899991234" })).rejects.toBeInstanceOf(ForbiddenError);
    expect(wallet()).toMatchObject({ moneyHolderMemberId: tonMemberId, promptPayId: "0812345678" });
  });

  it("needs a valid PromptPay ID", async () => {
    const { tripId } = await trip();
    await proposeMoneyHolder.execute(ton(), { tripId, memberId: "m-prae" });
    await expect(acceptMoneyHolder.execute(prae(), { tripId, promptPayId: "12345" })).rejects.toBeInstanceOf(InvalidInputError);
    await expect(acceptMoneyHolder.execute(prae(), { tripId })).rejects.toBeInstanceOf(InvalidInputError);
  });

  it("re-checks the lock and the Trip: a confirmed payment or a Closed Trip stops it", async () => {
    const { tripId, tonMemberId } = await trip();
    await proposeMoneyHolder.execute(ton(), { tripId, memberId: "m-prae" });
    lock();
    await expect(acceptMoneyHolder.execute(prae(), { tripId, promptPayId: "0899991234" })).rejects.toBeInstanceOf(ForbiddenError);
    vi.restoreAllMocks();
    fake.tables("trips")[0]!.closedAt = "2027-05-01T00:00:00.000Z";
    await expect(acceptMoneyHolder.execute(prae(), { tripId, promptPayId: "0899991234" })).rejects.toBeInstanceOf(ForbiddenError);
    expect(wallet()).toMatchObject({ moneyHolderMemberId: tonMemberId, promptPayId: "0812345678" });
  });

  it("refuses an old nominee once the Trip creator asked someone else", async () => {
    const { tripId } = await trip();
    await proposeMoneyHolder.execute(ton(), { tripId, memberId: "m-prae" });
    await proposeMoneyHolder.execute(ton(), { tripId, memberId: "m-guy" });
    await expect(acceptMoneyHolder.execute(prae(), { tripId, promptPayId: "0899991234" })).rejects.toBeInstanceOf(ForbiddenError);
    expect(wallet().pendingHolderMemberId).toBe("m-guy");
  });
});

describe("cancelMoneyHolderRequest and declineMoneyHolderRequest", () => {
  it("let the Trip creator cancel and the nominee decline, nobody else", async () => {
    const { tripId } = await trip();
    await proposeMoneyHolder.execute(ton(), { tripId, memberId: "m-prae" });
    await expect(cancelMoneyHolderRequest.execute(prae(), { tripId })).rejects.toBeInstanceOf(ForbiddenError);
    await expect(declineMoneyHolderRequest.execute(guy(), { tripId })).rejects.toBeInstanceOf(ForbiddenError);
    await expect(declineMoneyHolderRequest.execute(ton(), { tripId })).rejects.toBeInstanceOf(ForbiddenError);
    expect(wallet().pendingHolderMemberId).toBe("m-prae");

    await declineMoneyHolderRequest.execute(prae(), { tripId });
    expect(wallet().pendingHolderMemberId).toBeNull();

    await proposeMoneyHolder.execute(ton(), { tripId, memberId: "m-guy" });
    await cancelMoneyHolderRequest.execute(ton(), { tripId });
    expect(wallet().pendingHolderMemberId).toBeNull();
    await expect(cancelMoneyHolderRequest.execute(ton(), { tripId })).rejects.toBeInstanceOf(ForbiddenError);
  });
});

describe("getMoneyHolderRequestFor", () => {
  it("tells only the nominee, with who asked, and never a PromptPay ID", async () => {
    const { tripId } = await trip();
    expect(await getMoneyHolderRequestFor(prae(), tripId)).toBeNull();
    await proposeMoneyHolder.execute(ton(), { tripId, memberId: "m-prae" });

    const request = await getMoneyHolderRequestFor(prae(), tripId);
    expect(request).toEqual({ requestedBy: "ต้น", currentHolder: "ต้น" });
    expect(JSON.stringify(request)).not.toContain("0812345678");
    expect(await getMoneyHolderRequestFor(guy(), tripId)).toBeNull();
    expect(await getMoneyHolderRequestFor(ton(), tripId)).toBeNull();
    expect(await getMoneyHolderRequestFor(as(null), tripId)).toBeNull();
    expect(await getMoneyHolderRequestFor(prae(), "../x")).toBeNull();
  });
});

describe("hasConfirmedPayment", () => {
  it("reads confirmed payments into the Trip's Pool wallet (SUC-10; more in payments.test.ts)", async () => {
    const { tripId } = await trip();
    fake.tables("payments").push({ $id: "p1", tripId, memberId: "m-guy", status: "waiting" });
    expect(await poolWallets.moneyHolderLock.hasConfirmedPayment(fake.db, tripId)).toBe(false);
    fake.tables("payments").push({ $id: "p2", tripId, memberId: "m-guy", status: "confirmed" });
    expect(await poolWallets.moneyHolderLock.hasConfirmedPayment(fake.db, tripId)).toBe(true);
  });
});
