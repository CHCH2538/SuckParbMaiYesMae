// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { ActionResult } from "@/lib/action-result";
import { getStrings } from "@/strings";

const cancelAction = vi.fn<(tripId: string) => Promise<ActionResult>>();
vi.mock("../[tripId]/promptpay/cancel-action", () => ({ cancelReceivingAccountChangeAction: (tripId: string) => cancelAction(tripId) }));

const { ReceivingAccountStatus } = await import("./receiving-account-status");

beforeAll(() => {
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
beforeEach(() => cancelAction.mockReset());
afterEach(cleanup);

const t = getStrings().receivingAccount.pending;
// 19:30 and 07:30 UTC: 02:30 on 7 Dec and 14:30 on 6 Dec in Bangkok.
const waiting = (canCancel: boolean) => ({
  last4: "5432",
  oldLast4: "5678",
  effectiveAt: "2026-12-06T19:30:00.000Z",
  requestedAt: "2026-12-06T07:30:00.000Z",
  requestedByName: "แพร",
  creatorName: "ต้น",
  canCancel,
});
const text = () => document.body.textContent ?? "";

describe("ReceivingAccountStatus (SUC-62 §4)", () => {
  it("§4a: the Money holder or Trip creator sees what waits, who asked and when, and can cancel", () => {
    render(<ReceivingAccountStatus tripId="t1" waiting={waiting(true)} />);
    expect(screen.getByText(t.title)).toBeTruthy();
    expect(text()).toContain("บัญชีใหม่ลงท้าย 5432 จะเริ่มใช้ 7 ธ.ค. 02:30 น. ระหว่างนี้ทุกคนยังโอนเข้าบัญชีเดิมลงท้าย 5678");
    expect(text()).toContain("แพรขอเปลี่ยนเมื่อ 6 ธ.ค. 14:30 น.");
    expect(text()).toContain(t.why);
    expect(screen.getByRole("button", { name: t.cancel })).toBeTruthy();
  });

  it("§4b: every other Member is told to keep paying the old account, and who can cancel; no button", () => {
    render(<ReceivingAccountStatus tripId="t1" waiting={waiting(false)} />);
    expect(screen.getByText(t.member.title)).toBeTruthy();
    expect(text()).toContain("โอนเข้าบัญชีเดิมลงท้าย 5678 ได้ตามปกติ บัญชีใหม่ลงท้าย 5432 เริ่มใช้ 7 ธ.ค. 02:30 น.");
    expect(text()).toContain("บอกแพรหรือต้นให้กดยกเลิก");
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("never shows more than the last 4 digits of either account", () => {
    render(<ReceivingAccountStatus tripId="t1" waiting={waiting(true)} />);
    expect(text()).not.toMatch(/\d{5,}/);
  });

  it("cancelling asks first, then says the old account stays", async () => {
    cancelAction.mockResolvedValueOnce({ ok: true, data: undefined });
    render(<ReceivingAccountStatus tripId="t1" waiting={waiting(true)} />);
    fireEvent.click(screen.getByRole("button", { name: t.cancel }));
    expect(screen.getByText(t.sheet.title)).toBeTruthy();
    expect(screen.getByText("บัญชีเดิมลงท้าย 5678 ใช้ต่อ สมาชิกทุกคนจะเห็นว่ายกเลิกแล้ว")).toBeTruthy();
    expect(cancelAction).not.toHaveBeenCalled();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: t.sheet.confirm })));
    expect(cancelAction).toHaveBeenCalledWith("t1");
    expect(await screen.findByText(t.cancelled)).toBeTruthy();
  });

  it("'ไม่ยกเลิก' closes the sheet and changes nothing", () => {
    render(<ReceivingAccountStatus tripId="t1" waiting={waiting(true)} />);
    fireEvent.click(screen.getByRole("button", { name: t.cancel }));
    fireEvent.click(screen.getByRole("button", { name: t.sheet.keep }));
    expect(cancelAction).not.toHaveBeenCalled();
  });

  it("says so when cancelling fails (taken effect, or cancelled by the other one)", async () => {
    cancelAction.mockResolvedValueOnce({ ok: false, error: "forbidden" });
    render(<ReceivingAccountStatus tripId="t1" waiting={waiting(true)} />);
    fireEvent.click(screen.getByRole("button", { name: t.cancel }));
    await act(async () => fireEvent.click(screen.getByRole("button", { name: t.sheet.confirm })));
    expect(await screen.findByText(t.cancelFailed)).toBeTruthy();
  });

  it("§4g: a change in the last 24 hours, for every Member", () => {
    render(<ReceivingAccountStatus tripId="t1" waiting={null} recent={{ name: "แพร", last4: "5432", changedAt: "2026-12-06T07:30:00.000Z" }} />);
    expect(text()).toContain("แพรเปลี่ยนบัญชีรับเงินเป็นบัญชีลงท้าย 5432 เมื่อ 6 ธ.ค. 14:30 น.");
  });

  it("shows nothing, and no extra status region, when nothing waits or changed lately", () => {
    const { container } = render(<ReceivingAccountStatus tripId="t1" waiting={null} recent={null} />);
    expect(container.innerHTML).toBe("");
  });
});
