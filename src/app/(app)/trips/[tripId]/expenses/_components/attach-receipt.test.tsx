// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { AttachReceiptField, AttachReceiptSheet } from "./attach-receipt";
import type { ExpenseActionResult, ExpenseFormAction } from "./types";

const replace = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace, refresh: vi.fn() }) }));

const shrunk = new File(["small"], "slip.jpg", { type: "image/jpeg" });
const prepare = vi.fn<(file: File) => Promise<File>>(async () => shrunk);
vi.mock("@/lib/slip-image", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/slip-image")>()),
  prepareSlipImage: (file: File) => prepare(file),
}));

beforeAll(() => {
  Object.assign(URL, { createObjectURL: () => "blob:http://localhost/r", revokeObjectURL: () => {} });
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
beforeEach(() => {
  prepare.mockClear();
  replace.mockClear();
});
afterEach(cleanup);

const photo = (size?: number) => {
  const file = new File(["x"], "IMG_0001.HEIC", { type: "image/heic" });
  if (size) Object.defineProperty(file, "size", { value: size });
  return file;
};
const pick = async (file = photo()) => {
  const input = document.querySelector<HTMLInputElement>('input[type="file"]')!;
  await act(async () => {
    fireEvent.change(input, { target: { files: [file] } });
  });
  return file;
};
const answering = (result: ExpenseActionResult) => vi.fn<ExpenseFormAction>(async () => result);

describe("AttachReceiptField", () => {
  it("shrinks the picked photo in the browser, then posts only that as `receipt`", async () => {
    const action = answering({ ok: true, data: undefined });
    render(<AttachReceiptField action={action} expenseTitle="ราเมน" />);
    const original = await pick();
    await waitFor(() => expect(action).toHaveBeenCalledTimes(1));
    expect(prepare).toHaveBeenCalledWith(original);
    const formData = action.mock.calls[0]![1];
    expect([...formData.keys()]).toEqual(["receipt"]);
    expect(formData.get("receipt")).toBe(shrunk);
    expect((await screen.findByRole("status")).textContent).toContain("แนบรูปแล้ว");
    // No detach in SUC-21: once attached it can only be replaced.
    expect(screen.queryByRole("button", { name: "เอารูปออก" })).toBeNull();
  });

  it("refuses a photo over 20 MB before shrinking or sending it", async () => {
    const action = answering({ ok: true, data: undefined });
    render(<AttachReceiptField action={action} expenseTitle="ราเมน" />);
    await pick(photo(20 * 1024 * 1024 + 1));
    expect(await screen.findByText("รูปใหญ่เกินไป เลือกรูปที่เล็กกว่า 20 MB")).toBeTruthy();
    expect(prepare).not.toHaveBeenCalled();
    expect(action).not.toHaveBeenCalled();
  });

  it("says not_image when the browser can't read the file, without sending it", async () => {
    prepare.mockRejectedValueOnce(new Error("not an image"));
    const action = answering({ ok: true, data: undefined });
    render(<AttachReceiptField action={action} expenseTitle="ราเมน" />);
    await pick();
    expect(await screen.findByText("ไฟล์นี้ไม่ใช่รูป เลือกรูปใบเสร็จ")).toBeTruthy();
    expect(action).not.toHaveBeenCalled();
  });

  it.each([
    [{ ok: false, error: "invalid", issues: [{ path: "receipt", code: "too_big" }] } satisfies ExpenseActionResult, "รูปใหญ่เกินไป เลือกรูปที่เล็กกว่า 20 MB"],
    [{ ok: false, error: "invalid", issues: [{ path: "receipt", code: "not_image" }] } satisfies ExpenseActionResult, "ไฟล์นี้ไม่ใช่รูป เลือกรูปใบเสร็จ"],
    [{ ok: false, error: "invalid", issues: [{ path: "receipt", code: "required" }] } satisfies ExpenseActionResult, "ใช้รูปนี้ไม่ได้ ลองรูปอื่น"],
    [{ ok: false, error: "closed" } satisfies ExpenseActionResult, "ทริปนี้ปิดแล้ว เพิ่ม แก้ไข หรือลบรายการเงินไม่ได้"],
  ])("shows the server's refusal in words (%o)", async (result, message) => {
    render(<AttachReceiptField action={answering(result)} expenseTitle="ราเมน" />);
    await pick();
    expect(await screen.findByText(message)).toBeTruthy();
    expect(screen.getByRole("status").textContent).toContain("อัปโหลดรูปไม่สำเร็จ");
  });

  it("retries the same photo after a failure, and can drop it", async () => {
    const action = vi.fn<ExpenseFormAction>(async () => ({ ok: false, error: "failed" }));
    render(<AttachReceiptField action={action} expenseTitle="ราเมน" />);
    const original = await pick();
    await screen.findByRole("button", { name: "ลองอีกครั้ง" });
    action.mockResolvedValueOnce({ ok: true, data: undefined });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "ลองอีกครั้ง" }));
    });
    await waitFor(() => expect(action).toHaveBeenCalledTimes(2));
    expect(prepare).toHaveBeenLastCalledWith(original);
    expect((await screen.findByRole("status")).textContent).toContain("แนบรูปแล้ว");
    cleanup();

    render(<AttachReceiptField action={answering({ ok: false, error: "failed" })} expenseTitle="ราเมน" />);
    await pick();
    fireEvent.click(await screen.findByRole("button", { name: "เอารูปออก" }));
    expect(screen.getByRole("button", { name: /แนบรูปใบเสร็จ/ })).toBeTruthy();
    expect(screen.queryByText("อัปโหลดรูปไม่สำเร็จ")).toBeNull();
  });

  it("shows the attached Receipt from the Members-only image route", () => {
    render(<AttachReceiptField action={vi.fn()} src="/api/trips/t1/expenses/x1/receipt" expenseTitle="ราเมน" />);
    expect(document.querySelector("img")?.getAttribute("src")).toBe("/api/trips/t1/expenses/x1/receipt");
    expect(screen.getByRole("button", { name: "เปลี่ยนรูป" })).toBeTruthy();
  });
});

describe("AttachReceiptSheet", () => {
  it("holds the field, and closing goes back to the expense", () => {
    render(<AttachReceiptSheet action={vi.fn()} expenseTitle="ราเมน" closeHref="/trips/t1/expenses/x1" />);
    const dialog = screen.getByRole("dialog", { name: "แนบรูปใบเสร็จ" });
    expect(dialog.querySelector('input[type="file"]')).toBeTruthy();
    expect(screen.getByRole("link", { name: "ปิด" }).getAttribute("href")).toBe("/trips/t1/expenses/x1");
  });
});
