import { beforeEach, describe, expect, it, vi } from "vitest";

const revalidatePath = vi.fn();
vi.mock("next/cache", () => ({ revalidatePath: (...args: unknown[]) => revalidatePath(...args) }));
class Redirect extends Error {
  constructor(readonly url: string) {
    super(url);
  }
}
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Redirect(url);
  },
}));
const runAction = vi.fn();
vi.mock("@/server/data", () => ({ getDataContext: async () => ({}), runAction: (...args: unknown[]) => runAction(...args) }));
const isClosedTripFor = vi.fn(async () => false);
vi.mock("@/server/data/pool-expenses", () => ({ isClosedTripFor: () => isClosedTripFor() }));
vi.mock("@/server/data/close-trip", () => ({ closeTrip: { name: "closeTrip" } }));

const { closeTripAction } = await import("./close-actions");

const V = "0123456789abcdef";
const form = (entries: Record<string, string>) => {
  const data = new FormData();
  for (const [k, v] of Object.entries(entries)) data.append(k, v);
  return data;
};

beforeEach(() => {
  revalidatePath.mockReset();
  runAction.mockReset();
  isClosedTripFor.mockReset().mockResolvedValue(false);
});

describe("closeTripAction", () => {
  it("closes the Trip bound by the page with the form's version and tick, then goes to the Closed Trip home with its toast", async () => {
    runAction.mockResolvedValue({ ok: true, data: { openTransfers: 1 } });
    const done = await closeTripAction("trip1", null, form({ tripId: "other", version: V, confirmUnsettled: "1" })).catch((e: unknown) => e);
    expect(runAction).toHaveBeenCalledWith({ name: "closeTrip" }, { tripId: "trip1", version: V, confirmUnsettled: "1" });
    expect(revalidatePath).toHaveBeenCalledWith("/trips/[tripId]", "layout");
    expect((done as Redirect).url).toBe("/trips/trip1?closed=1");
  });

  it("sends no tick when the box wasn't ticked, for the data layer to refuse with transfers open", async () => {
    runAction.mockResolvedValue({ ok: false, error: "invalid", issues: [{ path: "confirmUnsettled", code: "required" }] });
    expect(await closeTripAction("trip1", null, form({ version: V }))).toEqual({ ok: false, error: "invalid", issues: [{ path: "confirmUnsettled", code: "required" }] });
    expect(runAction).toHaveBeenCalledWith({ name: "closeTrip" }, { tripId: "trip1", version: V, confirmUnsettled: undefined });
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("answers `changed` when the Settlement moved on since the sheet opened", async () => {
    runAction.mockResolvedValue({ ok: false, error: "invalid", issues: [{ path: "version", code: "changed" }] });
    expect(await closeTripAction("trip1", null, form({ version: V }))).toEqual({ ok: false, error: "changed" });
  });

  it("a refusal because the Trip is already Closed (a second tap) goes to the Closed Trip home; any other refusal as it is", async () => {
    runAction.mockResolvedValue({ ok: false, error: "forbidden" });
    expect(await closeTripAction("trip1", null, form({ version: V }))).toEqual({ ok: false, error: "forbidden" });
    isClosedTripFor.mockResolvedValue(true);
    const done = await closeTripAction("trip1", null, form({ version: V })).catch((e: unknown) => e);
    expect((done as Redirect).url).toBe("/trips/trip1?closed=1");
  });
});
