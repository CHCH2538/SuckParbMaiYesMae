// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { PoolLogQuery, PoolLogView } from "@/server/data/pool-log";

class NotFound extends Error {}
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new NotFound();
  },
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/trips/t1/pool-log",
  useSearchParams: () => new URLSearchParams(),
}));
const requireActor = vi.fn(async (returnTo: string) => ({ userId: "U1", name: returnTo }));
vi.mock("@/server/auth/session", () => ({ requireActor: (returnTo: string) => requireActor(returnTo) }));
vi.mock("@/server/data", () => ({ getDataContext: async () => ({}) }));
const getPoolLogFor = vi.fn<(ctx: unknown, tripId: string, query: PoolLogQuery) => Promise<PoolLogView | null>>(async () => null);
vi.mock("@/server/data/pool-log", () => ({
  getPoolLogFor: (ctx: unknown, tripId: string, query: PoolLogQuery) => getPoolLogFor(ctx, tripId, query),
}));

const { default: PoolLogPage } = await import("./page");

const entry = (n: number): PoolLogView["entries"][number] => ({
  kind: "collectionPayment",
  entryId: `p${n}`,
  at: "2027-01-03T02:00:00.000Z",
  satang: 100_000 * n,
  member: { memberId: "m2", displayName: `คน${n}`, isViewer: false },
  collection: { collectionId: "c1", collectionNumber: 1, name: "เก็บเงินรอบที่ 1" },
  via: "slip",
  confirmedByName: "แพร",
  isEdited: false,
});

const view = (overrides: Partial<PoolLogView> = {}): PoolLogView => ({
  totals: { inSatang: 300_000, outSatang: 0, poolSatang: 300_000, shortfallSatang: 0 },
  entries: [entry(1), entry(2)],
  filters: {},
  filterOptions: { members: [], collections: [], days: ["2027-01-03"] },
  hasMore: false,
  ...overrides,
});

const props = (query: Record<string, string> = {}) =>
  ({ params: Promise.resolve({ tripId: "t1" }), searchParams: Promise.resolve(query) }) as PageProps<"/trips/[tripId]/pool-log">;

afterEach(cleanup);

describe("Pool log page (S12)", () => {
  it("asks for sign-in back to the Pool log, and is not found for anyone who isn't a Member", async () => {
    await expect(PoolLogPage(props())).rejects.toBeInstanceOf(NotFound);
    expect(requireActor).toHaveBeenCalledWith("/trips/t1/pool-log");
  });

  it("reads the filters from the URL, shape-checked", async () => {
    await expect(PoolLogPage(props({ q: "  นุ่น ", member: "m2", date: "2027-02-30", limit: "60" }))).rejects.toBeInstanceOf(NotFound);
    expect(getPoolLogFor).toHaveBeenLastCalledWith({}, "t1", { q: "นุ่น", member: "m2", limit: 60 });
  });

  it("opens each entry's Collection, links the Change history, and offers more while there is more", async () => {
    getPoolLogFor.mockResolvedValueOnce(view({ hasMore: true, filters: { member: "m2" } }));
    render(await PoolLogPage(props({ member: "m2" })));
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("บันทึกกองกลาง");
    expect(screen.getByRole("link", { name: /คน1 จ่ายรอบที่\u00a01/ }).getAttribute("href")).toBe("/trips/t1/collections/c1");
    expect(screen.getByRole("link", { name: "ดูเพิ่ม" }).getAttribute("href")).toBe("/trips/t1/pool-log?member=m2&limit=60");
  });

  it("offers no more at the last page or at the 300-entry cap", async () => {
    getPoolLogFor.mockResolvedValueOnce(view());
    render(await PoolLogPage(props()));
    expect(screen.queryByRole("link", { name: "ดูเพิ่ม" })).toBeNull();
    expect(screen.getByRole("link", { name: /ประวัติการแก้ไข/ }).getAttribute("href")).toBe("/trips/t1/pool-log/history");
    cleanup();

    getPoolLogFor.mockResolvedValueOnce(view({ hasMore: true, filters: { limit: 300 } }));
    render(await PoolLogPage(props({ limit: "300" })));
    expect(screen.queryByRole("link", { name: "ดูเพิ่ม" })).toBeNull();
  });
});
