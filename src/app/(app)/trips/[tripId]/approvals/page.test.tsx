// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ActionResult } from "@/lib/action-result";
import type { SlipToReview } from "@/server/data/slip-review";

class Redirect extends Error {}
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Redirect(to);
  },
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn(), replace: vi.fn() }),
}));
vi.mock("@/server/auth/session", () => ({ requireActor: vi.fn(async () => ({ userId: "U1", name: "แพร" })) }));
vi.mock("@/server/data", () => ({ getDataContext: async () => ({}) }));
type Queue = { slips: SlipToReview[]; isHolderChanging: boolean; holderName: string } | null;
const listSlipsToReviewFor = vi.fn(async (): Promise<Queue> => null);
vi.mock("@/server/data/slip-review", () => ({ listSlipsToReviewFor: () => listSlipsToReviewFor() }));
const confirmSlipAction = vi.fn<(...args: unknown[]) => Promise<ActionResult>>(async () => ({ ok: true, data: undefined }));
const rejectSlipAction = vi.fn<(...args: unknown[]) => Promise<ActionResult>>(async () => ({ ok: true, data: undefined }));
vi.mock("./actions", () => ({ confirmSlipAction, rejectSlipAction }));

// The bank tick is a Radix checkbox, which measures itself.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

const { default: ApprovalsPage } = await import("./page");

const props = (query: Record<string, string> = {}) =>
  ({ params: Promise.resolve({ tripId: "t1" }), searchParams: Promise.resolve(query) }) as PageProps<"/trips/[tripId]/approvals">;

