import { beforeEach, describe, expect, it, vi } from "vitest";

const revalidatePath = vi.fn();
vi.mock("next/cache", () => ({ revalidatePath: (...args: unknown[]) => revalidatePath(...args) }));
const redirect = vi.fn((url: string) => {
  throw new Error(`redirect ${url}`);
});
vi.mock("next/navigation", () => ({ redirect: (url: string) => redirect(url) }));
const runAction = vi.fn();
vi.mock("@/server/data", () => ({ runAction: (...args: unknown[]) => runAction(...args) }));
vi.mock("@/server/data/itinerary", () => ({
  deleteItineraryItem: { name: "deleteItineraryItem" },
  moveItineraryItem: { name: "moveItineraryItem" },
  saveItineraryItem: { name: "saveItineraryItem" },
}));

const { deleteItineraryItemAction, moveItineraryItemAction, saveItineraryItemAction } = await import("./actions");

const form = (entries: Array<[string, string]>) => {
  const data = new FormData();
  for (const [k, v] of entries) data.append(k, v);
  return data;
};

beforeEach(() => {
  runAction.mockReset();
  revalidatePath.mockReset();
  redirect.mockClear();
});

describe("Itinerary actions", () => {
  it("sends the add/edit sheet's fields as text, and nothing else", async () => {
    runAction.mockResolvedValue({ ok: false, error: "invalid", issues: [] });
    await saveItineraryItemAction(
      null,
      form([
        ["tripId", "t1"],
        ["itemId", ""],
        ["date", "2027-04-03"],
        ["time", ""],
        ["title", "ซูชิ"],
        ["note", "ร้านเล็ก"],
        ["mapUrl", "https://maps.app.goo.gl/abc"],
        ["position", "0"],
      ]),
    );
    expect(runAction).toHaveBeenCalledWith(
      { name: "saveItineraryItem" },
      { tripId: "t1", itemId: "", date: "2027-04-03", time: "", title: "ซูชิ", note: "ร้านเล็ก", mapUrl: "https://maps.app.goo.gl/abc" },
    );
  });

  it("sends a move's item and direction, and a delete's item", async () => {
    runAction.mockResolvedValue({ ok: false, error: "forbidden" });
    await moveItineraryItemAction(null, form([["tripId", "t1"], ["itemId", "i1"], ["direction", "down"]]));
    expect(runAction).toHaveBeenLastCalledWith({ name: "moveItineraryItem" }, { tripId: "t1", itemId: "i1", direction: "down" });
    await deleteItineraryItemAction(null, form([["tripId", "t1"], ["itemId", "i1"]]));
    expect(runAction).toHaveBeenLastCalledWith({ name: "deleteItineraryItem" }, { tripId: "t1", itemId: "i1" });
  });

  it("returns a refusal as it is, without going anywhere", async () => {
    runAction.mockResolvedValue({ ok: false, error: "forbidden" });
    expect(await saveItineraryItemAction(null, form([["tripId", "t1"]]))).toEqual({ ok: false, error: "forbidden" });
    expect(await moveItineraryItemAction(null, form([["tripId", "t1"]]))).toEqual({ ok: false, error: "forbidden" });
    expect(await deleteItineraryItemAction(null, form([["tripId", "t1"]]))).toEqual({ ok: false, error: "forbidden" });
    expect(redirect).not.toHaveBeenCalled();
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("goes back to the Itinerary after a save or a delete; a move stays on it", async () => {
    runAction.mockResolvedValue({ ok: true, data: { itemId: "i1" } });
    await expect(saveItineraryItemAction(null, form([["tripId", "t1"]]))).rejects.toThrow(/^redirect \/trips\/t1\/itinerary$/);
    runAction.mockResolvedValue({ ok: true, data: undefined });
    await expect(deleteItineraryItemAction(null, form([["tripId", "t1"]]))).rejects.toThrow(/^redirect \/trips\/t1\/itinerary$/);
    expect(await moveItineraryItemAction(null, form([["tripId", "t1"]]))).toEqual({ ok: true, data: undefined });
    expect(revalidatePath).toHaveBeenCalledTimes(3);
  });
});
