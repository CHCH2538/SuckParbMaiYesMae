import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { callTool } from "@/server/mcp/registry";
import { TOOLS } from "@/server/mcp/tools";
import { fakePrefs } from "@/test/account-prefs";
import { signedInJustNow } from "@/test/fresh-sign-in";
import { as, at, fake, GUY, guy, MINT, memberIdOf, mint, prae, resetSlipTrip, send, setup, slipImage, slipRow, ton } from "@/test/slip-trip";
import { accountDeletion, deleteAccount } from "./account-delete";
import { accountPrefs, accountRefOf } from "./account-ref";
import { withChangeSource } from "./change-history";
import { addNameOnlyMember, joinTrip, removeMember } from "./members";
import type { MutationContext } from "./mutation";
import { recordPayment } from "./payments";
import { getChangeHistoryFor, type ChangeEntry } from "./pool-log";
import { getSettlementFor, markTransferSent, startSettlement, type SettlementView } from "./settlement";
import { rejectSlip } from "./slip-review";

// SUC-54 follow-up to SUC-61: once a person deletes their account, no Change history row names them,
// whichever kind of row it is and whether or not they were removed from the Trip first. Removing a
// Member with an account stamps their rows with a random reference kept in their prefs; deleting the
// account finds the rows by it. ต้น created the Trip, แพร holds the money, กาย and มิ้นท์ joined, น้อง is
// name-only (the shared Slip-trip set-up).

const LABEL = "อดีตสมาชิก";
const CONFIRM = { confirm: "ลบบัญชี" };
const NID = "U55555555555555555555555555555555";
const nid = () => as({ userId: NID, name: "นิด" });

beforeEach(() => {
  resetSlipTrip();
  vi.spyOn(accountDeletion, "deleteUser").mockResolvedValue();
});

const history = () => fake.tables("change_history");
const historyText = () => JSON.stringify(history());
const read = async (ctx: MutationContext, tripId: string) => (await getChangeHistoryFor(ctx, tripId))!;
const deleteMyAccount = (ctx: MutationContext) => deleteAccount.execute(signedInJustNow(ctx), CONFIRM);
const tokenOf = () => fake.tables("invites")[0]!.token as string;

/** The entries whose subject is this Member, as [kind, action, subject's name, actor's name]. */
function about(view: { changes: ChangeEntry[] }, memberId: string) {
  return view.changes
    .filter((c) => "member" in c.subject && c.subject.member.memberId === memberId)
    .map((c) => [c.subject.kind, c.action, (c.subject as { member: { displayName: string } }).member.displayName, c.actor.displayName]);
}

/** มิ้นท์'s Slip, rejected by แพร; then ต้น removes her. */
async function mintRemoved() {
  const ids = await setup();
  await send(mint(), { ...ids, image: await slipImage("REF5401") });
  await rejectSlip.execute(prae(), { tripId: ids.tripId, slipId: slipRow().$id, reason: "ไม่ชัด" });
  const mintId = memberIdOf("มิ้นท์");
  await removeMember.execute(ton(), { tripId: ids.tripId, memberId: mintId });
  return { ...ids, mintId };
}