const slip = (overrides: Partial<SlipToReview> = {}): SlipToReview => ({
  slipId: "s1",
  memberName: "นุ่น",
  collection: { id: "c1", number: 1, name: null },
  owedSatang: 1_000_000,
  sentAt: "2026-12-03T07:32:00.000Z",
  imageSrc: "/api/trips/t1/slips/s1/image",
  isUnchecked: false,
  holderChanged: false,
  needsBankCheck: false,
  isForEarlierHolder: false,
  ...overrides,
});
const queue = (slips: SlipToReview[], isHolderChanging = false): Queue => ({ slips, isHolderChanging, holderName: "แพร" });
const text = () => document.body.textContent ?? "";

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("Approvals page (S14)", () => {
  it("sends anyone but the Money holder to the Trip home", async () => {
    await expect(ApprovalsPage(props())).rejects.toThrow("/trips/t1");
  });

  it("is all clear when nothing waits", async () => {
    listSlipsToReviewFor.mockResolvedValueOnce(queue([]));
    render(await ApprovalsPage(props()));
    expect(screen.getByRole("heading", { name: "ไม่มีรายการรออนุมัติ" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "กลับหน้าทริป" }).getAttribute("href")).toBe("/trips/t1");
  });

  it("shows each Slip with what is owed, what was checked, and the two actions", async () => {
    listSlipsToReviewFor.mockResolvedValueOnce(queue([slip()]));
    render(await ApprovalsPage(props()));
    expect(screen.getByRole("heading", { name: "สลิปที่ต้องตรวจ (1)" })).toBeTruthy();
    expect(screen.getByRole("img", { name: "สลิปของนุ่น" }).getAttribute("src")).toBe("/api/trips/t1/slips/s1/image");
    expect(text()).toContain("฿10,000");
    expect(text()).toContain("QR นี้ยังไม่เคยใช้");
    expect(screen.getByRole("link", { name: "ได้รับเงินแล้ว" }).getAttribute("href")).toBe("/trips/t1/approvals?confirm=s1");
    expect(screen.getByRole("link", { name: "ไม่ผ่าน" }).getAttribute("href")).toBe("/trips/t1/approvals?reject=s1");
  });

  it("warns on an unreadable QR and on a holder change; a Slip for an earlier holder can only be rejected", async () => {
    listSlipsToReviewFor.mockResolvedValueOnce(
      queue([
        slip({ isUnchecked: true, holderChanged: true, needsBankCheck: true }),
        slip({ slipId: "s2", memberName: "กาย", isForEarlierHolder: true }),
      ]),
    );
    render(await ApprovalsPage(props()));
    expect(text()).toContain("อ่าน QR ไม่ได้");
    expect(text()).toContain("เปลี่ยนคนถือเงินหลังเปิดรอบนี้");
    expect(text()).toContain("ส่งถึงคนถือเงินคนก่อน");
    expect(screen.getAllByRole("link", { name: "ได้รับเงินแล้ว" })).toHaveLength(1);
    expect(screen.getAllByRole("link", { name: "ไม่ผ่าน" })).toHaveLength(2);
  });

  it("offers no actions while a new Money holder is asked", async () => {
    listSlipsToReviewFor.mockResolvedValueOnce(queue([slip()], true));
    render(await ApprovalsPage(props({ confirm: "s1" })));
    expect(text()).toContain("รอคนถือเงินคนใหม่ตอบรับก่อน");
    expect(screen.queryByRole("link", { name: "ได้รับเงินแล้ว" })).toBeNull();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("confirm sheet: starts at what is owed and says what the status will be", async () => {
    listSlipsToReviewFor.mockResolvedValueOnce(queue([slip()]));
    render(await ApprovalsPage(props({ confirm: "s1" })));
    const amount = screen.getByLabelText("ได้รับ") as HTMLInputElement;
    expect(amount.value).toBe("10,000");
    expect(text()).toContain("ตรงกับที่ต้องจ่าย = จ่ายครบ");
    fireEvent.change(amount, { target: { value: "6000" } });
    expect(text()).toContain("จ่ายบางส่วน · นุ่นจะเหลือ ฿4,000");
    fireEvent.change(amount, { target: { value: "12000" } });
    expect(text()).toContain("เกิน ฿2,000 นับเข้ายอดของนุ่น");
    expect(screen.queryByRole("checkbox")).toBeNull();
  });

  it("confirm sheet: a flagged Slip shows the bank tick and sends it", async () => {
    listSlipsToReviewFor.mockResolvedValueOnce(queue([slip({ holderChanged: true, needsBankCheck: true })]));
    render(await ApprovalsPage(props({ confirm: "s1" })));
    const tick = screen.getByRole("checkbox", { name: "ฉันเจอเงินก้อนนี้ในแอปธนาคารของฉันแล้ว" });
    fireEvent.click(tick);
    fireEvent.click(screen.getByRole("button", { name: "ยืนยัน ฿10,000" }));
    await waitFor(() => expect(confirmSlipAction).toHaveBeenCalled());
    const formData = confirmSlipAction.mock.calls[0]!.at(-1) as FormData;
    expect(confirmSlipAction.mock.calls[0]!.slice(0, 2)).toEqual(["t1", "s1"]);
    expect(formData.get("checkedBank")).toBe("true");
    expect(formData.get("amount")).toBe("10,000");
  });

  it("confirm sheet: says why the tick is needed, one line per cause, and never a wrong one", async () => {
    listSlipsToReviewFor.mockResolvedValueOnce(queue([slip({ isUnchecked: true, needsBankCheck: true })]));
    render(await ApprovalsPage(props({ confirm: "s1" })));
    expect(text()).toContain("อ่านสลิปนี้ไม่ได้ เลยเช็กไม่ได้ว่าสลิปนี้เคยใช้แล้วหรือยัง");
    expect(text()).toContain("หาเงินก้อนนี้ในแอปธนาคารของคุณให้เจอก่อนยืนยัน");
    expect(text()).not.toContain("เปลี่ยนคนถือเงินหลังเปิดเก็บ");
    expect(text()).not.toContain("ไม่ได้ผูกกับรอบเก็บเงินไหน");
    expect(text()).toContain("ถ้าโอนรวมของเพื่อนมาด้วย ยืนยันเฉพาะส่วนของนุ่น");
  });

  it("confirm sheet: the tick's error is tied to the checkbox", async () => {
    confirmSlipAction.mockResolvedValueOnce({ ok: false, error: "invalid", issues: [{ path: "checkedBank", code: "required" }] });
    listSlipsToReviewFor.mockResolvedValueOnce(queue([slip({ holderChanged: true, needsBankCheck: true })]));
    render(await ApprovalsPage(props({ confirm: "s1" })));
    fireEvent.click(screen.getByRole("button", { name: "ยืนยัน ฿10,000" }));
    const tick = await screen.findByRole("checkbox", { description: "ติ๊กก่อนว่าเจอเงินก้อนนี้ในแอปธนาคารแล้ว" });
    expect(tick.getAttribute("aria-invalid")).toBe("true");
  });

  it("confirm sheet: a Slip with no Collection starts empty and goes to the Balance", async () => {
    listSlipsToReviewFor.mockResolvedValueOnce(queue([slip({ collection: null, owedSatang: 0, needsBankCheck: true })]));
    render(await ApprovalsPage(props({ confirm: "s1" })));
    const amount = screen.getByLabelText("ได้รับ") as HTMLInputElement;
    expect(amount.value).toBe("");
    fireEvent.change(amount, { target: { value: "1500" } });
    expect(text()).toContain("นับเข้ายอดของนุ่นทั้งหมด");
    expect(screen.getByRole("checkbox")).toBeTruthy();
  });

  it("reject sheet: a quick pick fills an editable sentence and the preview", async () => {
    listSlipsToReviewFor.mockResolvedValueOnce(queue([slip()]));
    render(await ApprovalsPage(props({ reject: "s1" })));
    fireEvent.click(screen.getByRole("button", { name: "โอนผิดบัญชี" }));
    const field = screen.getByLabelText("เหตุผล (ต้องใส่)") as HTMLTextAreaElement;
    expect(field.value).toBe("ชื่อบัญชีคนรับในสลิปไม่ใช่แพร เช็กว่าโอนถูกบัญชีแล้วส่งสลิปใหม่ได้เลย");
    expect(text()).toContain("นุ่นจะเห็นแบบนี้");
    fireEvent.click(screen.getByRole("button", { name: "ไม่ผ่าน ส่งเหตุผล" }));
    await waitFor(() => expect(rejectSlipAction).toHaveBeenCalled());
    expect((rejectSlipAction.mock.calls[0]!.at(-1) as FormData).get("reason")).toBe(field.value);
  });

  it("reject sheet: shows the server's reason error", async () => {
    rejectSlipAction.mockResolvedValueOnce({ ok: false, error: "invalid", issues: [{ path: "reason", code: "required" }] });
    listSlipsToReviewFor.mockResolvedValueOnce(queue([slip()]));
    render(await ApprovalsPage(props({ reject: "s1" })));
    fireEvent.click(screen.getByRole("button", { name: "ไม่ผ่าน ส่งเหตุผล" }));
    expect(await screen.findByText("ใส่เหตุผลก่อน จะได้รู้ว่าต้องแก้อะไร")).toBeTruthy();
  });
});
