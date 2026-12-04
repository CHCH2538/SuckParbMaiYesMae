// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { DeleteExpenseSheet } from "./delete-expense-sheet";
import type { ExpenseFormAction } from "./types";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

beforeAll(() => {
  // The sheet (vaul) asks for these; jsdom has neither.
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

function renderSheet<A extends ExpenseFormAction>(action: A): A {
  render(
    <DeleteExpenseSheet
      expense={{ expenseId: "x4", title: "ราเมนอิจิรัน", satang: 594_000 }}
      action={action}
      closeHref="/trips/t1/expenses/x4"
    />,
  );
  return action;
}

const confirm = () =>
  act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "ลบรายจ่ายนี้" }));
  });

describe("DeleteExpenseSheet", () => {
  it("names the expense, says the money goes back to the Pool wallet, and cancels back", () => {
    renderSheet(vi.fn<ExpenseFormAction>());
    expect(screen.getByRole("heading", { name: "ลบรายจ่าย ราเมนอิจิรัน?" })).toBeTruthy();
    expect(
      screen.getByText("เงิน ฿5,940 จะกลับเข้ากองกลาง และยอดของคนที่หารจะเปลี่ยน ยังดูได้ในประวัติการแก้ไข"),
    ).toBeTruthy();
    expect(screen.getByRole("link", { name: "ยกเลิก" }).getAttribute("href")).toBe("/trips/t1/expenses/x4");
  });

  it("confirms with the danger button, like deleting a Collection (B-23)", () => {
    renderSheet(vi.fn<ExpenseFormAction>());
    expect(screen.getByRole("button", { name: "ลบรายจ่ายนี้" }).className).toContain("bg-tomato");
  });

  it("calls the bound action with no fields", async () => {
    const action = renderSheet(vi.fn<ExpenseFormAction>(async () => ({ ok: true, data: undefined })));
    await confirm();
    expect(action).toHaveBeenCalledTimes(1);
    expect([...(action.mock.calls[0]![1] as FormData).keys()]).toEqual([]);
  });

  it("only offers to close when the viewer can't delete any more", async () => {
    renderSheet(vi.fn<ExpenseFormAction>(async () => ({ ok: false, error: "forbidden" })));
    await confirm();
    expect(screen.getByRole("alert").textContent).toBe("ลบรายการนี้ไม่ได้แล้ว เพราะตอนนี้คุณไม่ได้เป็นคนจัดการเงินของทริป");
    expect(screen.queryByRole("button", { name: "ลบรายจ่ายนี้" })).toBeNull();
    const close = screen.getByRole("link", { name: "ปิด" });
    expect(document.activeElement).toBe(close);
  });

  it("says the Trip is Closed in its own line", async () => {
    renderSheet(vi.fn<ExpenseFormAction>(async () => ({ ok: false, error: "closed" })));
    await confirm();
    expect(screen.getByRole("alert").textContent).toBe("ทริปนี้ปิดแล้ว เพิ่ม แก้ไข หรือลบรายการเงินไม่ได้");
    expect(screen.getByRole("link", { name: "ปิด" })).toBeTruthy();
  });

  it("shows the generic line on failure and lets them try again", async () => {
    renderSheet(vi.fn<ExpenseFormAction>(async () => ({ ok: false, error: "failed" })));
    await confirm();
    expect(screen.getByRole("alert").textContent).toBe("บันทึกไม่สำเร็จ ลองอีกครั้ง");
    expect(screen.getByRole("button", { name: "ลบรายจ่ายนี้" })).toBeTruthy();
  });
});
