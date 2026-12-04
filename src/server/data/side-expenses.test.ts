import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeTablesDb } from "@/test/fake-tables-db";
import { createCollection } from "./collections";
import { addNameOnlyMember, joinTrip, moneyRecords, removeMember } from "./members";
import { ForbiddenError, InvalidInputError, type MutationContext } from "./mutation";
import { recordPayment } from "./payments";
import { addExpenseCategory } from "./pool-expenses";
import { getChangeHistoryFor, getPoolLogFor } from "./pool-log";
import { acceptMoneyHolder, proposeMoneyHolder } from "./pool-wallets";
import {
  deleteSideExpense,
  getNewSideExpenseFor,
  getSideExpenseFor,
  listSideExpensesFor,
  recordSideExpense,
  sideExpenseNetsFor,
  updateSideExpense,
} from "./side-expenses";
import { createTrip } from "./trips";
import { getStrings } from "@/strings";

const TON = "U0123456789abcdef0123456789abcdef"; // Trip creator
const PRAE = "Ufedcba9876543210fedcba9876543210"; // Money holder
const GUY = "U11111111111111111111111111111111"; // a plain Member
const STRANGER = "U22222222222222222222222222222222";

let fake = fakeTablesDb();
const as = (actor: MutationContext["actor"]): MutationContext => ({ actor, db: fake.db });
const ton = () => as({ userId: TON, name: "ต้น" });
const prae = () => as({ userId: PRAE, name: "แพร" });
const guy = () => as({ userId: GUY, name: "Guy" });
const stranger = () => as({ userId: STRANGER, name: "คนอื่น" });

const memberIdOf = (name: string) => fake.tables("members").find((m) => m.name === name)!.$id;
const at = (iso: string) => vi.setSystemTime(new Date(iso));
const sharesOf = (sideExpenseId: string) =>
  Object.fromEntries(
    fake
      .tables("side_expense_shares")
      .filter((s) => s.sideExpenseId === sideExpenseId)
      .map((s) => [fake.tables("members").find((m) => m.$id === s.memberId)?.name ?? s.memberId, s.amountSatang]),
  );
const changes = () => fake.tables("change_history").filter((c) => String(c.action).startsWith("side_expense_"));

/** ต้น's Trip, in join order: ต้น, แพร (Money holder), Guy, น้อง (name-only). ฿10,000 paid in by ต้น. */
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
  await addNameOnlyMember.execute(ton(), { tripId, name: "น้อง" });
  await proposeMoneyHolder.execute(ton(), { tripId, memberId: memberIdOf("แพร") });
  await acceptMoneyHolder.execute(prae(), { tripId, promptPayId: "0898765432" });
  const { collectionId } = await createCollection.execute(ton(), { tripId, name: "", amount: "10,000", dueDate: "2027-01-15" });
  await recordPayment.execute(prae(), { tripId, collectionId, memberId: memberIdOf("ต้น"), amount: "10,000", receivedDate: "2027-01-01", method: "cash" });
  return { tripId, token };
}

const sideExpense = (tripId: string, patch: Record<string, unknown> = {}) => ({
  tripId,
  title: "ค่านวด",
  amount: "100",
  spentOn: "2027-01-01",
  categoryId: "food",
  note: "",
  chargedTo: "all",
  ...patch,
});

const issuesOf = async (promise: Promise<unknown>) => {
  const error = await promise.catch((e: unknown) => e);
  expect(error).toBeInstanceOf(InvalidInputError);
  return (error as InvalidInputError).issues;
};

beforeEach(() => {
  fake = fakeTablesDb();
  vi.useFakeTimers({ toFake: ["Date"] });
});
afterEach(() => vi.useRealTimers());

