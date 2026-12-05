// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { MaskedPromptPayId } from "@/domain/promptpay-id";
import { getStrings } from "@/strings";

class NotFound extends Error {}
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new NotFound();
  },
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));
// Signed in with LINE `signedInMinutesAgo` minutes ago (SUC-48: a change needs under 10).
let signedInMinutesAgo = 0;
vi.mock("@/server/auth/session", () => ({
  requireActor: vi.fn(async () => ({ userId: "U1", name: "แพร", signedInAt: new Date(Date.now() - signedInMinutesAgo * 60_000).toISOString() })),
}));
vi.mock("@/server/data", () => ({ getDataContext: async () => ({}) }));
const account = vi.fn(async (): Promise<{ kind: "phone"; masked: MaskedPromptPayId; last4: string } | null> => null);
vi.mock("@/server/data/pool-wallets", () => ({ getReceivingAccountFor: () => account() }));
vi.mock("./actions", () => ({ changeReceivingAccountAction: vi.fn() }));
vi.mock("../../_components/read-qr", () => ({ readQrInBrowser: vi.fn() }));

const { default: ChangePromptPayPage } = await import("./page");
const props = (query: Record<string, string> = {}) =>
  ({ params: Promise.resolve({ tripId: "t1" }), searchParams: Promise.resolve(query) }) as PageProps<"/trips/[tripId]/promptpay">;

afterEach(() => {
  cleanup();
  signedInMinutesAgo = 0;
});

describe("Change receiving account page (SUC-48)", () => {
  it("is not found for anyone but the current Money holder of an open Trip", async () => {
    await expect(ChangePromptPayPage(props())).rejects.toBeInstanceOf(NotFound);
  });

  it("shows the account now, masked, and goes back where it was opened from", async () => {
    account.mockResolvedValueOnce({ kind: "phone", masked: "xxx-xxx-5678" as MaskedPromptPayId, last4: "5678" });
    render(await ChangePromptPayPage(props({ from: "settings" })));
    expect(screen.getByText(getStrings().receivingAccount.change.title)).toBeTruthy();
    expect(screen.getByText("xxx-xxx-5678")).toBeTruthy();
    expect(document.querySelector('a[href="/trips/t1/settings"]')).not.toBeNull();
  });

  describe("with a sign-in over 10 minutes old (SUC-48)", () => {
    const s = getStrings().signIn.fresh;

    it("asks for a fresh LINE sign-in that comes back to this same screen, instead of the form", async () => {
      signedInMinutesAgo = 11;
      account.mockResolvedValueOnce({ kind: "phone", masked: "xxx-xxx-5678" as MaskedPromptPayId, last4: "5678" });
      render(await ChangePromptPayPage(props({ from: "settings" })));
      expect(screen.getByText(s.title)).toBeTruthy();
      expect(screen.getByText(s.receivingAccount)).toBeTruthy();
      const line = screen.getByRole("link", { name: s.button });
      const href = new URL(line.getAttribute("href")!, "https://trippuan.example");
      expect(href.pathname).toBe("/auth/line/start");
      expect(href.searchParams.get("fresh")).toBe("1");
      expect(href.searchParams.get("returnTo")).toBe("/trips/t1/promptpay?from=settings");
      expect(screen.getByRole("link", { name: s.later }).getAttribute("href")).toBe("/trips/t1/settings");
      expect(screen.queryByText(getStrings().receivingAccount.change.submit)).toBeNull();
    });

    it("shows the form again with a sign-in 9 minutes old", async () => {
      signedInMinutesAgo = 9;
      account.mockResolvedValueOnce({ kind: "phone", masked: "xxx-xxx-5678" as MaskedPromptPayId, last4: "5678" });
      render(await ChangePromptPayPage(props()));
      expect(screen.queryByText(s.title)).toBeNull();
      expect(screen.getByText("xxx-xxx-5678")).toBeTruthy();
    });

    it("is still not found for anyone but the Money holder", async () => {
      signedInMinutesAgo = 11;
      await expect(ChangePromptPayPage(props())).rejects.toBeInstanceOf(NotFound);
    });
  });
});