describe("a Member removed from the Trip, then deleting their account", () => {
  it("member_joined, slip_rejected and member_removed show the former-member label, and no row keeps the name", async () => {
    const { tripId, mintId } = await mintRemoved();
    expect(historyText()).toContain("มิ้นท์"); // kept while the account lives (SUC-61)
    expect(about(await read(prae(), tripId), mintId)).toEqual([
      ["member", "delete", "มิ้นท์", "ต้น"],
      ["slip", "edit", "มิ้นท์", "แพร"],
      ["memberJoined", "create", "มิ้นท์", "มิ้นท์ (ออกจากทริปแล้ว)"],
    ]);

    await deleteMyAccount(mint());

    const view = await read(prae(), tripId);
    expect(about(view, mintId)).toEqual([
      ["member", "delete", LABEL, "ต้น"],
      ["slip", "edit", LABEL, "แพร"],
      ["memberJoined", "create", LABEL, LABEL],
    ]);
    expect(JSON.stringify(view)).not.toContain("มิ้นท์");
    expect(historyText()).not.toContain("มิ้นท์");
    expect(historyText()).not.toContain(MINT);
    // The reference is gone with the name: nothing links her rows any more.
    expect(history().some((r) => r.accountRef)).toBe(false);
  });

  it("leaves everyone else's rows as they were, a removed Member's too", async () => {
    const { tripId } = await mintRemoved();
    const guyId = memberIdOf("กาย");
    await removeMember.execute(ton(), { tripId, memberId: guyId });

    await deleteMyAccount(mint());

    expect(about(await read(prae(), tripId), guyId)).toEqual([
      ["member", "delete", "กาย", "ต้น"],
      ["memberJoined", "create", "กาย", "กาย (ออกจากทริปแล้ว)"],
    ]);
    expect(history().filter((r) => r.memberName === "ต้น").length).toBeGreaterThan(3);
    expect(history().filter((r) => r.memberName === "แพร").length).toBeGreaterThan(1);
  });

  it("removed through Claude's remove_member tool: the rows carry the reference beside via claude, and lose the name the same way", async () => {
    const { tripId } = await setup();
    const mintId = memberIdOf("มิ้นท์");
    const ctx = { ...ton(), db: withChangeSource(fake.db, "claude") };
    const outcome = await callTool(TOOLS, "remove_member", { tripId, memberId: mintId }, { ctx, grantId: randomUUID(), scopes: ["trips:read", "trips:write"] });
    expect(outcome.kind).toBe("ok");
    const ref = fakePrefs.get(MINT)!.historyRef as string;
    expect(history().find((r) => r.action === "member_removed")).toEqual(expect.objectContaining({ via: "claude", accountRef: ref }));
    expect(history().find((r) => r.action === "member_joined" && r.memberId === mintId)).toEqual(expect.objectContaining({ accountRef: ref }));

    await deleteMyAccount(mint());

    expect(about(await read(prae(), tripId), mintId)).toEqual([
      ["member", "delete", LABEL, "ต้น"],
      ["memberJoined", "create", LABEL, LABEL],
    ]);
    expect(history().find((r) => r.action === "member_removed")).toEqual(expect.objectContaining({ via: "claude", accountRef: null }));
    expect(historyText()).not.toContain("มิ้นท์");
  });

  it("a claimed Name-only Member is theirs: member_added, member_joined and member_removed lose the name too", async () => {
    const { tripId } = await setup();
    const nongId = memberIdOf("น้อง");
    await joinTrip.execute(nid(), { token: tokenOf(), claimMemberId: nongId });
    await removeMember.execute(ton(), { tripId, memberId: nongId });

    await deleteMyAccount(nid());

    const view = await read(ton(), tripId);
    expect(about(view, nongId)).toEqual([
      ["member", "delete", LABEL, "ต้น"],
      ["memberJoined", "create", LABEL, LABEL],
      ["member", "create", LABEL, "ต้น"],
    ]);
    expect(JSON.stringify(view)).not.toContain("น้อง");
    expect(historyText()).not.toContain("น้อง");
  });

  it("a row they made about a receiving account loses its masked number with the name, as account delete does in place", async () => {
    const { tripId } = await setup();
    const mintId = memberIdOf("มิ้นท์");
    // As if มิ้นท์ had held the money for a while before แพร.
    history().push({ $id: "pp-mint", $createdAt: "2026-12-01T04:00:00.000Z", tripId, memberId: mintId, memberName: "มิ้นท์", action: "promptpay_set", targetId: tripId, fields: '[{"field":"promptPayId","after":"xxx-xxx-1234"}]', reason: null });
    await removeMember.execute(ton(), { tripId, memberId: mintId });

    await deleteMyAccount(mint());

    expect(history().find((r) => r.$id === "pp-mint")).toEqual(expect.objectContaining({ memberName: "⟨former member⟩", fields: null, accountRef: null }));
  });

  it("with the account deleted before it ever had a reference: nothing to find, and the delete still finishes", async () => {
    await setup();
    await deleteMyAccount(guy());
    expect(fakePrefs.get(GUY)).toBeUndefined();
  });
});

