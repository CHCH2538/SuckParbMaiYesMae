// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ActionResult } from "@/lib/action-result";
import { getStrings } from "@/strings";

const acceptMoneyHolderAction = vi.fn<(input: unknown) => Promise<ActionResult>>();
vi.mock("../actions", () => ({ acceptMoneyHolderAction: (input: unknown) => acceptMoneyHolderAction(input), declineMoneyHolderRequestAction: vi.fn() }));
const { HolderRequest } = await import("./holder-request");

const r = getStrings().members.request;
const reauth = getStrings().reauth;
const REAUTH_HREF = "/auth/line/start?returnTo=%2Ftrips%2Ft1%2Fmembers&fresh=1";

afterEach(cleanup);

describe("HolderRequest: accepting needs a fresh LINE sign-in (SUC-48)", () => {
  it("on a sign-in too old, says why and offers LINE, coming back to this screen", async () => {
    acceptMoneyHolderAction.mockResolvedValueOnce({ ok: false, error: "invalid", issues: [{ path: "signIn", code: "reauth" }] });
    render(<HolderRequest tripId="t1" request={{ requestedBy: "ต้น", currentHolder: "ต้น" }} reauthHref={REAUTH_HREF} />);
    fireEvent.change(screen.getByLabelText(r.promptPay), { target: { value: "0899991234" } });
    await act(async () => fireEvent.click(screen.getByRole("button", { name: r.accept })));

    expect(screen.getByText(r.reauth)).toBeTruthy();
    expect(screen.getByRole("link", { name: reauth.button }).getAttribute("href")).toBe(REAUTH_HREF);
    // Not a bad number: the field shows no error.
    expect(screen.queryByText(r.promptPayError)).toBeNull();
  });

  describe("back from a forced LINE login that didn't ask for a password or QR (SUC-59)", () => {
    const PHONE_BROWSER = "https://trippuan.example/trips/t1/members?openExternalBrowser=1";
    const request = { requestedBy: "ต้น", currentHolder: "ต้น" };

    it("inside LINE: says why straight away, with ONE link to this screen in the phone's browser, never LINE's button", () => {
      render(<HolderRequest tripId="t1" request={request} reauthHref={REAUTH_HREF} notProven={{ openInPhoneBrowserUrl: PHONE_BROWSER }} />);
      expect(screen.getByText(reauth.notProven.title)).toBeTruthy();
      expect(screen.getByText(reauth.notProven.inLine)).toBeTruthy();
      expect(screen.getByRole("link", { name: reauth.notProven.openInBrowser }).getAttribute("href")).toBe(PHONE_BROWSER);
      expect(screen.queryByRole("link", { name: reauth.button })).toBeNull();
    });

    it("stays that way after another refused accept: no loop back to LINE's button", async () => {
      acceptMoneyHolderAction.mockResolvedValueOnce({ ok: false, error: "invalid", issues: [{ path: "signIn", code: "reauth" }] });
      render(<HolderRequest tripId="t1" request={request} reauthHref={REAUTH_HREF} notProven={{ openInPhoneBrowserUrl: PHONE_BROWSER }} />);
      fireEvent.change(screen.getByLabelText(r.promptPay), { target: { value: "0899991234" } });
      await act(async () => fireEvent.click(screen.getByRole("button", { name: r.accept })));
      expect(screen.getByRole("link", { name: reauth.notProven.openInBrowser })).toBeTruthy();
      expect(screen.queryByRole("link", { name: reauth.button })).toBeNull();
    });

    it("outside LINE: the same message with the ordinary LINE button", () => {
      render(<HolderRequest tripId="t1" request={request} reauthHref={REAUTH_HREF} notProven={{ openInPhoneBrowserUrl: null }} />);
      expect(screen.getByText(reauth.notProven.outside)).toBeTruthy();
      expect(screen.getByRole("link", { name: reauth.button }).getAttribute("href")).toBe(REAUTH_HREF);
    });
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
