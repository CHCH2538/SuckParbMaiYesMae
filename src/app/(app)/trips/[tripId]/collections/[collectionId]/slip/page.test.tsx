// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { SlipPageView } from "@/server/data/slips";

class NotFound extends Error {}
class Redirect extends Error {}
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new NotFound();
  },
  redirect: (to: string) => {
    throw new Redirect(to);
  },
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn(), replace: vi.fn() }),
}));
vi.mock("@/server/auth/session", () => ({ requireActor: vi.fn(async () => ({ userId: "U1", name: "กาย" })) }));
vi.mock("@/server/data", () => ({ getDataContext: async () => ({}) }));
const getSlipPageFor = vi.fn(async (): Promise<SlipPageView | null> => null);
vi.mock("@/server/data/slips", () => ({ getSlipPageFor: () => getSlipPageFor() }));
vi.mock("./actions", () => ({ sendSlipAction: async () => ({ ok: false, error: "failed" }) }));

const { default: SlipPage } = await import("./page");

const props = (query: Record<string, string> = {}) =>
  ({
    params: Promise.resolve({ tripId: "t1", collectionId: "c1" }),
    searchParams: Promise.resolve(query),
  }) as PageProps<"/trips/[tripId]/collections/[collectionId]/slip">;

const view = (overrides: Partial<SlipPageView> = {}): SlipPageView => ({
  collection: { number: 1, name: null },
  holderName: "แพร",
  remainingSatang: 1_000_000,
  isHolderChanging: false,
  viewOnly: false,
  slip: { status: "none" },
  ...overrides,
});

afterEach(cleanup);

describe("Slip page (S09 upload, S10)", () => {
  it("is not found for anyone who isn't a Member", async () => {
    await expect(SlipPage(props())).rejects.toBeInstanceOf(NotFound);
  });

  it("opens the picker for the amount the server says is owed", async () => {
    getSlipPageFor.mockResolvedValueOnce(view());
    render(await SlipPage(props()));
    expect(screen.getByRole("heading", { name: "ส่งสลิปที่โอนแล้ว" })).toBeTruthy();
    expect(document.body.textContent).toContain("฿10,000");
  });

  it("shows a waiting Slip, even when asked for a new one", async () => {
    getSlipPageFor.mockResolvedValueOnce(
      view({ slip: { status: "waiting", sentAt: "2026-12-03T03:00:00.000Z", isUnchecked: true, imageSrc: "/api/trips/t1/slips/s1/image" } }),
    );
    render(await SlipPage(props({ new: "1" })));
    expect(screen.getByRole("heading", { name: "ส่งสลิปให้แพรแล้ว" })).toBeTruthy();
    expect(screen.getByRole("img").getAttribute("src")).toBe("/api/trips/t1/slips/s1/image");
  });

  it("names nobody when no name is known for who rejected it, never the Money holder", async () => {
    getSlipPageFor.mockResolvedValueOnce(view({ slip: { status: "rejected", rejectedAt: "2026-12-03T03:00:00.000Z", reason: "ยอดไม่ตรง", byName: "" } }));
    render(await SlipPage(props()));
    expect(screen.getByText("สลิปนี้ไม่ผ่านการตรวจ ยังไม่นับว่าจ่ายรอบนี้")).toBeTruthy();
    expect(screen.getByText("เหตุผล")).toBeTruthy();
    expect(screen.queryByText(/แพรตรวจแล้ว|เหตุผลจากแพร/)).toBeNull();
  });

  it("shows a rejection with its reason, and the picker with the reason after ส่งสลิปใหม่", async () => {
    // ต้น rejected it before แพร became the Money holder: S10 names ต้น.
    const rejected = view({ slip: { status: "rejected", rejectedAt: "2026-12-03T03:00:00.000Z", reason: "ยอดไม่ตรง", byName: "ต้น" } });
    getSlipPageFor.mockResolvedValueOnce(rejected);
    render(await SlipPage(props()));
    expect(screen.getByRole("heading", { name: "สลิปไม่ผ่าน" })).toBeTruthy();
    expect(screen.getByText("ต้นตรวจแล้ว ยังไม่นับว่าจ่ายรอบนี้")).toBeTruthy();
    expect(screen.getByRole("link", { name: "ส่งสลิปใหม่" }).getAttribute("href")).toBe("/trips/t1/collections/c1/slip?new=1");
    cleanup();
    getSlipPageFor.mockResolvedValueOnce(rejected);
    render(await SlipPage(props({ new: "1" })));
    expect(screen.getByRole("heading", { name: "ส่งสลิปที่โอนแล้ว" })).toBeTruthy();
    expect(document.body.textContent).toContain("ยอดไม่ตรง");
  });

  it("shows no picker while a new Money holder is asked", async () => {
    getSlipPageFor.mockResolvedValueOnce(view({ isHolderChanging: true }));
    render(await SlipPage(props({ new: "1" })));
    expect(screen.getByText("กำลังเปลี่ยนคนถือเงิน")).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "ส่งสลิปที่โอนแล้ว" })).toBeNull();
    expect(screen.getByRole("link", { name: "กลับหน้าทริป" }).getAttribute("href")).toBe("/trips/t1");
  });

  it("sends a Member with nothing owed and no Slip back to the Collection", async () => {
    getSlipPageFor.mockResolvedValueOnce(view({ remainingSatang: 0 }));
    await expect(SlipPage(props({ new: "1" }))).rejects.toThrow("/trips/t1/collections/c1");
  });

  it("sends a Left member (SUC-26) back to the Collection, even with a rejected Slip to resend", async () => {
    const rejected = { status: "rejected" as const, rejectedAt: "2026-12-02T03:00:00Z", reason: "ไม่ชัด", byName: "แพร" };
    getSlipPageFor.mockResolvedValueOnce(view({ viewOnly: true }));
    await expect(SlipPage(props({ new: "1" }))).rejects.toThrow(/^\/trips\/t1\/collections\/c1$/);
    getSlipPageFor.mockResolvedValueOnce(view({ viewOnly: true, slip: rejected }));
    await expect(SlipPage(props({}))).rejects.toThrow(/^\/trips\/t1\/collections\/c1$/);
  });
});
