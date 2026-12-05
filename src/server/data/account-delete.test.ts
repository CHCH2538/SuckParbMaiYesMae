import { beforeEach, describe, expect, it, vi } from "vitest";
import { as, at, fake, GUY, guy, memberIdOf, MINT, mint, PRAE, prae, resetSlipTrip, setup, TON, ton } from "@/test/slip-trip";
import { accountDeletion, deleteAccount, getDeleteBlockersFor } from "./account-delete";
import { setMyPromptPay } from "./account-promptpay";
import { listBalancesFor } from "./balance";
import { joinTrip } from "./members";
import { ForbiddenError, InvalidInputError } from "./mutation";
import { recordPayment } from "./payments";
import { getReceivingAccountFor, proposeMoneyHolder } from "./pool-wallets";
import { maskedAccountOf, REMOVED_PROMPTPAY_ID, tripPromptPayIdOf } from "./receiving-account";
import { TABLES } from "./schema";

// SUC-54 delete my account. ต้น created the Trip, แพร holds the money, กาย and มิ้นท์ are Members, น้อง is
// name-only; one ฿10,000 Collection (the shared Slip-trip set-up).

const FORMER = "อดีตสมาชิก";
const CONFIRM = { confirm: "ลบบัญชี" };

let deletedUsers: string[];

beforeEach(() => {
  resetSlipTrip();
  deletedUsers = [];
  vi.spyOn(accountDeletion, "isFreshSignIn").mockResolvedValue(true);
  vi.spyOn(accountDeletion, "deleteUser").mockImplementation(async (userId) => void deletedUsers.push(userId));
});

const row = (memberId: string) => fake.tables("members").find((m) => m.$id === memberId);
const trip = () => fake.tables("trips")[0]!;
/** Every row of every table, as text: a LINE user ID found here was not removed. */
const everyTable = () => JSON.stringify(Object.values(TABLES).map((t) => fake.tables(t)));
const balances = async (tripId: string, viewer = prae()) => [...(await listBalancesFor(viewer, tripId))!.balances.entries()];

/** กาย paid ฿4,000, recorded by แพร: money is recorded for him. */
async function guyPaid() {
  const ids = await setup();
  await recordPayment.execute(prae(), { ...ids, memberId: memberIdOf("กาย"), amount: "4,000", receivedDate: "2026-12-02", method: "cash" });
  return ids;
}

