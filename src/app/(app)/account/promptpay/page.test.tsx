// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { MaskedPromptPayId } from "@/domain/promptpay-id";
import { getStrings } from "@/strings";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }), usePathname: () => "/account/promptpay" }));
// Signed in with LINE `signedInMinutesAgo` minutes ago (SUC-48: a change needs under 10).
let signedInMinutesAgo = 0;
const requireActor = vi.fn<(returnTo: string) => Promise<{ userId: string; name: string; signedInAt: string }>>(async () => ({
  userId: "U1",
  name: "แพร",
  signedInAt: new Date(Date.now() - signedInMinutesAgo * 60_000).toISOString(),
}));
vi.mock("@/server/auth/session", () => ({ requireActor: (returnTo: string) => requireActor(returnTo) }));
vi.mock("@/server/data", () => ({ getDataContext: async () => ({}) }));
const mine = vi.fn(async (): Promise<{ kind: "phone"; masked: MaskedPromptPayId; last4: string } | null> => null);
vi.mock("@/server/data/account-promptpay", () => ({ getMyPromptPayFor: () => mine() }));
vi.mock("./actions", () => ({ setMyPromptPayAction: vi.fn(), removeMyPromptPayAction: vi.fn() }));
vi.mock("../../trips/_components/read-qr", () => ({ readQrInBrowser: vi.fn() }));

const { default: MyPromptPayPage } = await import("./page");
const props = (query: Record<string, string> = {}) => ({ searchParams: Promise.resolve(query) }) as PageProps<"/account/promptpay">;
const t = getStrings().myPromptPay;

afterEach(() => {
  cleanup();
  signedInMinutesAgo = 0;
});

describe("My PromptPay page (SUC-38)", () => {
  it("needs a session; with nothing on file it opens on the field, with no remove", async () => {
    render(await MyPromptPayPage(props()));
    expect(requireActor).toHaveBeenCalledWith("/account/promptpay");
    expect(screen.getAllByText(t.title).length).toBeGreaterThan(0);
    expect(screen.getByRole("button", { name: t.save })).toBeTruthy();
    expect(screen.queryByRole("button", { name: t.remove })).toBeNull();
    expect(document.querySelector('a[href="/"]')).not.toBeNull();
  });

  it("shows the actor's own number masked, and offers to remove it", async () => {
    mine.mockResolvedValueOnce({ kind: "phone", masked: "xxx-xxx-5432" as MaskedPromptPayId, last4: "5432" });
    render(await MyPromptPayPage(props()));
    expect(screen.getByText(/xxx-xxx-5432/)).toBeTruthy();
    expect(screen.getByRole("button", { name: t.remove })).toBeTruthy();
  });

  it("goes back to the Members screen it came from, built from a checked ID only", async () => {
    render(await MyPromptPayPage(props({ from: "t1" })));
    expect(document.querySelector('a[href="/trips/t1/members"]')).not.toBeNull();
    cleanup();
    render(await MyPromptPayPage(props({ from: "//evil.example" })));
    expect(document.querySelector('a[href="//evil.example/members"]')).toBeNull();
    expect(document.querySelector('a[href="/"]')).not.toBeNull();
  });

  it("shows the toast it was sent back with", async () => {
    render(await MyPromptPayPage(props({ promptPay: "removed" })));
    expect(await screen.findByText(t.toast.removed)).toBeTruthy();
  });

  describe("with a sign-in over 10 minutes old (SUC-48)", () => {
    const s = getStrings().reauth;
    const lineHref = () => new URL(screen.getByRole("link", { name: s.button }).getAttribute("href")!, "https://trippuan.example");

    it("lets a first number be saved", async () => {
      signedInMinutesAgo = 11;
      render(await MyPromptPayPage(props()));
      expect(screen.getByRole("button", { name: t.save })).toBeTruthy();
      expect(screen.queryByText(s.title)).toBeNull();
    });

    it("asks for a fresh LINE sign-in before changing the number on file, coming back to this screen", async () => {
      signedInMinutesAgo = 11;
      mine.mockResolvedValueOnce({ kind: "phone", masked: "xxx-xxx-5432" as MaskedPromptPayId, last4: "5432" });
      render(await MyPromptPayPage(props({ from: "t1" })));
      expect(screen.getByText(s.reason.myPromptPay)).toBeTruthy();
      expect(screen.queryByRole("button", { name: t.save })).toBeNull();
      expect(lineHref().pathname).toBe("/auth/line/start");
      expect(lineHref().searchParams.get("fresh")).toBe("1");
      expect(lineHref().searchParams.get("returnTo")).toBe("/account/promptpay?from=t1");
      expect(screen.getByRole("link", { name: s.cancel }).getAttribute("href")).toBe("/trips/t1/members");
    });

    it("asks too when a save was refused as a change (a number added after removing one)", async () => {
      signedInMinutesAgo = 11;
      render(await MyPromptPayPage(props({ reauth: "1" })));
      expect(screen.getByText(s.title)).toBeTruthy();
      expect(lineHref().searchParams.get("returnTo")).toBe("/account/promptpay");
    });

    it("shows the form once signed in again", async () => {
      signedInMinutesAgo = 9;
      mine.mockResolvedValueOnce({ kind: "phone", masked: "xxx-xxx-5432" as MaskedPromptPayId, last4: "5432" });
      render(await MyPromptPayPage(props({ reauth: "1" })));
      expect(screen.queryByText(s.title)).toBeNull();
      expect(screen.getByRole("button", { name: t.remove })).toBeTruthy();
    });
  });
});
