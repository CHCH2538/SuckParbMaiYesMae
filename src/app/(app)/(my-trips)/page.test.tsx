// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { TripCard } from "@/server/data/trips";
import { getStrings } from "@/strings";

vi.mock("@/server/auth/session", () => ({
  requireActor: vi.fn(async () => ({ userId: "U0123456789abcdef0123456789abcdef", name: "แพร" })),
}));
vi.mock("../actions", () => ({ signOut: vi.fn() }));
const listMyTrips = vi.fn(async (): Promise<TripCard[]> => []);
vi.mock("@/server/data", () => ({ getDataContext: async () => ({}) }));
vi.mock("@/server/data/trips", () => ({ listTripsFor: () => listMyTrips() }));

const { default: HomePage } = await import("./page");
const { requireActor } = await import("@/server/auth/session");

const strings = getStrings();

// Unmount each render, so React work queued by one test does not run after jsdom is torn down.
afterEach(cleanup);

function card(overrides: Partial<TripCard>): TripCard {
  return {
    id: "t1",
    name: "ทริป",
    destination: "Tokyo",
    startDate: "2027-04-03",
    endDate: "2027-04-07",
    look: { code: "HND", theme: { kind: "preset", id: "tomato" }, sticker: "moai" },
    phase: "pre-trip",
    group: "upcoming",
    closed: false,
    isCreator: true,
    memberCount: 6,
    ...overrides,
  };
}

describe("HomePage (my Trips)", () => {
  it("requires sign-in, returning to /", async () => {
    render(await HomePage());
    expect(requireActor).toHaveBeenCalledWith("/");
  });

  it("shows the empty state with Create trip when the person has no Trips", async () => {
    render(await HomePage());
    expect(screen.getAllByText(strings.home.empty).length).toBeGreaterThan(0);
    expect(screen.getAllByRole("link", { name: strings.home.createTrip })[0]).toHaveProperty(
      "href",
      expect.stringMatching(/\/trips\/new$/),
    );
  });

  it("groups Trips as happening now, upcoming and closed, each linking to the Trip", async () => {
    listMyTrips.mockResolvedValueOnce([
      card({ id: "now", name: "น่าน", group: "current", phase: "trip" }),
      card({ id: "next", name: "โตเกียว", group: "upcoming" }),
      card({ id: "old", name: "เชียงใหม่", group: "closed", closed: true }),
    ]);
    const { container } = render(await HomePage());
    const headings = within(container).getAllByRole("heading", { level: 2 }).map((h) => h.textContent);
    expect(headings).toEqual([strings.home.groups.current, strings.home.groups.upcoming, strings.home.groups.closed]);
    expect(within(container).getByRole("link", { name: /โตเกียว/ })).toHaveProperty(
      "href",
      expect.stringMatching(/\/trips\/next$/),
    );
    expect(within(container).getAllByText(/3–7 เม.ย. · 6 คน/)).toHaveLength(3);
  });

  it("shows each Trip as a tile with its code and what phase it is in, and Create trip among the upcoming", async () => {
    listMyTrips.mockResolvedValueOnce([
      card({ id: "now", name: "น่าน", group: "current", phase: "trip", look: { code: "NNT", theme: { kind: "mix", hue: 40, tone: "sod" }, sticker: "snow-capped_mountain" } }),
      card({ id: "old", name: "เชียงใหม่", group: "closed", closed: true }),
    ]);
    const { container } = render(await HomePage());
    const now = within(container).getByRole("link", { name: /น่าน/ });
    expect(now.textContent).toContain("NNT");
    expect(now.getAttribute("aria-label")).toContain(strings.trip.phase.trip);
    expect(within(container).getByRole("link", { name: /เชียงใหม่/ }).getAttribute("aria-label")).toContain(strings.trip.phase.closed);

    const upcoming = within(container).getByRole("region", { name: strings.home.groups.upcoming });
    expect(within(upcoming).getByRole("link", { name: strings.home.createTrip })).toHaveProperty(
      "href",
      expect.stringMatching(/\/trips\/new$/),
    );
  });
});
