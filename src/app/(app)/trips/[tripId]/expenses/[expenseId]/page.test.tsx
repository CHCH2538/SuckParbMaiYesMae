// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type { PoolExpenseView } from "@/server/data/pool-expenses";

class NotFound extends Error {}
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new NotFound();
  },
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));
const requireActor = vi.fn(async (returnTo: string) => ({ userId: "U1", name: returnTo }));
vi.mock("@/server/auth/session", () => ({ requireActor: (returnTo: string) => requireActor(returnTo) }));
vi.mock("@/server/data", () => ({ getDataContext: async () => ({}) }));
const getPoolExpenseFor = vi.fn<(ctx: unknown, tripId: string, expenseId: string) => Promise<PoolExpenseView | null>>(async () => null);
vi.mock("@/server/data/pool-expenses", () => ({
  getPoolExpenseFor: (ctx: unknown, tripId: string, expenseId: string) => getPoolExpenseFor(ctx, tripId, expenseId),
}));
vi.mock("../actions", () => ({
  addExpenseCategoryAction: async () => null,
  deletePoolExpenseAction: async () => null,
  updatePoolExpenseAction: async () => null,
}));

const { default: ExpensePage } = await import("./page");

const view = (manage: boolean): PoolExpenseView => ({
  expense: {
    expenseId: "x1",
    title: "ราเมน",
    satang: 10_000,
    spentOn: "2027-01-01",
    category: { categoryId: "food", name: "อาหาร", defaultKey: "food" },
    recordedBy: { memberId: "m2", displayName: "แพร" },
    recordedAt: "2027-01-01T03:00:00.000Z",
    isEdited: false,
    shares: [
      { member: { memberId: "m1", displayName: "ต้น", isViewer: true }, satang: 5_000 },
      { member: { memberId: "m2", displayName: "แพร" }, satang: 5_000 },
    ],
    chargedToAll: true,
    receipt: null,
    receiptWaiver: null,
    isIncomplete: true,
  },
  canManage: manage,
  canAttachReceipt: manage,
  canWaiveReceipt: manage,
  form: manage
    ? {
        members: [
          { memberId: "m1", displayName: "ต้น", isViewer: true },
          { memberId: "m2", displayName: "แพร" },
        ],
        categories: [{ categoryId: "food", name: "อาหาร", defaultKey: "food" }],
        defaultCategoryId: "food",
        today: "2027-01-02",
        poolSatang: 100_000,
        moneyHolderName: "แพร",
        canAddCategory: false,
        initial: { title: "ราเมน", satang: 10_000, spentOn: "2027-01-01", categoryId: "food", chargedTo: "all" },
      }
    : null,
});

const props = (query: Record<string, string> = {}) =>
  ({ params: Promise.resolve({ tripId: "t1", expenseId: "x1" }), searchParams: Promise.resolve(query) }) as PageProps<"/trips/[tripId]/expenses/[expenseId]">;

beforeAll(() => {
  // The sheets (vaul) ask for these; jsdom has neither.
  window.matchMedia ??= ((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  })) as typeof window.matchMedia;
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
});
afterEach(cleanup);

describe("Expense page (S13)", () => {
  it("asks for sign-in back to the expense, and is not found for anyone who isn't a Member or another Trip's expense", async () => {
    await expect(ExpensePage(props())).rejects.toBeInstanceOf(NotFound);
    expect(requireActor).toHaveBeenCalledWith("/trips/t1/expenses/x1");
    expect(getPoolExpenseFor).toHaveBeenLastCalledWith({}, "t1", "x1");
  });

  it("shows a Member the expense and its history, with no way to change it, even from the URL", async () => {
    getPoolExpenseFor.mockResolvedValue(view(false));
    render(await ExpensePage(props({ edit: "1", delete: "1" })));
    expect(screen.getByText("ราเมน")).toBeTruthy();
    expect(screen.getByRole("link", { name: /ประวัติการแก้ไข/ }).getAttribute("href")).toBe("/trips/t1/pool-log/history?record=x1");
    expect(screen.queryByRole("link", { name: /แก้ไขรายจ่าย/ })).toBeNull();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("gives the Trip creator or Money holder the edit and delete sheets", async () => {
    getPoolExpenseFor.mockResolvedValue(view(true));
    render(await ExpensePage(props()));
    expect(screen.getByRole("link", { name: /แก้ไขรายจ่าย/ }).getAttribute("href")).toBe("/trips/t1/expenses/x1?edit=1");
    cleanup();

    render(await ExpensePage(props({ edit: "1" })));
    expect(screen.getByRole("dialog", { name: "แก้ไขรายจ่าย" })).toBeTruthy();
    cleanup();

    render(await ExpensePage(props({ delete: "1" })));
    expect(screen.getByRole("dialog", { name: /ลบรายจ่าย ราเมน/ })).toBeTruthy();
  });

  it("goes Back where the person came from, keeping it through the sheets; anything else goes to the Pool log", async () => {
    getPoolExpenseFor.mockResolvedValue(view(true));
    const backOf = () => screen.getByRole("link", { name: "ย้อนกลับ" }).getAttribute("href");
    render(await ExpensePage(props({ from: "home" })));
    expect(backOf()).toBe("/trips/t1");
    expect(screen.getByRole("link", { name: /แก้ไขรายจ่าย/ }).getAttribute("href")).toBe("/trips/t1/expenses/x1?from=home&edit=1");
    cleanup();
    render(await ExpensePage(props({ from: "balance", member: "m2" })));
    expect(backOf()).toBe("/trips/t1/balance/m2");
    cleanup();
    render(await ExpensePage(props({ from: "balance", member: "../x" })));
    expect(backOf()).toBe("/trips/t1/pool-log");
  });

  it("says the edit was saved, once", async () => {
    getPoolExpenseFor.mockResolvedValue(view(true));
    render(await ExpensePage(props({ edited: "1" })));
    expect(await screen.findByText("บันทึกการแก้ไขแล้ว")).toBeTruthy();
  });
});
