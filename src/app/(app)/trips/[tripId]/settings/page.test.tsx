// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ActionResult } from "@/lib/action-result";
import type { TripView } from "@/server/data/trips";
import { getStrings } from "@/strings";
import type { MaskedPromptPayId } from "@/domain/promptpay-id";

vi.stubGlobal(
  "ResizeObserver",
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);

const push = vi.fn();
const notFound = vi.fn(() => {
  throw new Error("NEXT_NOT_FOUND");
});
vi.mock("next/navigation", () => ({ notFound: () => notFound(), useRouter: () => ({ push }) }));
vi.mock("@/server/auth/session", () => ({ requireActor: vi.fn(async () => ({ userId: "U1", name: "ต้น" })) }));
vi.mock("@/server/data", () => ({ getDataContext: async () => ({}) }));
const getTrip = vi.fn(async (): Promise<TripView | null> => null);
vi.mock("@/server/data/trips", () => ({ getTripFor: () => getTrip() }));
const receivingAccount = vi.fn(async (): Promise<{ kind: "phone"; masked: MaskedPromptPayId; last4: string } | null> => null);
vi.mock("@/server/data/pool-wallets", () => ({ getReceivingAccountFor: () => receivingAccount() }));
const updateTripLookAction = vi.fn<(input: unknown) => Promise<ActionResult>>(async () => ({ ok: true, data: undefined }));
vi.mock("../../actions", () => ({ updateTripLookAction: (input: unknown) => updateTripLookAction(input) }));

const { default: TripSettingsPage } = await import("./page");
const strings = getStrings();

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
  isCreator: true,
};
const open = (query: Record<string, string> = {}) =>
  TripSettingsPage({ params: Promise.resolve({ tripId: "t1" }), searchParams: Promise.resolve(query) } as PageProps<"/trips/[tripId]/settings">);

describe("Trip settings (S17)", () => {
  it("is not found for anyone but the Trip creator, and for a Closed Trip", async () => {
    await expect(open()).rejects.toThrow("NEXT_NOT_FOUND");
    getTrip.mockResolvedValueOnce({ ...trip, isCreator: false });
    await expect(open()).rejects.toThrow("NEXT_NOT_FOUND");
    getTrip.mockResolvedValueOnce({ ...trip, closed: true, group: "closed" });
    await expect(open()).rejects.toThrow("NEXT_NOT_FOUND");
  });

  it("saves a new code, colour and sticker for the Trip, then goes back to it", async () => {
    getTrip.mockResolvedValueOnce(trip);
    render(await open());
    const code = screen.getByLabelText(strings.createTrip.look.code) as HTMLInputElement;
    expect(code.value).toBe("HND");

    fireEvent.change(code, { target: { value: "NRT" } });
    fireEvent.click(screen.getByRole("radio", { name: "กรมท่า" }));
    fireEvent.click(screen.getByRole("radio", { name: "ฟูจิ" }));
    await act(async () => fireEvent.click(screen.getByRole("button", { name: strings.trip.settings.save })));

    expect(updateTripLookAction).toHaveBeenCalledWith({
      tripId: "t1",
      look: { code: "NRT", theme: { kind: "preset", id: "navy" }, sticker: "mount_fuji" },
    });
    expect(push).toHaveBeenCalledWith("/trips/t1");
  });

  it("won't save a code that isn't 3 letters, and says when saving failed", async () => {
    getTrip.mockResolvedValueOnce(trip);
    render(await open());
    fireEvent.change(screen.getByLabelText(strings.createTrip.look.code), { target: { value: "N" } });
    await act(async () => fireEvent.click(screen.getByRole("button", { name: strings.trip.settings.save })));
    expect(screen.getByText(strings.createTrip.errors.code)).toBeTruthy();
    expect(updateTripLookAction).not.toHaveBeenCalled();
    // Focus goes to the code field, where the error is (C-22).
    expect(document.activeElement).toBe(screen.getByLabelText(strings.createTrip.look.code));

    fireEvent.change(screen.getByLabelText(strings.createTrip.look.code), { target: { value: "NRT" } });
    updateTripLookAction.mockResolvedValueOnce({ ok: false, error: "forbidden" });
    await act(async () => fireEvent.click(screen.getByRole("button", { name: strings.trip.settings.save })));
    expect(screen.getByRole("alert").textContent).toContain(strings.trip.settings.failed);
  });

  it("moves focus to the code field when the server turns the code down", async () => {
    getTrip.mockResolvedValueOnce(trip);
    render(await open());
    updateTripLookAction.mockResolvedValueOnce({ ok: false, error: "invalid", issues: [{ path: "look.code", code: "invalid" }] } as ActionResult);
    await act(async () => fireEvent.click(screen.getByRole("button", { name: strings.trip.settings.save })));
    const code = screen.getByLabelText(strings.createTrip.look.code);
    expect(code.getAttribute("aria-invalid")).toBe("true");
    expect(document.activeElement).toBe(code);
  });

  it("links to ผูกกลุ่ม LINE (SUC-16)", async () => {
    getTrip.mockResolvedValueOnce(trip);
    render(await open());
    expect(screen.getByRole("link", { name: strings.lineGroup.title }).getAttribute("href")).toBe("/trips/t1/line-group");
  });

  it("lets a Trip creator who holds the money change the receiving account (SUC-48)", async () => {
    getTrip.mockResolvedValueOnce(trip);
    receivingAccount.mockResolvedValueOnce({ kind: "phone", masked: "xxx-xxx-5678" as MaskedPromptPayId, last4: "5678" });
    render(await open({ accountChanged: "1" }));
    expect(screen.getByRole("link", { name: /พร้อมเพย์รับเงิน/ }).getAttribute("href")).toBe("/trips/t1/promptpay?from=settings");
    expect(await screen.findByText(strings.receivingAccount.change.toast)).toBeTruthy();
  });

  it("shows no such row when someone else holds the money", async () => {
    getTrip.mockResolvedValueOnce(trip);
    render(await open());
    expect(screen.queryByRole("link", { name: /พร้อมเพย์รับเงิน/ })).toBeNull();
  });
});
