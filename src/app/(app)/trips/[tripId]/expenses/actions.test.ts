import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
const redirect = vi.fn((url: string) => {
  throw new Error(`redirect ${url}`);
});
vi.mock("next/navigation", () => ({ redirect: (url: string) => redirect(url) }));
const runAction = vi.fn();
vi.mock("@/server/data", () => ({ getDataContext: async () => ({}), runAction: (...args: unknown[]) => runAction(...args) }));
const isClosedTripFor = vi.fn(async () => false);
vi.mock("@/server/data/pool-expenses", () => ({
  addExpenseCategory: { name: "addExpenseCategory" },
  deletePoolExpense: { name: "deletePoolExpense" },
  recordPoolExpense: { name: "recordPoolExpense" },
  updatePoolExpense: { name: "updatePoolExpense" },
  isClosedTripFor: () => isClosedTripFor(),
}));

const { addExpenseCategoryAction, deletePoolExpenseAction, recordPoolExpenseAction, updatePoolExpenseAction } = await import("./actions");

const form = (entries: Array<[string, string]>) => {
  const data = new FormData();
  for (const [k, v] of entries) data.append(k, v);
  return data;
};

beforeEach(() => {
  runAction.mockReset();
  isClosedTripFor.mockResolvedValue(false);
});

describe("Pool expense actions", () => {
  it("sends the form as text, with every chosen Member, and nothing about shares", async () => {
    runAction.mockResolvedValue({ ok: false, error: "invalid", issues: [] });
    await recordPoolExpenseAction(
      "t1",
      null,
      form([
        ["title", "ราเมน"],
        ["amount", "1,500"],
        ["spentOn", "2027-01-01"],
        ["categoryId", "food"],
        ["note", ""],
        ["chargedTo", "some"],
        ["member", "m1"],
        ["member", "m3"],
        ["share", "999"],
      ]),
    );
    expect(runAction).toHaveBeenCalledWith(
      { name: "recordPoolExpense" },
      { tripId: "t1", title: "ราเมน", amount: "1,500", spentOn: "2027-01-01", categoryId: "food", note: "", chargedTo: "some", member: ["m1", "m3"] },
    );
  });

  it("says the Trip is Closed when that is why it was refused; otherwise keeps the refusal", async () => {
    runAction.mockResolvedValue({ ok: false, error: "forbidden" });
    expect(await deletePoolExpenseAction("t1", "x1")).toEqual({ ok: false, error: "forbidden" });
    isClosedTripFor.mockResolvedValue(true);
    expect(await deletePoolExpenseAction("t1", "x1")).toEqual({ ok: false, error: "closed" });
  });

  it("goes back with a one-time toast: recorded and deleted to the Pool log, edited to the expense", async () => {
    runAction.mockResolvedValue({ ok: true, data: { expenseId: "x1" } });
    await expect(recordPoolExpenseAction("t1", null, form([]))).rejects.toThrow(/^redirect \/trips\/t1\/pool-log\?added=1$/);
    await expect(updatePoolExpenseAction("t1", "x1", null, form([]))).rejects.toThrow(/^redirect \/trips\/t1\/expenses\/x1\?edited=1$/);
    runAction.mockResolvedValue({ ok: true, data: undefined });
    await expect(deletePoolExpenseAction("t1", "x1")).rejects.toThrow(/^redirect \/trips\/t1\/pool-log\?deletedExpense=1$/);
  });

  it("turns a name the Trip already has into `duplicate` with its id", async () => {
    runAction.mockResolvedValueOnce({ ok: true, data: { duplicateOf: "food" } });
    expect(await addExpenseCategoryAction("t1", "อาหาร")).toEqual({ ok: false, error: "duplicate", existingId: "food" });
    runAction.mockResolvedValueOnce({ ok: true, data: { category: { categoryId: "c9", name: "ช้อปปิ้ง" } } });
    expect(await addExpenseCategoryAction("t1", "ช้อปปิ้ง")).toEqual({ ok: true, data: { categoryId: "c9", name: "ช้อปปิ้ง" } });
  });
});
