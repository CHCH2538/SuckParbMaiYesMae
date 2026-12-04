import { beforeEach, describe, expect, it, vi } from "vitest";

const revalidatePath = vi.fn();
vi.mock("next/cache", () => ({ revalidatePath: (...args: unknown[]) => revalidatePath(...args) }));
const runAction = vi.fn();
vi.mock("@/server/data", () => ({ getDataContext: async () => ({}), runAction: (...args: unknown[]) => runAction(...args) }));
const isClosedTripFor = vi.fn(async () => false);
vi.mock("@/server/data/pool-expenses", () => ({ isClosedTripFor: () => isClosedTripFor() }));
vi.mock("@/server/data/advances", () => ({
  recordAdvance: { name: "recordAdvance" },
  updateAdvance: { name: "updateAdvance" },
  deleteAdvance: { name: "deleteAdvance" },
  approveAdvance: { name: "approveAdvance" },
  rejectAdvance: { name: "rejectAdvance" },
  recordAdvanceRepayment: { name: "recordAdvanceRepayment" },
}));

const {
  approveAdvanceAction,
  deleteAdvanceAction,
  recordAdvanceAction,
  recordAdvanceRepaymentAction,
  rejectAdvanceAction,
  updateAdvanceAction,
} = await import("./actions");

const form = (entries: Array<[string, string]>) => {
  const data = new FormData();
  for (const [k, v] of entries) data.append(k, v);
  return data;
};

const expenseForm = form([
  ["title", "ค่าแท็กซี่"],
  ["amount", "500"],
  ["spentOn", "2027-01-01"],
  ["categoryId", "transport"],
  ["note", ""],
  ["chargedTo", "some"],
  ["member", "m1"],
  ["member", "m2"],
  // Never read: the server decides these.
  ["paidByMemberId", "m9"],
  ["advanceStatus", "approved"],
]);
const expenseInput = { title: "ค่าแท็กซี่", amount: "500", spentOn: "2027-01-01", categoryId: "transport", note: "", chargedTo: "some", member: ["m1", "m2"] };

beforeEach(() => {
  runAction.mockReset();
  revalidatePath.mockReset();
  isClosedTripFor.mockResolvedValue(false);
});

describe("Advance actions", () => {
  it("record: sends the form as text, never who paid or the status, and returns the new Advance", async () => {
    runAction.mockResolvedValue({ ok: true, data: { expenseId: "x1" } });
    expect(await recordAdvanceAction("t1", null, expenseForm)).toEqual({ ok: true, data: { expenseId: "x1" } });
    expect(runAction).toHaveBeenCalledWith({ name: "recordAdvance" }, { tripId: "t1", ...expenseInput });
    expect(revalidatePath).toHaveBeenCalledWith("/trips/[tripId]", "layout");
  });

  it("update and delete: the bound tripId, expenseId and version, and the form", async () => {
    runAction.mockResolvedValue({ ok: true, data: undefined });
    expect(await updateAdvanceAction("t1", "x1", "0123456789abcdef", null, expenseForm)).toEqual({ ok: true, data: undefined });
    expect(runAction).toHaveBeenLastCalledWith({ name: "updateAdvance" }, { tripId: "t1", expenseId: "x1", version: "0123456789abcdef", ...expenseInput });
    expect(await deleteAdvanceAction("t1", "x1", "0123456789abcdef")).toEqual({ ok: true, data: undefined });
    expect(runAction).toHaveBeenLastCalledWith({ name: "deleteAdvance" }, { tripId: "t1", expenseId: "x1", version: "0123456789abcdef" });
  });

  it("approve, reject with a reason, and repay with an amount and a day", async () => {
    runAction.mockResolvedValue({ ok: true, data: undefined });
    await approveAdvanceAction("t1", "x1", "0123456789abcdef");
    expect(runAction).toHaveBeenLastCalledWith({ name: "approveAdvance" }, { tripId: "t1", expenseId: "x1", version: "0123456789abcdef" });
    await rejectAdvanceAction("t1", "x1", "0123456789abcdef", null, form([["reason", "ยอดผิด"]]));
    expect(runAction).toHaveBeenLastCalledWith({ name: "rejectAdvance" }, { tripId: "t1", expenseId: "x1", version: "0123456789abcdef", reason: "ยอดผิด" });
    runAction.mockResolvedValue({ ok: true, data: { repaymentId: "r1", owedSatang: 30_000 } });
    expect(await recordAdvanceRepaymentAction("t1", "x1", "0123456789abcdef", null, form([["amount", "200"], ["paidOn", "2027-01-02"]]))).toEqual({
      ok: true,
      data: { owedSatang: 30_000 },
    });
    expect(runAction).toHaveBeenLastCalledWith({ name: "recordAdvanceRepayment" }, { tripId: "t1", expenseId: "x1", version: "0123456789abcdef", amount: "200", paidOn: "2027-01-02" });
  });

  it("passes field errors through, and says the Trip is Closed when that is why it was refused", async () => {
    runAction.mockResolvedValue({ ok: false, error: "invalid", issues: [{ path: "receipt", code: "receipt-required" }] });
    expect(await approveAdvanceAction("t1", "x1", "0123456789abcdef")).toEqual({ ok: false, error: "invalid", issues: [{ path: "receipt", code: "receipt-required" }] });
    expect(revalidatePath).not.toHaveBeenCalled();
    runAction.mockResolvedValue({ ok: false, error: "forbidden" });
    expect(await deleteAdvanceAction("t1", "x1", "0123456789abcdef")).toEqual({ ok: false, error: "forbidden" });
    isClosedTripFor.mockResolvedValue(true);
    expect(await deleteAdvanceAction("t1", "x1", "0123456789abcdef")).toEqual({ ok: false, error: "closed" });
  });
});
