// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { TripView } from "@/server/data/trips";
import { getStrings } from "@/strings";

vi.mock("@/server/data", () => ({ getDataContext: async () => ({ db: {} }) }));
const getTrip = vi.fn(async (): Promise<TripView | null> => null);
vi.mock("@/server/data/trips", () => ({ getTripFor: () => getTrip(), tripNameFor: async () => null }));
const deleted = vi.fn(async () => false);
vi.mock("@/server/data/trip-lifecycle", () => ({ wasTripDeleted: () => deleted() }));
vi.mock("./settings/actions", () => ({ unarchiveTripAction: vi.fn() }));

const { default: TripLayout } = await import("./layout");
const t = getStrings().tripLifecycle;

afterEach(cleanup);

const trip: TripView = {
  id: "t1",
  name: "ญี่ปุ่นหน้าหนาว",
  destination: "Tokyo",
  startDate: "2027-04-03",
  endDate: "2027-04-07",
  look: { code: "HND", theme: { kind: "preset", id: "tomato" }, sticker: "tokyo_tower" },
  phase: "pre-trip",
  group: "upcoming",
  closed: false,
  archived: false,
  isCreator: false,
};
const open = async () =>
  render(
    await TripLayout({ params: Promise.resolve({ tripId: "t1" }), children: <p>the screen</p> } as unknown as LayoutProps<"/trips/[tripId]">),
  );

describe("Trip layout (SUC-46)", () => {
  it("shows the screen as it is for a live Trip", async () => {
    getTrip.mockResolvedValueOnce(trip);
    await open();
    expect(screen.getByText("the screen")).toBeTruthy();
    expect(screen.queryByText(t.archived.title)).toBeNull();
  });

  it("puts the read-only banner above an archived Trip's screen, with bring-back for the creator only", async () => {
    getTrip.mockResolvedValueOnce({ ...trip, archived: true });
    await open();
    expect(screen.getByText(t.archived.title)).toBeTruthy();
    expect(screen.getByText("the screen")).toBeTruthy();
    expect(screen.queryByText(t.settings.unarchive)).toBeNull();
    cleanup();

    getTrip.mockResolvedValueOnce({ ...trip, archived: true, isCreator: true });
    await open();
    expect(screen.getByText(t.settings.unarchive)).toBeTruthy();
  });

  it("says a deleted Trip was deleted, instead of the screen", async () => {
    deleted.mockResolvedValueOnce(true);
    await open();
    expect(screen.getByText(t.deleted.title)).toBeTruthy();
    expect(screen.queryByText("the screen")).toBeNull();
  });

  it("leaves a Trip the person can't see to the screen (its own not found)", async () => {
    await open();
    expect(screen.getByText("the screen")).toBeTruthy();
    expect(screen.queryByText(t.deleted.title)).toBeNull();
  });
});
