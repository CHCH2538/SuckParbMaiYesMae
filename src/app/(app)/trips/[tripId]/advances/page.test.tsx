// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { getStrings } from "@/strings";

class NotFound extends Error {}
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new NotFound();
  },
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
}));
const requireActor = vi.fn(async (returnTo: string) => ({ userId: "U1", name: returnTo }));
vi.mock("@/server/auth/session", () => ({ requireActor: (returnTo: string) => requireActor(returnTo) }));
vi.mock("@/server/data", () => ({ getDataContext: async () => ({}) }));
type Mine = Awaited<ReturnType<typeof import("@/server/data/advances").listMyAdvancesFor>>;
const listMyAdvancesFor = vi.fn(async (): Promise<Mine> => null);
const canRecordAdvanceFor = vi.fn(async () => false);
vi.mock("@/server/data/advances", () => ({
  listMyAdvancesFor: () => listMyAdvancesFor(),
  canRecordAdvanceFor: () => canRecordAdvanceFor(),
}));

const { default: MyAdvancesPage } = await import("./page");
const t = getStrings().advances;

const mine = (n: number, status: NonNullable<Mine>[number]["status"], repaidSatang = 0): NonNullable<Mine>[number] => ({
  expenseId: `a${n}`,
  title: `สำรองจ่าย ${n}`,
  satang: 50_000,
  category: { categoryId: "food", name: "อาหาร" },
  paidBy: { memberId: "m3", displayName: "บีม", isViewer: true },
  recordedAt: `2027-01-0${n}T03:00:00.000Z`,
  shareCount: 3,
  status,
  repaidSatang,
});

const props = () => ({ params: Promise.resolve({ tripId: "t1" }), searchParams: Promise.resolve({}) }) as PageProps<"/trips/[tripId]/advances">;
const hrefs = () => [...document.querySelectorAll("main a")].map((a) => a.getAttribute("href"));

afterEach(cleanup);

describe("สำรองจ่ายของฉัน list page (SUC-22)", () => {
  it("asks for sign-in back to this list, and is not found for anyone who isn't a Member", async () => {
    await expect(MyAdvancesPage(props())).rejects.toBeInstanceOf(NotFound);
    expect(requireActor).toHaveBeenCalledWith("/trips/t1/advances");
  });

  it("lists every Advance the data layer gives the viewer, most in need first, each opening its detail", async () => {
    listMyAdvancesFor.mockResolvedValueOnce([
      mine(5, "approved", 50_000),
      mine(4, "approved", 10_000),
      mine(3, "approved"),
      mine(2, "pending"),
      mine(1, "rejected"),
    ]);
    canRecordAdvanceFor.mockResolvedValueOnce(true);
    render(await MyAdvancesPage(props()));
    expect(screen.getByRole("heading", { level: 1 }).textContent).toContain(t.mine.title);
    expect(hrefs()).toEqual([
      "/trips/t1",
      "/trips/t1/advances/a1",
      "/trips/t1/advances/a2",
      "/trips/t1/advances/a4",
      "/trips/t1/advances/a3",
      "/trips/t1/advances/a5",
      "/trips/t1/pool-log?advance=new",
    ]);
    const text = document.body.textContent!;
    for (const state of ["rejected", "pending", "approved", "partlyPaidBack", "paidBack"] as const) expect(text).toContain(t.status[state]);
  });

  it("offers no add link when the viewer may not record one (Closed or archived Trip, Left member)", async () => {
    listMyAdvancesFor.mockResolvedValueOnce([mine(1, "approved")]);
    canRecordAdvanceFor.mockResolvedValueOnce(false);
    render(await MyAdvancesPage(props()));
    expect(hrefs()).toEqual(["/trips/t1", "/trips/t1/advances/a1"]);
    expect(screen.queryByRole("link", { name: t.mine.add })).toBeNull();
    cleanup();

    listMyAdvancesFor.mockResolvedValueOnce([]);
    canRecordAdvanceFor.mockResolvedValueOnce(false);
    render(await MyAdvancesPage(props()));
    expect(document.body.textContent).toContain(t.mine.emptyClosed);
    expect(hrefs()).toEqual(["/trips/t1"]);
  });
});
