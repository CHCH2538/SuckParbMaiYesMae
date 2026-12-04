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
vi.mock("@/server/auth/session", () => ({ requireActor: vi.fn(async () => ({ userId: "U1", name: "แพร" })) }));
vi.mock("@/server/data", () => ({ getDataContext: async () => ({}) }));
const account = vi.fn(async (): Promise<{ kind: "phone"; masked: MaskedPromptPayId; last4: string } | null> => null);
vi.mock("@/server/data/pool-wallets", () => ({ getReceivingAccountFor: () => account() }));
vi.mock("./actions", () => ({ changeReceivingAccountAction: vi.fn() }));
vi.mock("../../_components/read-qr", () => ({ readQrInBrowser: vi.fn() }));

const { default: ChangePromptPayPage } = await import("./page");
const props = (query: Record<string, string> = {}) =>
  ({ params: Promise.resolve({ tripId: "t1" }), searchParams: Promise.resolve(query) }) as PageProps<"/trips/[tripId]/promptpay">;

afterEach(cleanup);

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
});
