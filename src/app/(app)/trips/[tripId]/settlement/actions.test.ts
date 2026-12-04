import { beforeEach, describe, expect, it, vi } from "vitest";

const revalidatePath = vi.fn();
vi.mock("next/cache", () => ({ revalidatePath: (...args: unknown[]) => revalidatePath(...args) }));
const runAction = vi.fn();
vi.mock("@/server/data", () => ({ runAction: (...args: unknown[]) => runAction(...args) }));
vi.mock("@/server/data/settlement", () => ({
  startSettlement: { name: "startSettlement" },
  markTransferSent: { name: "markTransferSent" },
  markTransferReceived: { name: "markTransferReceived" },
}));

const { markTransferSentAction, receiveTransferAction, startSettlementAction } = await import("./actions");

const T = "0123456789abcdef01234567";
const V = "0123456789abcdef";
const form = (entries: Record<string, string>) => {
  const data = new FormData();
  for (const [k, v] of Object.entries(entries)) data.append(k, v);
  return data;
};
const sheetForm = form({ transferId: T, version: V, amountSatang: "1", toMemberId: "m9" });

beforeEach(() => {
  revalidatePath.mockReset();
  runAction.mockReset();
});

describe("startSettlementAction", () => {
  it("starts the Trip bound by the page (it takes no form), and renders the Trip again", async () => {
    runAction.mockResolvedValue({ ok: true, data: { alreadyStarted: false } });
    expect(await startSettlementAction("trip1")).toEqual({ ok: true, data: undefined });
    expect(runAction).toHaveBeenCalledWith({ name: "startSettlement" }, { tripId: "trip1" });
    expect(revalidatePath).toHaveBeenCalledWith("/trips/[tripId]", "layout");
  });

  it("passes a refusal on, and renders nothing again", async () => {
    runAction.mockResolvedValue({ ok: false, error: "forbidden" });
    expect(await startSettlementAction("trip1")).toEqual({ ok: false, error: "forbidden" });
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});

describe.each([
  ["markTransferSentAction", markTransferSentAction, "markTransferSent"],
  ["receiveTransferAction", receiveTransferAction, "markTransferReceived"],
] as const)("%s", (_name, action, mutation) => {
  it("sends only the bound Trip and the form's transferId and version: never an amount or a Member", async () => {
    runAction.mockResolvedValue({ ok: true, data: { transferId: T } });
    expect(await action("trip1", null, sheetForm)).toEqual({ ok: true, data: undefined });
    expect(runAction).toHaveBeenCalledWith({ name: mutation }, { tripId: "trip1", transferId: T, version: V });
    expect(revalidatePath).toHaveBeenCalledWith("/trips/[tripId]", "layout");
  });

  it("answers `changed` when the transfers were worked out again, and `closed` on a Trip that takes no changes", async () => {
    runAction.mockResolvedValue({ ok: false, error: "invalid", issues: [{ path: "version", code: "changed" }] });
    expect(await action("trip1", null, sheetForm)).toEqual({ ok: false, error: "changed" });
    runAction.mockResolvedValue({ ok: false, error: "invalid", issues: [{ path: "trip", code: "closed" }] });
    expect(await action("trip1", null, sheetForm)).toEqual({ ok: false, error: "closed" });
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("passes any other refusal on as it is: forbidden, try again", async () => {
    runAction.mockResolvedValue({ ok: false, error: "forbidden" });
    expect(await action("trip1", null, sheetForm)).toEqual({ ok: false, error: "forbidden" });
    const tryAgain = { ok: false, error: "invalid", issues: [{ path: "settlement", code: "try_again" }] };
    runAction.mockResolvedValue(tryAgain);
    expect(await action("trip1", null, sheetForm)).toEqual(tryAgain);
  });

  it("sends a missing field as empty, for the data layer to refuse", async () => {
    runAction.mockResolvedValue({ ok: false, error: "invalid", issues: [{ path: "transferId", code: "invalid_format" }] });
    await action("trip1", null, form({}));
    expect(runAction).toHaveBeenCalledWith({ name: mutation }, { tripId: "trip1", transferId: "", version: "" });
  });
});