describe("recordSideExpense", () => {
  it("lets a plain Member record one they paid, split in join order, with a create record in the same transaction", async () => {
    const { tripId } = await newTrip();
    at("2027-01-02T05:00:00Z");
    const { sideExpenseId } = await recordSideExpense.execute(
      guy(),
      sideExpense(tripId, { title: " แท็กซี่ไปตลาด ", amount: "0.05", spentOn: "2027-01-02", note: " แท็กซี่ ", chargedTo: "some", member: [memberIdOf("น้อง"), memberIdOf("Guy")] }),
    );
    expect(fake.tables("side_expenses")).toEqual([
      expect.objectContaining({
        $id: sideExpenseId,
        tripId,
        title: "แท็กซี่ไปตลาด",
        amountSatang: 5,
        spentOn: "2027-01-02",
        categoryId: "food",
        note: "แท็กซี่",
        paidByMemberId: memberIdOf("Guy"),
      }),
    ]);
    // 5 satang across Guy and น้อง, in join order: Guy gets the leftover satang.
    expect(sharesOf(sideExpenseId)).toEqual({ Guy: 3, น้อง: 2 });
    expect(changes()).toEqual([
      expect.objectContaining({ action: "side_expense_created", targetId: sideExpenseId, memberId: memberIdOf("Guy"), memberName: "Guy" }),
    ]);
    expect(JSON.parse(changes()[0]!.fields as string)).toEqual([
      { field: "title", after: "แท็กซี่ไปตลาด" },
      { field: "amountSatang", after: 5 },
      { field: "spentOn", after: "2027-01-02" },
      { field: "categoryId", after: "food" },
      { field: "note", after: "แท็กซี่" },
      { field: "chargedTo", after: [memberIdOf("Guy"), memberIdOf("น้อง")] },
    ]);
    expect(fake.openTransactions()).toBe(0);
  });

  it("splits 'all' across every Member now, the payer included", async () => {
    const { tripId } = await newTrip();
    const { sideExpenseId } = await recordSideExpense.execute(prae(), sideExpense(tripId, { amount: "0.07" }));
    expect(sharesOf(sideExpenseId)).toEqual({ ต้น: 2, แพร: 2, Guy: 2, น้อง: 1 });
  });

  it("refuses anyone who is not a Member of an open Trip, and writes nothing", async () => {
    const { tripId } = await newTrip();
    await expect(recordSideExpense.execute(stranger(), sideExpense(tripId))).rejects.toBeInstanceOf(ForbiddenError);
    await expect(recordSideExpense.execute(as(null), sideExpense(tripId))).rejects.toBeInstanceOf(ForbiddenError);
    fake.tables("trips")[0]!.closedAt = "2027-05-01T00:00:00.000Z";
    await expect(recordSideExpense.execute(guy(), sideExpense(tripId))).rejects.toBeInstanceOf(ForbiddenError);
    expect(fake.tables("side_expenses")).toEqual([]);
    expect(changes()).toEqual([]);
  });

  it("refuses an archived Trip like a Closed one (SUC-46)", async () => {
    const { tripId } = await newTrip();
    fake.tables("trips")[0]!.archivedAt = "2027-05-01T00:00:00.000Z";
    await expect(recordSideExpense.execute(guy(), sideExpense(tripId))).rejects.toBeInstanceOf(ForbiddenError);
    expect(fake.tables("side_expenses")).toEqual([]);
  });

  it("refuses a share for anyone outside this Trip, a Member chosen twice, and another Trip's category", async () => {
    const { tripId } = await newTrip();
    const other = await createTrip.execute(guy(), {
      details: { name: "อื่น", destination: "Bangkok", startDate: "2027-04-03", endDate: "2027-04-07" },
      look: { code: "BKK", theme: { kind: "preset", id: "tomato" }, sticker: "tokyo_tower" },
      promptPayId: "0811111111",
    });
    const guyElsewhere = fake.tables("members").find((m) => m.tripId === other.tripId)!.$id;
    const { category } = (await addExpenseCategory.execute(guy(), { tripId: other.tripId, name: "ช้อปปิ้ง" })) as { category: { categoryId: string } };

    const some = (member: string[]) => sideExpense(tripId, { chargedTo: "some", member });
    expect(await issuesOf(recordSideExpense.execute(guy(), some([guyElsewhere])))).toEqual([{ path: "member", code: "invalid" }]);
    expect(await issuesOf(recordSideExpense.execute(guy(), some(["nobody"])))).toEqual([{ path: "member", code: "invalid" }]);
    expect(await issuesOf(recordSideExpense.execute(guy(), some([memberIdOf("แพร"), memberIdOf("แพร")])))).toEqual([{ path: "member", code: "invalid" }]);
    expect(await issuesOf(recordSideExpense.execute(guy(), sideExpense(tripId, { categoryId: category.categoryId })))).toEqual([
      { path: "categoryId", code: "invalid" },
    ]);
    expect(fake.tables("side_expenses")).toEqual([]);
  });

  it("refuses one whose only chosen Member is the payer: nobody would owe anything", async () => {
    const { tripId } = await newTrip();
    expect(await issuesOf(recordSideExpense.execute(guy(), sideExpense(tripId, { chargedTo: "some", member: [memberIdOf("Guy")] })))).toEqual([
      { path: "member", code: "only_payer" },
    ]);
    // "Everyone" in a Trip of one is the payer alone too.
    const solo = await createTrip.execute(guy(), {
      details: { name: "เดี่ยว", destination: "Bangkok", startDate: "2027-04-03", endDate: "2027-04-07" },
      look: { code: "BKK", theme: { kind: "preset", id: "tomato" }, sticker: "tokyo_tower" },
      promptPayId: "0811111111",
    });
    expect(await issuesOf(recordSideExpense.execute(guy(), sideExpense(solo.tripId)))).toEqual([{ path: "member", code: "only_payer" }]);
    expect(fake.tables("side_expenses")).toEqual([]);
    expect(changes()).toEqual([]);
  });

  it("checks the fields and names each failure", async () => {
    const { tripId } = await newTrip();
    expect(
      await issuesOf(recordSideExpense.execute(guy(), sideExpense(tripId, { title: "  ", amount: "", spentOn: "", note: "x".repeat(201), chargedTo: "some", member: [] }))),
    ).toEqual([
      { path: "title", code: "required" },
      { path: "amount", code: "required" },
      { path: "spentOn", code: "required" },
      { path: "note", code: "too_long" },
      { path: "member", code: "too_small" },
    ]);
    expect(await issuesOf(recordSideExpense.execute(guy(), sideExpense(tripId, { title: "x".repeat(81), amount: "0", spentOn: "2027-01-02", chargedTo: "x" })))).toEqual([
      { path: "title", code: "too_long" },
      { path: "amount", code: "too_small" },
      { path: "spentOn", code: "future" },
      { path: "chargedTo", code: "required" },
    ]);
  });

  it("never touches the Pool wallet: no Pool expense, and the Pool log, its total and its Change history stay the same", async () => {
    const { tripId } = await newTrip();
    const [log, history] = await Promise.all([getPoolLogFor(guy(), tripId), getChangeHistoryFor(guy(), tripId)]);
    const { sideExpenseId } = await recordSideExpense.execute(guy(), sideExpense(tripId, { amount: "2,000" }));
    await updateSideExpense.execute(guy(), sideExpense(tripId, { sideExpenseId, amount: "3,000" }));
    expect(await getPoolLogFor(guy(), tripId)).toEqual(log);
    await deleteSideExpense.execute(guy(), { tripId, sideExpenseId });
    expect(fake.tables("pool_expenses")).toEqual([]);
    expect(fake.tables("pool_expense_shares")).toEqual([]);
    expect(await getPoolLogFor(guy(), tripId)).toEqual(log);
    expect(await getChangeHistoryFor(guy(), tripId)).toEqual(history);
    expect(changes()).toHaveLength(3);
  });

  it("makes the payer and everyone sharing it count as having money recorded, so they can't be removed", async () => {
    const { tripId } = await newTrip();
    const noong = memberIdOf("น้อง");
    const guyId = memberIdOf("Guy");
    expect(await moneyRecords.hasMoneyRecorded(fake.db, tripId, noong)).toBe(false);
    expect(await moneyRecords.hasMoneyRecorded(fake.db, tripId, guyId)).toBe(false);
    await recordSideExpense.execute(guy(), sideExpense(tripId, { chargedTo: "some", member: [noong] }));
    expect(await moneyRecords.hasMoneyRecorded(fake.db, tripId, noong)).toBe(true);
    expect(await moneyRecords.hasMoneyRecorded(fake.db, tripId, guyId)).toBe(true);
    await expect(removeMember.execute(ton(), { tripId, memberId: noong })).rejects.toBeInstanceOf(ForbiddenError);
  });
});