describe("deleteAccount: the gate", () => {
  it("refuses until the sign-in is fresh, and the seam refuses by default (TODO SUC-59)", async () => {
    await setup();
    vi.mocked(accountDeletion.isFreshSignIn).mockRestore();
    expect(await accountDeletion.isFreshSignIn(guy())).toBe(false);

    const before = everyTable();
    await expect(deleteAccount.execute(guy(), CONFIRM)).rejects.toBeInstanceOf(ForbiddenError);
    expect(everyTable()).toBe(before);
    expect(deletedUsers).toEqual([]);
  });

  it("checks the sign-in again just before writing", async () => {
    await setup();
    vi.mocked(accountDeletion.isFreshSignIn).mockResolvedValueOnce(true).mockResolvedValue(false);
    const before = everyTable();
    await expect(deleteAccount.execute(guy(), CONFIRM)).rejects.toBeInstanceOf(ForbiddenError);
    expect(everyTable()).toBe(before);
  });

  it("needs the typed phrase, in either language", async () => {
    await setup();
    const error = await deleteAccount.execute(guy(), { confirm: "ลบ" }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(InvalidInputError);
    expect((error as InvalidInputError).issues).toEqual([expect.objectContaining({ path: "confirm" })]);
    await expect(deleteAccount.execute(guy(), {})).rejects.toBeInstanceOf(InvalidInputError);

    await deleteAccount.execute(guy(), { confirm: "  Delete   MY account " });
    expect(deletedUsers).toEqual([GUY]);
  });

  it("refuses anyone signed out", async () => {
    await expect(deleteAccount.execute(as(null), CONFIRM)).rejects.toBeInstanceOf(ForbiddenError);
  });
});

describe("blockers: a Trip that isn't Closed still needs its Trip creator and Money holder", () => {
  it("names the Trip and the role, and the delete is refused until it is Closed", async () => {
    const { tripId } = await setup();
    expect(await getDeleteBlockersFor(ton())).toEqual([{ tripId, tripName: "ญี่ปุ่น", role: "creator", todo: "closeLater" }]);
    expect(await getDeleteBlockersFor(prae())).toEqual([{ tripId, tripName: "ญี่ปุ่น", role: "holder", todo: "handOver" }]);
    expect(await getDeleteBlockersFor(guy())).toEqual([]);
    expect(await getDeleteBlockersFor(as(null))).toBeNull();

    const before = everyTable();
    await expect(deleteAccount.execute(ton(), CONFIRM)).rejects.toBeInstanceOf(ForbiddenError);
    await expect(deleteAccount.execute(prae(), CONFIRM)).rejects.toBeInstanceOf(ForbiddenError);
    expect(everyTable()).toBe(before);
    expect(deletedUsers).toEqual([]);
  });

  it("says both when the Trip creator also holds the money, and an archived Trip still blocks", async () => {
    const { tripId } = await setup();
    fake.tables("pool_wallets")[0]!.moneyHolderMemberId = memberIdOf("ต้น");
    trip().archivedAt = "2026-12-03T00:00:00.000Z";
    expect(await getDeleteBlockersFor(ton())).toEqual([{ tripId, tripName: "ญี่ปุ่น", role: "both", todo: "unarchive" }]);
  });

  it("always gives a way out: what to do depends on the archive, the phase and whether money moved", async () => {
    await guyPaid();
    const todo = async (ctx: ReturnType<typeof ton>) => (await getDeleteBlockersFor(ctx))!.map((b) => b.todo);
    // Before the Settling phase the Trip creator can't close yet: close later, or delete now.
    expect(await todo(ton())).toEqual(["closeLater"]);
    // Money has moved: the Money holder can no longer change, so only the Trip creator can end it.
    expect(await todo(prae())).toEqual(["askCreator"]);
    // Settling phase: the Trip creator can close it.
    at("2027-04-10T03:00:00.000Z");
    expect(await todo(ton())).toEqual(["close"]);
    // Archived: brought back first (only then does it close), or deleted; the Money holder asks the creator.
    trip().archivedAt = "2027-04-10T00:00:00.000Z";
    expect(await todo(ton())).toEqual(["unarchive"]);
    expect(await todo(prae())).toEqual(["askCreator"]);
  });

  it("lets go once the Trip is Closed", async () => {
    await setup();
    trip().closedAt = "2027-05-01T00:00:00.000Z";
    expect(await getDeleteBlockersFor(ton())).toEqual([]);
    expect(await getDeleteBlockersFor(prae())).toEqual([]);
  });
});

describe("deleteAccount never changes anyone's money", () => {
  it("makes a Member with money recorded a Left member under a neutral name; payments and every Balance stay", async () => {
    const { tripId } = await guyPaid();
    const guyId = memberIdOf("กาย");
    const before = await balances(tripId);
    const payments = JSON.stringify(fake.tables("payments"));

    await deleteAccount.execute(guy(), CONFIRM);

    expect(row(guyId)).toEqual(expect.objectContaining({ name: FORMER, leftAt: "2026-12-03T03:00:00.000Z" }));
    expect(row(guyId)!.userId).not.toBe(GUY);
    expect(row(guyId)!.userId).not.toBeNull(); // never a Name-only Member someone could claim
    expect(JSON.stringify(fake.tables("payments"))).toBe(payments);
    expect(await balances(tripId)).toEqual(before);
    expect(everyTable()).not.toContain(GUY);
    expect(deletedUsers).toEqual([GUY]);
  });

  it("writes the delete to the Change history with no personal data", async () => {
    const { tripId } = await guyPaid();
    const guyId = memberIdOf("กาย");
    await deleteAccount.execute(guy(), CONFIRM);

    const written = fake.tables("change_history").filter((c) => c.action === "account_deleted");
    expect(written).toEqual([expect.objectContaining({ tripId, memberId: guyId, memberName: FORMER, targetId: guyId, fields: null, reason: null })]);
    expect(JSON.stringify(written)).not.toContain("กาย");
  });

  it("removes a Member with nothing recorded, as removeMember would, and cancels a Money holder request to them", async () => {
    const { tripId } = await setup();
    const mintId = memberIdOf("มิ้นท์");
    await proposeMoneyHolder.execute(ton(), { tripId, memberId: mintId });
    const before = await balances(tripId);

    await deleteAccount.execute(mint(), CONFIRM);

    expect(row(mintId)).toBeUndefined();
    expect(fake.tables("pool_wallets")[0]!.pendingHolderMemberId ?? null).toBeNull();
    expect(everyTable()).not.toContain(MINT);
    expect(new Map(await balances(tripId))).toEqual(new Map(before.filter(([id]) => id !== mintId)));
  });

  it("removes their own PromptPay", async () => {
    await setup();
    await setMyPromptPay.execute(guy(), { promptPayId: "0811111111" });
    await deleteAccount.execute(guy(), CONFIRM);
    expect(fake.tables("account_promptpay")).toEqual([]);
  });

  it("keeps a deleted Member from being claimed by the Invite link", async () => {
    const { tripId } = await guyPaid();
    const guyId = memberIdOf("กาย");
    await deleteAccount.execute(guy(), CONFIRM);
    const token = fake.tables("invites")[0]!.token as string;
    const someone = as({ userId: "U44444444444444444444444444444444", name: "ใครสักคน" });
    await expect(joinTrip.execute(someone, { token, claimMemberId: guyId })).rejects.toBeInstanceOf(ForbiddenError);
    expect(row(guyId)!.name).toBe(FORMER);
    expect(tripId).toBeTruthy();
  });
});

describe("deleteAccount in a Closed Trip", () => {
  it("lets its Money holder go: their PromptPay is blanked, their name replaced where records name them", async () => {
    const { tripId } = await guyPaid();
    const praeId = memberIdOf("แพร");
    fake.tables("slips").push({ $id: "slip1", tripId, memberId: memberIdOf("กาย"), status: "confirmed", decidedByMemberId: praeId, decidedByName: "แพร" });
    trip().closedAt = "2027-05-01T00:00:00.000Z";
    const before = await balances(tripId, ton());

    await deleteAccount.execute(prae(), CONFIRM);

    expect(fake.tables("pool_wallets")[0]).toEqual(expect.objectContaining({ moneyHolderMemberId: praeId, promptPayId: REMOVED_PROMPTPAY_ID }));
    expect(row(praeId)).toEqual(expect.objectContaining({ name: FORMER }));
    expect(fake.tables("slips")[0]!.decidedByName).toBe(FORMER);
    const byPrae = fake.tables("change_history").filter((c) => c.memberId === praeId);
    expect(byPrae.length).toBeGreaterThan(1);
    for (const change of byPrae) expect(change.memberName).toBe(FORMER);
    expect(everyTable()).not.toContain(PRAE);
    expect(everyTable()).not.toContain("0898765432");
    expect(await balances(tripId, ton())).toEqual(before);
  });

  it("lets its Trip creator go: the Trip no longer carries their LINE ID", async () => {
    const { tripId } = await guyPaid();
    const tonId = memberIdOf("ต้น");
    trip().closedAt = "2027-05-01T00:00:00.000Z";
    const before = await balances(tripId);

    await deleteAccount.execute(ton(), CONFIRM);

    expect(trip().creatorUserId).not.toBe(TON);
    expect(trip().creatorUserId).toBe(row(tonId)!.userId); // still shown as the Trip creator
    expect(row(tonId)).toEqual(expect.objectContaining({ name: FORMER }));
    expect(everyTable()).not.toContain(TON);
    expect(await balances(tripId)).toEqual(before);
  });
});

describe("deleteAccount and Claude connections (SUC-29)", () => {
  it("removes the person's grants with their codes and tokens, and nobody else's", async () => {
    await guyPaid();
    fake.tables("claude_grants").push({ $id: "g-guy", userId: GUY }, { $id: "g-mint", userId: MINT });
    fake.tables("oauth_tokens").push(
      { $id: "t-guy-1", grantId: "g-guy", kind: "access" },
      { $id: "t-guy-2", grantId: "g-guy", kind: "refresh" },
      { $id: "t-mint", grantId: "g-mint", kind: "access" },
    );

    await deleteAccount.execute(guy(), CONFIRM);

    expect(fake.tables("claude_grants").map((g) => g.$id)).toEqual(["g-mint"]);
    expect(fake.tables("oauth_tokens").map((t) => t.$id)).toEqual(["t-mint"]);
  });
});

describe("REMOVED_PROMPTPAY_ID: a Closed Trip's receiving account once its Money holder deleted their account", () => {
  it("is not digits, and every reader takes it as no account: no ID, no mask, so no QR", async () => {
    expect(REMOVED_PROMPTPAY_ID).not.toMatch(/\d/);
    expect(tripPromptPayIdOf(REMOVED_PROMPTPAY_ID)).toBeNull();
    expect(maskedAccountOf(REMOVED_PROMPTPAY_ID)).toBeNull();
    expect(tripPromptPayIdOf("0898765432")).toEqual(expect.objectContaining({ value: "0898765432" }));
  });

  it("shows the Money holder's change screen in its no-receiving-account state", async () => {
    const { tripId } = await setup();
    expect(await getReceivingAccountFor(prae(), tripId)).not.toBeNull();
    fake.tables("pool_wallets")[0]!.promptPayId = REMOVED_PROMPTPAY_ID;
    expect(await getReceivingAccountFor(prae(), tripId)).toBeNull();
  });
});
