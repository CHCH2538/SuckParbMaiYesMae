import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeTablesDb } from "@/test/fake-tables-db";
import { approveClaim, rejectClaim } from "./claims";
import { createInviteLink, getInviteFor } from "./invites";
import * as members from "./members";
import { ForbiddenError, type MutationContext } from "./mutation";
import { createTrip, getTripFor } from "./trips";

const TON = "U0123456789abcdef0123456789abcdef";
const PRAE = "Ufedcba9876543210fedcba9876543210";

let fake = fakeTablesDb();
const as = (actor: MutationContext["actor"]): MutationContext => ({ actor, db: fake.db });
const ton = () => as({ userId: TON, name: "ต้น" });
const prae = () => as({ userId: PRAE, name: "แพร" });

/** แพร claimed จูน, who has money recorded, so the claim waits for ต้น (Trip creator). */
async function pendingClaim() {
  const { tripId } = await createTrip.execute(ton(), {
    details: { name: "ญี่ปุ่น", destination: "Tokyo", startDate: "2027-04-03", endDate: "2027-04-07" },
    look: { code: "HND", theme: { kind: "preset", id: "tomato" }, sticker: "tokyo_tower" },
    promptPayId: "0812345678",
  });
  await createInviteLink.execute(ton(), { tripId });
  const invite = await getInviteFor(ton(), tripId);
  if (invite?.state !== "on") throw new Error("expected an active link");
  await members.addNameOnlyMember.execute(ton(), { tripId, name: "จูน" });
  const juneId = fake.tables("members").find((m) => m.name === "จูน")!.$id;
  const spy = vi.spyOn(members.moneyRecords, "hasMoneyRecorded").mockResolvedValue(true);
  await members.joinTrip.execute(prae(), { token: invite.token, claimMemberId: juneId });
  spy.mockRestore();
  return { tripId, juneId, claimId: fake.tables("claims")[0]!.$id };
}

beforeEach(() => {
  fake = fakeTablesDb();
  vi.restoreAllMocks();
});

describe("approveClaim", () => {
  it("binds the Name-only Member to the claimant, who then sees the Trip", async () => {
    const { tripId, juneId, claimId } = await pendingClaim();
    await approveClaim.execute(ton(), { tripId, claimId });
    expect(fake.tables("members").find((m) => m.$id === juneId)).toMatchObject({ userId: PRAE, name: "จูน" });
    expect(fake.tables("claims")[0]).toMatchObject({ status: "done" });
    expect(await getTripFor(prae(), tripId)).not.toBeNull();
  });

  it("is the Trip creator's only, for a pending claim of this Trip", async () => {
    const { tripId, claimId } = await pendingClaim();
    await expect(approveClaim.execute(prae(), { tripId, claimId })).rejects.toBeInstanceOf(ForbiddenError);
    await expect(approveClaim.execute(ton(), { tripId: "other", claimId })).rejects.toBeInstanceOf(ForbiddenError);
    await expect(approveClaim.execute(ton(), { tripId, claimId: "missing" })).rejects.toBeInstanceOf(ForbiddenError);
    await approveClaim.execute(ton(), { tripId, claimId });
    await expect(approveClaim.execute(ton(), { tripId, claimId })).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("drops the claim when the claimant got in another way meanwhile", async () => {
    const { tripId, juneId, claimId } = await pendingClaim();
    fake.tables("members").push({ $id: "m-prae", tripId, userId: PRAE, name: "แพร" });
    await expect(approveClaim.execute(ton(), { tripId, claimId })).rejects.toBeInstanceOf(ForbiddenError);
    expect(fake.tables("claims")).toEqual([]);
    expect(fake.tables("members").find((m) => m.$id === juneId)).toMatchObject({ userId: null });
  });
});

describe("rejectClaim", () => {
  it("lets the Trip creator turn a claim down, freeing the name", async () => {
    const { tripId, juneId, claimId } = await pendingClaim();
    await expect(rejectClaim.execute(prae(), { tripId, claimId })).rejects.toBeInstanceOf(ForbiddenError);
    await rejectClaim.execute(ton(), { tripId, claimId });
    expect(fake.tables("claims")).toEqual([]);
    expect(fake.tables("members").find((m) => m.$id === juneId)).toMatchObject({ userId: null });
  });
});