describe("updateSideExpense", () => {
  it("lets the Member who recorded it change it: re-split on the server, only the changed fields recorded", async () => {
    const { tripId } = await newTrip();
    const { sideExpenseId } = await recordSideExpense.execute(guy(), sideExpense(tripId, { amount: "100" }));
    at("2027-01-01T09:00:00Z");
    await updateSideExpense.execute(
      guy(),
      sideExpense(tripId, { sideExpenseId, title: "นวดเท้า", amount: "0.05", chargedTo: "some", member: [memberIdOf("Guy"), memberIdOf("ต้น")] }),
    );
    expect(sharesOf(sideExpenseId)).toEqual({ ต้น: 3, Guy: 2 });
    expect(fake.tables("side_expenses")[0]).toEqual(expect.objectContaining({ title: "นวดเท้า", amountSatang: 5, paidByMemberId: memberIdOf("Guy") }));
    const update = changes().find((c) => c.action === "side_expense_updated")!;
    expect(update).toEqual(expect.objectContaining({ targetId: sideExpenseId, memberId: memberIdOf("Guy") }));
    expect(JSON.parse(update.fields as string)).toEqual([
      { field: "title", before: "ค่านวด", after: "นวดเท้า" },
      { field: "amountSatang", before: 10_000, after: 5 },
      { field: "chargedTo", before: ["ต้น", "แพร", "Guy", "น้อง"].map(memberIdOf), after: [memberIdOf("ต้น"), memberIdOf("Guy")] },
    ]);
    expect(fake.openTransactions()).toBe(0);
  });

  it("refuses an edit that leaves the payer as the only one chosen, and keeps the record as it was", async () => {
    const { tripId } = await newTrip();
    const { sideExpenseId } = await recordSideExpense.execute(guy(), sideExpense(tripId, { chargedTo: "some", member: [memberIdOf("Guy"), memberIdOf("แพร")] }));
    expect(await issuesOf(updateSideExpense.execute(guy(), sideExpense(tripId, { sideExpenseId, chargedTo: "some", member: [memberIdOf("Guy")] })))).toEqual([
      { path: "member", code: "only_payer" },
    ]);
    expect(sharesOf(sideExpenseId)).toEqual({ แพร: 5000, Guy: 5000 });
    expect(changes().map((c) => c.action)).toEqual(["side_expense_created"]);
  });

  it("writes nothing when nothing changed", async () => {
    const { tripId } = await newTrip();
    const { sideExpenseId } = await recordSideExpense.execute(guy(), sideExpense(tripId));
    await updateSideExpense.execute(guy(), sideExpense(tripId, { sideExpenseId }));
    expect(changes().map((c) => c.action)).toEqual(["side_expense_created"]);
  });

  it("keeps a Left member already in the split, but never adds one", async () => {
    const { tripId } = await newTrip();
    const noong = memberIdOf("น้อง");
    const { sideExpenseId } = await recordSideExpense.execute(guy(), sideExpense(tripId, { amount: "90", chargedTo: "some", member: [memberIdOf("Guy"), noong] }));
    // น้อง left after it was saved (their Member row is gone; their share stays).
    fake.tables("members").splice(fake.tables("members").findIndex((m) => m.$id === noong), 1);

    await updateSideExpense.execute(guy(), sideExpense(tripId, { sideExpenseId, amount: "60", chargedTo: "some", member: [memberIdOf("Guy"), noong] }));
    expect(sharesOf(sideExpenseId)).toEqual({ Guy: 3000, [noong]: 3000 });

    await updateSideExpense.execute(guy(), sideExpense(tripId, { sideExpenseId, amount: "60", chargedTo: "some", member: [memberIdOf("Guy"), memberIdOf("แพร")] }));
    expect(await issuesOf(updateSideExpense.execute(guy(), sideExpense(tripId, { sideExpenseId, chargedTo: "some", member: [noong] })))).toEqual([
      { path: "member", code: "invalid" },
    ]);
  });

  it("is only for the Member who recorded it, not the Trip creator or Money holder, and only while the Trip is open", async () => {
    const { tripId } = await newTrip();
    const { sideExpenseId } = await recordSideExpense.execute(guy(), sideExpense(tripId));
    const edit = sideExpense(tripId, { sideExpenseId, amount: "1" });
    await expect(updateSideExpense.execute(ton(), edit)).rejects.toBeInstanceOf(ForbiddenError);
    await expect(updateSideExpense.execute(prae(), edit)).rejects.toBeInstanceOf(ForbiddenError);
    await expect(updateSideExpense.execute(stranger(), edit)).rejects.toBeInstanceOf(ForbiddenError);
    await expect(updateSideExpense.execute(as(null), edit)).rejects.toBeInstanceOf(ForbiddenError);
    fake.tables("trips").find((t) => t.$id === tripId)!.closedAt = "2027-05-01T00:00:00.000Z";
    await expect(updateSideExpense.execute(guy(), edit)).rejects.toBeInstanceOf(ForbiddenError);
    expect(fake.tables("side_expenses")[0]).toEqual(expect.objectContaining({ amountSatang: 10_000 }));
    expect(changes().map((c) => c.action)).toEqual(["side_expense_created"]);
  });

  it("refuses another Trip's Side expense", async () => {
    const { tripId } = await newTrip();
    const other = await createTrip.execute(guy(), {
      details: { name: "อื่น", destination: "Bangkok", startDate: "2027-04-03", endDate: "2027-04-07" },
      look: { code: "BKK", theme: { kind: "preset", id: "tomato" }, sticker: "tokyo_tower" },
      promptPayId: "0811111111",
    });
    await addNameOnlyMember.execute(guy(), { tripId: other.tripId, name: "เพื่อน" });
    const { sideExpenseId } = await recordSideExpense.execute(guy(), sideExpense(other.tripId));
    await expect(updateSideExpense.execute(guy(), sideExpense(tripId, { sideExpenseId, amount: "1" }))).rejects.toBeInstanceOf(ForbiddenError);
    await expect(deleteSideExpense.execute(guy(), { tripId, sideExpenseId })).rejects.toBeInstanceOf(ForbiddenError);
    expect(fake.tables("side_expenses")).toHaveLength(1);
  });
});