describe("a Member still in the Trip, deleting their account", () => {
  it("settlement_transfer_sent, payment_recorded, slip_rejected and member_joined show the former-member label", async () => {
    const ids = await setup();
    const { tripId, collectionId } = ids;
    const guyId = memberIdOf("กาย");
    await send(guy(), { ...ids, image: await slipImage("REF5402") });
    await rejectSlip.execute(prae(), { tripId, slipId: slipRow().$id, reason: "ไม่ชัด" });
    await recordPayment.execute(prae(), { tripId, collectionId, memberId: guyId, amount: "10,000", receivedDate: "2026-12-03", method: "cash" });
    at("2027-04-08T03:00:00.000Z");
    await startSettlement.execute(ton(), { tripId });
    const settlement = (await getSettlementFor(prae(), tripId)) as SettlementView;
    const transfer = settlement.transfers.find((t) => (t.to as { displayName?: string }).displayName === "กาย")!;
    await markTransferSent.execute(prae(), { tripId, transferId: transfer.transferId, version: settlement.version });

    await deleteMyAccount(guy());

    const view = await read(prae(), tripId);
    expect(about(view, guyId)).toEqual([
      ["settlementTransfer", "create", LABEL, "แพร"],
      ["collectionPayment", "create", LABEL, "แพร"],
      ["slip", "edit", LABEL, "แพร"],
      ["memberJoined", "create", LABEL, LABEL],
    ]);
    expect(JSON.stringify(view)).not.toContain("กาย");
    expect(historyText()).not.toContain("กาย");
  });
});

describe("a Name-only Member (no account)", () => {
  it("keeps their typed name in member_added and member_removed, with no reference and no prefs read", async () => {
    const { tripId } = await setup();
    await addNameOnlyMember.execute(ton(), { tripId, name: "ปู" });
    const puId = memberIdOf("ปู");
    const prefsRead = vi.spyOn(accountPrefs, "get");
    await removeMember.execute(ton(), { tripId, memberId: puId });
    expect(prefsRead).not.toHaveBeenCalled();
    expect(history().filter((r) => r.targetId === puId).every((r) => !r.accountRef)).toBe(true);
    await removeMember.execute(ton(), { tripId, memberId: memberIdOf("มิ้นท์") });

    await deleteMyAccount(mint());

    expect(about(await read(prae(), tripId), puId)).toEqual([
      ["member", "delete", "ปู", "ต้น"],
      ["member", "create", "ปู", "ต้น"],
    ]);
  });
});

describe("the account reference", () => {
  it("is random, made on first need and kept in the account's prefs with every other pref; never the user ID", async () => {
    fakePrefs.set(MINT, { locale: "en" });
    const ref = await accountRefOf(MINT);
    expect(ref).toMatch(/^[0-9a-f]{32}$/);
    expect(fakePrefs.get(MINT)).toEqual({ locale: "en", historyRef: ref });
    expect(await accountRefOf(MINT)).toBe(ref);
    expect(await accountRefOf(GUY)).not.toBe(ref);
    expect(ref).not.toContain(MINT.slice(1).toLowerCase());
  });

  it("takes nothing but its own shape from prefs, which a person can edit", async () => {
    fakePrefs.set(MINT, { historyRef: "x".repeat(32) });
    expect(await accountRefOf(MINT)).toMatch(/^[0-9a-f]{32}$/);
  });

  it("is none for an account that no longer exists", async () => {
    vi.spyOn(accountPrefs, "get").mockRejectedValueOnce(Object.assign(new Error("gone"), { code: 404 }));
    expect(await accountRefOf(MINT)).toBeNull();
  });

  it("is on the removed Member's rows, never their user ID, and never read out: not by S08, not by Claude", async () => {
    const { tripId } = await mintRemoved();
    const ref = fakePrefs.get(MINT)!.historyRef as string;
    expect(history().filter((r) => r.accountRef === ref).map((r) => r.action).toSorted()).toEqual(["member_joined", "member_removed"]);
    expect(historyText()).not.toContain(MINT);

    for (const ctx of [prae(), ton(), guy()]) {
      const page = JSON.stringify(await read(ctx, tripId));
      const outcome = await callTool(TOOLS, "get_change_history", { tripId }, { ctx, grantId: randomUUID(), scopes: ["trips:read"] });
      if (outcome.kind !== "ok") throw new Error(outcome.kind);
      const claude = JSON.stringify(outcome.data);
      for (const text of [page, claude]) {
        expect(text).toContain("มิ้นท์");
        expect(text).not.toContain(ref);
        expect(text).not.toContain("accountRef");
      }
    }
  });
});
