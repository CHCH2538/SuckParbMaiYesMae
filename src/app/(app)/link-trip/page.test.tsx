// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { GroupLinkView } from "@/server/data/group-links";
import type { TripCard } from "@/server/data/trips";

const redirect = vi.fn((to: string) => {
  throw new Error(`NEXT_REDIRECT ${to}`);
});
vi.mock("next/navigation", () => ({ redirect: (to: string) => redirect(to) }));
const requireActor = vi.fn<(returnTo: string) => Promise<{ userId: string; name: string }>>(async () => ({ userId: "U1", name: "ต้น" }));
vi.mock("@/server/auth/session", () => ({ requireActor: (returnTo: string) => requireActor(returnTo) }));
vi.mock("@/server/data", () => ({ getDataContext: async () => ({}) }));
let trips: TripCard[] = [];
vi.mock("@/server/data/trips", () => ({ listTripsFor: async () => trips }));
let links: Record<string, GroupLinkView | null> = {};
vi.mock("@/server/data/group-links", () => ({ getGroupLinkFor: async (_ctx: unknown, tripId: string) => links[tripId] ?? null }));

const { default: LinkTripPage } = await import("./page");

const card = (id: string, over: Partial<TripCard> = {}): TripCard =>
  ({
    id,
    name: `ทริป ${id}`,
    destination: "",
    startDate: "2027-01-10",
    endDate: "2027-01-12",
    look: { theme: "mint", code: "ABC", sticker: "airplane" },
    phase: "pre-trip",
    group: "upcoming",
    closed: false,
    isCreator: true,
    memberCount: 4,
    viewerRemainingSatang: null,
    viewerWaitingSatang: 0,
    ...over,
  }) as TripCard;

beforeEach(() => {
  trips = [];
  links = {};
  redirect.mockClear();
});
afterEach(cleanup);

describe("ผูกทริป: pick the Trip to link (SUC-47)", () => {
  it("needs sign-in and comes back here", async () => {
    render(await LinkTripPage());
    expect(requireActor).toHaveBeenCalledWith("/link-trip");
  });

  it("lists only open Trips I created, linked ones marked, each to its link screen", async () => {
    trips = [card("a"), card("b"), card("joined", { isCreator: false }), card("old", { closed: true })];
    links = { a: { isLinked: false, code: null, closed: false }, b: { isLinked: true, code: null, closed: false }, joined: { isLinked: false, code: null, closed: false } };
    render(await LinkTripPage());
    const rows = screen.getAllByRole("link").filter((l) => l.getAttribute("href")?.includes("/line-group"));
    expect(rows.map((r) => r.getAttribute("href"))).toEqual(["/trips/a/line-group", "/trips/b/line-group"]);
    expect(screen.queryByText("ทริป joined")).toBeNull();
    expect(screen.queryByText("ทริป old")).toBeNull();
    expect(screen.getAllByText("ผูกกลุ่มแล้ว")).toHaveLength(1);
  });

  it("leaves out a Trip the link check refuses", async () => {
    trips = [card("a"), card("b"), card("c")];
    links = { a: { isLinked: false, code: null, closed: false }, c: { isLinked: false, code: null, closed: false } };
    render(await LinkTripPage());
    expect(screen.queryByText("ทริป b")).toBeNull();
  });

  it("goes straight to the link screen when there is one Trip", async () => {
    trips = [card("only"), card("joined", { isCreator: false })];
    links = { only: { isLinked: true, code: null, closed: false } };
    await expect(LinkTripPage()).rejects.toThrow("NEXT_REDIRECT /trips/only/line-group");
  });

  it("leaves out an archived Trip, and does not go straight to it as the only one (SUC-46)", async () => {
    trips = [card("a"), card("archived", { archived: true })];
    links = { a: { isLinked: false, code: null, closed: false }, archived: { isLinked: false, code: null, closed: false } };
    await expect(LinkTripPage()).rejects.toThrow("NEXT_REDIRECT /trips/a/line-group");

    trips = [card("archived", { archived: true })];
    render(await LinkTripPage());
    expect(redirect).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("ทริป archived")).toBeNull();
    expect(screen.getByRole("heading", { name: "ยังไม่มีทริปที่ผูกได้" })).toBeTruthy();
  });

  it("offers สร้างทริป when there is none, and names nobody else's Trip", async () => {
    trips = [card("joined", { isCreator: false })];
    render(await LinkTripPage());
    expect(screen.getByRole("heading", { name: "ยังไม่มีทริปที่ผูกได้" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "สร้างทริป" }).getAttribute("href")).toBe("/trips/new");
    expect(screen.queryByText("ทริป joined")).toBeNull();
  });
});
