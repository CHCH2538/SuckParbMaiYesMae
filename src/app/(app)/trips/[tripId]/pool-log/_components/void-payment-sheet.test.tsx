// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type { FormAction } from "../../collections/_components/types";
import { VoidPaymentSheet } from "./void-payment-sheet";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));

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

const PAYMENT = { memberName: "กาย", collectionNumber: 1, satang: 1_000_000, method: "cash" as const, receivedDate: "2027-01-15" };

function renderSheet(action: FormAction = vi.fn<FormAction>(async () => ({ ok: true, data: undefined }))) {
  render(<VoidPaymentSheet payment={PAYMENT} action={action} closeHref="/trips/t1/pool-log" collectionHref="/trips/t1/collections/c1" />);
  return action as ReturnType<typeof vi.fn<FormAction>>;
}

const submit = async () => {
  await act(async () => {
    fireEvent.submit(document.querySelector("form")!);
  });
};

describe("VoidPaymentSheet (SUC-56 M5)", () => {
  it("says which payment, what voiding does, and offers the Collection and the void", () => {
    renderSheet();
    expect(screen.getByRole("dialog", { name: "กาย จ่ายรอบที่ 1" })).toBeTruthy();
    expect(screen.getByText(/เงินสด · ได้รับ 15 ม\.ค\./)).toBeTruthy();
    expect(screen.getByText(/จะไม่นับในกองกลางและยอดของกายอีก/)).toBeTruthy();
    expect(screen.getByRole("link", { name: "ดูรอบเก็บเงิน" }).getAttribute("href")).toBe("/trips/t1/collections/c1");
    expect(screen.getByRole("button", { name: "ยกเลิกรายการนี้" })).toBeTruthy();
  });

  it("sends the reason, which may be empty", async () => {
    const action = renderSheet();
    fireEvent.change(screen.getByLabelText("เหตุผล (ไม่ใส่ก็ได้)"), { target: { value: "กดบันทึกซ้ำ" } });
    await submit();
    expect(action.mock.calls[0]![1].get("reason")).toBe("กดบันทึกซ้ำ");
  });

  it("says when it can't be voided any more, and leaves only the way out", async () => {
    renderSheet(vi.fn<FormAction>(async () => ({ ok: false, error: "forbidden" })));
    await submit();
    expect(screen.getByRole("alert").textContent).toContain("ยกเลิกรายการนี้ไม่ได้แล้ว");
    expect(screen.queryByRole("button", { name: "ยกเลิกรายการนี้" })).toBeNull();
    expect(screen.getByRole("link", { name: "ปิด" })).toBeTruthy();
  });

  it("says when the Settlement started meanwhile", async () => {
    renderSheet(vi.fn<FormAction>(async () => ({ ok: false, error: "invalid", issues: [{ path: "payment", code: "settling" }] })));
    await submit();
    expect(screen.getByRole("alert").textContent).toContain("ตอนนี้กำลังเคลียร์เงินอยู่ ยกเลิกรายการไม่ได้แล้ว");
    expect(screen.queryByRole("button", { name: "ยกเลิกรายการนี้" })).toBeNull();
  });

  it("shows a too-long reason under its field", async () => {
    renderSheet(vi.fn<FormAction>(async () => ({ ok: false, error: "invalid", issues: [{ path: "reason", code: "too_big" }] })));
    await submit();
    expect(screen.getByText("เหตุผลยาวไป ใช้ไม่เกิน 200 ตัวอักษร")).toBeTruthy();
  });

  it("says when it failed, so it can be tried again", async () => {
    renderSheet(vi.fn<FormAction>(async () => ({ ok: false, error: "failed" })));
    await submit();
    expect(screen.getByRole("alert").textContent).toContain("ยกเลิกไม่สำเร็จ ลองอีกครั้ง");
    expect(screen.getByRole("button", { name: "ยกเลิกรายการนี้" })).toBeTruthy();
  });
});
