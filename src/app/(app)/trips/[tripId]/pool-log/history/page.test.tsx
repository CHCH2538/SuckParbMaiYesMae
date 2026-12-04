// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ChangeHistoryView } from "@/server/data/pool-log";

class NotFound extends Error {}
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new NotFound();
  },
}));
const requireActor = vi.fn(async (returnTo: string) => ({ userId: "U1", name: returnTo }));
vi.mock("@/server/auth/session", () => ({ requireActor: (returnTo: string) => requireActor(returnTo) }));
vi.mock("@/server/data", () => ({ getDataContext: async () => ({}) }));
type Query = { record?: string; limit?: number };
const getChangeHistoryFor = vi.fn<(ctx: unknown, tripId: string, query: Query) => Promise<ChangeHistoryView | null>>(async () => null);
vi.mock("@/server/data/pool-log", () => ({
  getChangeHistoryFor: (ctx: unknown, tripId: string, query: Query) => getChangeHistoryFor(ctx, tripId, query),
}));

const { default: ChangeHistoryPage } = await import("./page");

const subject = {
  kind: "collection" as const,
  recordId: "c2",
  collection: { collectionId: "c2", collectionNumber: 2, name: "ค่าที่พัก" },
};
const view = (overrides: Partial<ChangeHistoryView> = {}): ChangeHistoryView => ({
  changes: [
    {
      changeId: "h1",
      at: "2027-01-03T02:00:00.000Z",
      actor: { memberId: "m1", displayName: "ต้น", isViewer: false },
      action: "edit",
      subject,
      fields: [{ field: "dueDate", before: "2027-03-01", after: "2027-03-15" }],
    },
  ],
  hasMore: false,
  ...overrides,
});

const props = (query: Record<string, string> = {}) =>
  ({ params: Promise.resolve({ tripId: "t1" }), searchParams: Promise.resolve(query) }) as PageProps<"/trips/[tripId]/pool-log/history">;

afterEach(cleanup);

describe("Change history page", () => {
  it("asks for sign-in back to it, and is not found for anyone who isn't a Member", async () => {
    await expect(ChangeHistoryPage(props())).rejects.toBeInstanceOf(NotFound);
    expect(requireActor).toHaveBeenCalledWith("/trips/t1/pool-log/history");
  });

  it("shows every change, back to the Pool log, with more while there is more", async () => {
    getChangeHistoryFor.mockResolvedValueOnce(view({ hasMore: true }));
    render(await ChangeHistoryPage(props()));
    expect(getChangeHistoryFor).toHaveBeenLastCalledWith({}, "t1", {});
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("ประวัติการแก้ไข");
    expect(screen.getByText("ต้น แก้ไขเก็บเงินรอบที่ 2")).toBeTruthy();
    expect(screen.getByRole("link", { name: "ดูเพิ่ม" }).getAttribute("href")).toBe("/trips/t1/pool-log/history?limit=60");
  });

  it("narrows to one record, keeping it in the more link, with a way back to everything", async () => {
    getChangeHistoryFor.mockResolvedValueOnce(view({ record: subject, hasMore: true }));
    render(await ChangeHistoryPage(props({ record: "c2", limit: "60" })));
    expect(getChangeHistoryFor).toHaveBeenLastCalledWith({}, "t1", { record: "c2", limit: 60 });
    expect(screen.getByText("เฉพาะ: เก็บเงินรอบที่ 2")).toBeTruthy();
    expect(screen.getByRole("link", { name: "ดูทั้งหมด" }).getAttribute("href")).toBe("/trips/t1/pool-log/history");
    expect(screen.getByRole("link", { name: "ดูเพิ่ม" }).getAttribute("href")).toBe("/trips/t1/pool-log/history?record=c2&limit=90");
  });
});
