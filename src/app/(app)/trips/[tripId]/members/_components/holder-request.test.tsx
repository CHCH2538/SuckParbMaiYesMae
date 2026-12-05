// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ActionResult } from "@/lib/action-result";
import { getStrings } from "@/strings";

const acceptMoneyHolderAction = vi.fn<(input: unknown) => Promise<ActionResult>>();
vi.mock("../actions", () => ({ acceptMoneyHolderAction: (input: unknown) => acceptMoneyHolderAction(input), declineMoneyHolderRequestAction: vi.fn() }));
const { HolderRequest } = await import("./holder-request");

const r = getStrings().members.request;
const fresh = getStrings().signIn.fresh;
const REAUTH_HREF = "/auth/line/start?returnTo=%2Ftrips%2Ft1%2Fmembers&fresh=1";

afterEach(cleanup);

describe("HolderRequest: accepting needs a fresh LINE sign-in (SUC-48)", () => {
  it("on a sign-in too old, says why and offers LINE, coming back to this screen", async () => {
    acceptMoneyHolderAction.mockResolvedValueOnce({ ok: false, error: "invalid", issues: [{ path: "signIn", code: "reauth" }] });
    render(<HolderRequest tripId="t1" request={{ requestedBy: "ต้น", currentHolder: "ต้น" }} reauthHref={REAUTH_HREF} />);
    fireEvent.change(screen.getByLabelText(r.promptPay), { target: { value: "0899991234" } });
    await act(async () => fireEvent.click(screen.getByRole("button", { name: r.accept })));

    expect(screen.getByText(fresh.holderAccept)).toBeTruthy();
    expect(screen.getByRole("link", { name: fresh.button }).getAttribute("href")).toBe(REAUTH_HREF);
    // Not a bad number: the field shows no error.
    expect(screen.queryByText(r.promptPayError)).toBeNull();
  });
});

describe("HolderRequest: PromptPay can't be saved right now (SUC-53)", () => {
  it("says to try again later, not that the number is wrong", async () => {
    acceptMoneyHolderAction.mockResolvedValueOnce({ ok: false, error: "invalid", issues: [{ path: "promptPayId", code: "unavailable" }] });
    render(<HolderRequest tripId="t1" request={{ requestedBy: "ต้น", currentHolder: "ต้น" }} reauthHref={REAUTH_HREF} />);
    fireEvent.change(screen.getByLabelText(r.promptPay), { target: { value: "0899991234" } });
    await act(async () => fireEvent.click(screen.getByRole("button", { name: r.accept })));

    expect(screen.getByText("บันทึกพร้อมเพย์ไม่ได้ตอนนี้ ลองใหม่ภายหลัง")).toBeTruthy();
    expect(screen.queryByText(r.promptPayError)).toBeNull();
  });
});