describe("deleteSideExpense", () => {
  it("removes it and its shares, keeping what it was in the Change history", async () => {
    const { tripId } = await newTrip();
    const { sideExpenseId } = await recordSideExpense.execute(guy(), sideExpense(tripId, { note: "ข้าวเหนียว", chargedTo: "some", member: [memberIdOf("แพร")] }));
    await deleteSideExpense.execute(guy(), { tripId, sideExpenseId });
    expect(fake.tables("side_expenses")).toEqual([]);
    expect(fake.tables("side_expense_shares")).toEqual([]);
    const deleted = changes().find((c) => c.action === "side_expense_deleted")!;
    expect(deleted).toEqual(expect.objectContaining({ targetId: sideExpenseId, memberId: memberIdOf("Guy") }));
    expect(JSON.parse(deleted.fields as string)).toEqual([
      { field: "title", before: "ค่านวด" },
      { field: "amountSatang", before: 10_000 },
      { field: "spentOn", before: "2027-01-01" },
      { field: "categoryId", before: "food" },
      { field: "note", before: "ข้าวเหนียว" },
      { field: "chargedTo", before: [memberIdOf("แพร")] },
    ]);
    expect(fake.openTransactions()).toBe(0);
  });

  it("is only for the Member who recorded it, and only while the Trip is open", async () => {
    const { tripId } = await newTrip();
    const { sideExpenseId } = await recordSideExpense.execute(guy(), sideExpense(tripId));
    for (const who of [ton(), prae(), stranger(), as(null)]) {
      await expect(deleteSideExpense.execute(who, { tripId, sideExpenseId })).rejects.toBeInstanceOf(ForbiddenError);
    }
    fake.tables("trips")[0]!.closedAt = "2027-05-01T00:00:00.000Z";
    await expect(deleteSideExpense.execute(guy(), { tripId, sideExpenseId })).rejects.toBeInstanceOf(ForbiddenError);
    expect(fake.tables("side_expenses")).toHaveLength(1);
    expect(changes().map((c) => c.action)).toEqual(["side_expense_created"]);
  });
});

