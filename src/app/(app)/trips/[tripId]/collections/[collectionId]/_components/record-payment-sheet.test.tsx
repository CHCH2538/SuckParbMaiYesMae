// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type { FormAction } from "../../_components/types";
import { RecordPaymentSheet } from "./record-payment-sheet";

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

const ok: FormAction = async () => ({ ok: true, data: undefined });

function renderSheet(action = vi.fn(ok), holderName?: string) {
  render(
    <RecordPaymentSheet
      holderName={holderName}
      member={{ memberId: "m2", displayName: "กาย" }}
      owedSatang={1_000_000}
      today="2027-01-16"
      action={action}
      closeHref="/trips/t1/collections/c1"
      requestKey="3f2b8c1e-9a4d-4e6f-8b7a-1c2d3e4f5a6b"
    />,
  );
  return action;
}

const amountInput = () => screen.getByLabelText("ได้รับ") as HTMLInputElement;

describe("RecordPaymentSheet", () => {
  it("starts at what is owed and says the Member will be paid", () => {
    renderSheet();
    expect(amountInput().value).toBe("10,000");
    expect(screen.getByText("ครบตามที่ต้องจ่าย กายจะเป็นจ่ายแล้ว")).toBeTruthy();
    expect(screen.getByRole("button", { name: "บันทึกว่ากายจ่าย ฿10,000" })).toBeTruthy();
  });

  it("says part paid and what is left when the amount is lower", () => {
    renderSheet();
    fireEvent.change(amountInput(), { target: { value: "5,000" } });
    expect(screen.getByText("น้อยกว่า ฿10,000 จะเป็นจ่ายบางส่วน · กายจะเหลือ ฿5,000")).toBeTruthy();
    expect(screen.getByRole("button", { name: "บันทึกว่ากายจ่าย ฿5,000" })).toBeTruthy();
  });

  it("says an overpayment is kept in their Balance", () => {
    renderSheet();
    fireEvent.change(amountInput(), { target: { value: "12,000" } });
    expect(screen.getByText("ครบตามที่ต้องจ่าย กายจะเป็นจ่ายแล้ว · เกินมา ฿2,000 นับเข้ายอดของกาย")).toBeTruthy();
  });

  it("asks for an amount when the box is empty or not a number", () => {
    renderSheet();
    fireEvent.change(amountInput(), { target: { value: "" } });
    expect(screen.getByText("ใส่จำนวนเงินที่ได้รับ เช่น 5,000")).toBeTruthy();
    expect(screen.getByRole("button", { name: "บันทึกการจ่าย" })).toBeTruthy();
  });

  it("sends the form fields and shows issues under their fields", async () => {
    const action = renderSheet(
      vi.fn<FormAction>(async () => ({
        ok: false,
        error: "invalid",
        issues: [
          { path: "method", code: "required" },
          { path: "receivedDate", code: "future" },
          { path: "note", code: "too_big" },
        ],
      })),
    );
    fireEvent.change(screen.getByLabelText("หมายเหตุ (ไม่ใส่ก็ได้)"), { target: { value: "ให้เงินสดที่ออฟฟิศ" } });
    await act(async () => {
      fireEvent.submit(document.querySelector("form")!);
    });
    const data = action.mock.calls[0]![1];
    expect(data.get("memberId")).toBe("m2");
    expect(data.get("amount")).toBe("10,000");
    expect(data.get("receivedDate")).toBe("2027-01-16");
    expect(data.get("note")).toBe("ให้เงินสดที่ออฟฟิศ");
    // SUC-56 M5: the one-time key, so a second send saves nothing twice.
    expect(data.get("requestKey")).toBe("3f2b8c1e-9a4d-4e6f-8b7a-1c2d3e4f5a6b");

    expect(screen.getByRole("alert").textContent).toContain("แก้ 3 ช่องก่อนบันทึก");
    expect(screen.getByText("เลือกว่าจ่ายยังไง")).toBeTruthy();
    expect(screen.getByText("วันที่ได้รับต้องเป็นวันนี้หรือก่อนหน้า")).toBeTruthy();
    expect(screen.getByText("หมายเหตุยาวไป ใช้ไม่เกิน 200 ตัวอักษร")).toBeTruthy();
  });

  it("ties the method error to the choices, and moves focus there", async () => {
    renderSheet(vi.fn<FormAction>(async () => ({ ok: false, error: "invalid", issues: [{ path: "method", code: "required" }] })));
    const form = document.querySelector("form")!;
    fireEvent.keyDown(form);
    await act(async () => {
      fireEvent.submit(form);
    });
    const group = screen.getByRole("radiogroup", { name: "จ่ายยังไง" });
    expect(group.getAttribute("aria-invalid")).toBe("true");
    const error = document.getElementById(group.getAttribute("aria-describedby")!);
    expect(error?.textContent).toBe("เลือกว่าจ่ายยังไง");
    expect(document.activeElement).toBe(screen.getByRole("radio", { name: "โอนเข้าบัญชี" }));
    expect(document.activeElement?.getAttribute("aria-describedby")).toBe(error?.id);
  });

  it("keeps the chosen method after a submit that returns errors", async () => {
    const action = renderSheet(
      vi.fn<FormAction>(async () => ({ ok: false, error: "invalid", issues: [{ path: "note", code: "too_big" }] })),
    );
    fireEvent.click(screen.getByRole("radio", { name: "เงินสด" }));
    await act(async () => {
      fireEvent.submit(document.querySelector("form")!);
    });
    expect(action.mock.calls[0]![1].get("method")).toBe("cash");
    expect(screen.getByRole("radio", { name: "เงินสด" }).getAttribute("aria-checked")).toBe("true");
  });

  it("offers the two ways to pay as one choice", () => {
    renderSheet();
    const group = screen.getByRole("radiogroup", { name: "จ่ายยังไง" });
    expect(group).toBeTruthy();
    expect(screen.getByRole("radio", { name: "โอนเข้าบัญชี" })).toBeTruthy();
    expect(screen.getByRole("radio", { name: "เงินสด" })).toBeTruthy();
  });

  it("names the Money holder's account when holderName is given", () => {
    renderSheet(vi.fn(ok), "แพร");
    expect(screen.getByRole("radio", { name: "โอนเข้าบัญชีแพร" })).toBeTruthy();
  });

  it("starts at what is left for a part payment (the page passes remainingSatang)", () => {
    render(
      <RecordPaymentSheet
        member={{ memberId: "m2", displayName: "กาย" }}
        owedSatang={500_000}
        today="2027-01-16"
        action={vi.fn(ok)}
        closeHref="/c1"
        requestKey="3f2b8c1e-9a4d-4e6f-8b7a-1c2d3e4f5a6b"
      />,
    );
    expect(amountInput().value).toBe("5,000");
    expect(screen.getByText("ครบตามที่ต้องจ่าย กายจะเป็นจ่ายแล้ว")).toBeTruthy();
  });
});