describe("reads", () => {
  it("every Member sees every Side expense, newest day first; only the Member who recorded one may manage it", async () => {
    const { tripId } = await newTrip();
    const { sideExpenseId: taxi } = await recordSideExpense.execute(
      guy(),
      sideExpense(tripId, { amount: "0.05", note: "แท็กซี่", chargedTo: "some", member: [memberIdOf("Guy"), memberIdOf("น้อง")] }),
    );
    at("2027-01-03T05:00:00Z");
    const { sideExpenseId: snacks } = await recordSideExpense.execute(prae(), sideExpense(tripId, { amount: "40", spentOn: "2027-01-02", categoryId: "drinks" }));
    await updateSideExpense.execute(guy(), sideExpense(tripId, { sideExpenseId: taxi, amount: "0.05", note: "แท็กซี่", spentOn: "2027-01-01", chargedTo: "some", member: [memberIdOf("Guy"), memberIdOf("น้อง")], categoryId: "transport" }));

    const asTon = await listSideExpensesFor(ton(), tripId);
    expect(asTon?.canRecord).toBe(true);
    expect(asTon?.sideExpenses.map((s) => s.sideExpenseId)).toEqual([snacks, taxi]);
    expect(asTon?.sideExpenses.every((s) => !s.canManage)).toBe(true);
    expect(asTon?.sideExpenses[1]).toEqual({
      sideExpenseId: taxi,
      title: "ค่านวด",
      satang: 5,
      spentOn: "2027-01-01",
      category: { categoryId: "transport", name: getStrings().expenses.categories.transport, defaultKey: "transport" },
      note: "แท็กซี่",
      paidBy: { memberId: memberIdOf("Guy"), displayName: "Guy" },
      recordedAt: "2027-01-01T03:00:00.000Z",
      isEdited: true,
      shares: [
        { member: { memberId: memberIdOf("Guy"), displayName: "Guy" }, satang: 3 },
        { member: { memberId: memberIdOf("น้อง"), displayName: "น้อง" }, satang: 2 },
      ],
      shareCount: 2,
      forViewer: { role: "none" },
      chargedToAll: false,
      canManage: false,
    });
    expect(asTon?.sideExpenses[0]).toEqual(expect.objectContaining({ satang: 4000, chargedToAll: true, isEdited: false }));

    // What each one means for the viewer: their share, or what the others owe them back.
    expect(asTon?.sideExpenses.map((s) => s.forViewer)).toEqual([{ role: "share", satang: 1000 }, { role: "none" }]);
    expect(asTon?.sideExpenses[0]?.shareCount).toBe(4);

    const asGuy = await listSideExpensesFor(guy(), tripId);
    expect(asGuy?.sideExpenses.map((s) => s.canManage)).toEqual([false, true]);
    // Guy paid 5 satang and has 3 of it himself: 2 comes back.
    expect(asGuy?.sideExpenses.map((s) => s.forViewer)).toEqual([{ role: "share", satang: 1000 }, { role: "paid", owedBackSatang: 2 }]);
    // แพร paid ฿40 across all four, her own ฿10 included: ฿30 comes back.
    expect((await listSideExpensesFor(prae(), tripId))?.sideExpenses[0]?.forViewer).toEqual({ role: "paid", owedBackSatang: 3000 });
    expect(asGuy?.sideExpenses[1]?.paidBy).toEqual({ memberId: memberIdOf("Guy"), displayName: "Guy", isViewer: true });

    expect(await listSideExpensesFor(stranger(), tripId)).toBeNull();
    expect(await listSideExpensesFor(as(null), tripId)).toBeNull();
    expect(await listSideExpensesFor(guy(), "../x")).toBeNull();

    fake.tables("trips")[0]!.closedAt = "2027-05-01T00:00:00.000Z";
    const closed = await listSideExpensesFor(guy(), tripId);
    expect(closed?.canRecord).toBe(false);
    expect(closed?.sideExpenses.map((s) => s.canManage)).toEqual([false, false]);
  });

  it("a payer outside the split is owed the whole amount back", async () => {
    const { tripId } = await newTrip();
    await recordSideExpense.execute(guy(), sideExpense(tripId, { amount: "30.01", chargedTo: "some", member: [memberIdOf("แพร"), memberIdOf("ต้น")] }));
    const [asGuy, asTon, asPrae] = await Promise.all([guy(), ton(), prae()].map((ctx) => listSideExpensesFor(ctx, tripId)));
    expect(asGuy?.sideExpenses[0]?.forViewer).toEqual({ role: "paid", owedBackSatang: 3001 });
    // 3,001 satang across ต้น and แพร in join order: ต้น gets the leftover satang.
    expect(asTon?.sideExpenses[0]?.forViewer).toEqual({ role: "share", satang: 1501 });
    expect(asPrae?.sideExpenses[0]?.forViewer).toEqual({ role: "share", satang: 1500 });
  });

  it("one Side expense: for every Member, with the edit form only for the Member who recorded it", async () => {
    const { tripId } = await newTrip();
    const { sideExpenseId } = await recordSideExpense.execute(guy(), sideExpense(tripId, { amount: "90", chargedTo: "some", member: [memberIdOf("Guy"), memberIdOf("น้อง")] }));

    const seen = await getSideExpenseFor(ton(), tripId, sideExpenseId);
    expect(seen?.sideExpense).toEqual(expect.objectContaining({ sideExpenseId, title: "ค่านวด", satang: 9000, canManage: false }));
    expect(seen?.form).toBeNull();
    expect(seen?.canRecord).toBe(true);

    const mine = await getSideExpenseFor(guy(), tripId, sideExpenseId);
    expect(mine?.sideExpense.canManage).toBe(true);
    expect(mine?.form).toEqual(
      expect.objectContaining({
        members: ["ต้น", "แพร", "Guy", "น้อง"].map((name) => expect.objectContaining({ memberId: memberIdOf(name), displayName: name })),
        defaultCategoryId: "food",
        today: "2027-01-01",
        // The form sends one `member` per chosen person, so the stored split comes as memberIds.
        initial: { title: "ค่านวด", satang: 9000, spentOn: "2027-01-01", categoryId: "food", memberIds: [memberIdOf("Guy"), memberIdOf("น้อง")] },
      }),
    );

    expect(await getSideExpenseFor(stranger(), tripId, sideExpenseId)).toBeNull();
    expect(await getSideExpenseFor(guy(), tripId, "missing")).toBeNull();
    const other = await createTrip.execute(guy(), {
      details: { name: "อื่น", destination: "Bangkok", startDate: "2027-04-03", endDate: "2027-04-07" },
      look: { code: "BKK", theme: { kind: "preset", id: "tomato" }, sticker: "tokyo_tower" },
      promptPayId: "0811111111",
    });
    expect(await getSideExpenseFor(guy(), other.tripId, sideExpenseId)).toBeNull();

    fake.tables("trips").find((t) => t.$id === tripId)!.closedAt = "2027-05-01T00:00:00.000Z";
    const closed = await getSideExpenseFor(guy(), tripId, sideExpenseId);
    expect(closed?.canRecord).toBe(false);
    expect(closed?.sideExpense.canManage).toBe(false);
    expect(closed?.form).toBeNull();
  });

  it("the new form: for any Member of an open Trip", async () => {
    const { tripId } = await newTrip();
    const form = await getNewSideExpenseFor(guy(), tripId);
    expect(form?.members.map((m) => m.displayName)).toEqual(["ต้น", "แพร", "Guy", "น้อง"]);
    expect(form?.categories.map((c) => c.categoryId)).toEqual(["food", "drinks", "stay", "transport", "activities", "other"]);
    expect(form?.defaultCategoryId).toBe("food");
    expect(await getNewSideExpenseFor(stranger(), tripId)).toBeNull();
    fake.tables("trips")[0]!.closedAt = "2027-05-01T00:00:00.000Z";
    expect(await getNewSideExpenseFor(guy(), tripId)).toBeNull();
  });
});

describe("sideExpenseNets", () => {
  it("is each Member's paid minus share, so the Members involved always add up to zero", async () => {
    const { tripId } = await newTrip();
    await recordSideExpense.execute(guy(), sideExpense(tripId, { amount: "0.05", chargedTo: "some", member: [memberIdOf("Guy"), memberIdOf("น้อง")] }));
    await recordSideExpense.execute(prae(), sideExpense(tripId, { amount: "30", chargedTo: "some", member: [memberIdOf("Guy")] }));
    const nets = await sideExpenseNetsFor(fake.db, tripId);
    // Guy: paid 5, shares 3 + 3,000. น้อง: share 2. แพร: paid 3,000 for Guy alone.
    expect(Object.fromEntries([...nets].map(([id, satang]) => [fake.tables("members").find((m) => m.$id === id)!.name, satang]))).toEqual({
      Guy: 5 - 3 - 3000,
      น้อง: -2,
      แพร: 3000,
    });
    expect([...nets.values()].reduce((a, b) => a + b, 0)).toBe(0);
  });
});

describe("one transaction", () => {
  it("writes nothing when the Change history write fails", async () => {
    const { tripId } = await newTrip();
    const failing = fakeTablesDb({ failOnCreate: (tableId) => tableId === "change_history" });
    for (const id of ["trips", "members", "pool_wallets", "payments"]) failing.tables(id).push(...fake.tables(id));
    const ctx = { actor: { userId: GUY, name: "Guy" }, db: failing.db };
    await expect(recordSideExpense.execute(ctx, sideExpense(tripId))).rejects.toThrow();
    expect(failing.tables("side_expenses")).toEqual([]);
    expect(failing.tables("side_expense_shares")).toEqual([]);
  });
});
