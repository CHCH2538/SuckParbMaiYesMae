import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
const redirect = vi.fn((url: string) => {
  throw new Error(`redirect ${url}`);
});
vi.mock("next/navigation", () => ({ redirect: (url: string) => redirect(url) }));
const runAction = vi.fn();
vi.mock("@/server/data", () => ({ runAction: (...args: unknown[]) => runAction(...args) }));
vi.mock("@/server/data/payments", () => ({ voidPayment: { name: "voidPayment" } }));

const { voidPaymentAction } = await import("./actions");

const form = (entries: Record<string, string>) => {
  const data = new FormData();
  for (const [k, v] of Object.entries(entries)) data.append(k, v);
  return data;
};

beforeEach(() => vi.clearAllMocks());

describe("voidPaymentAction (SUC-56 M5)", () => {
  it("voids with the bound Trip and payment and the typed reason, then back to the Pool log with the toast", async () => {
    runAction.mockResolvedValueOnce({ ok: true, data: { paymentId: "p1" } });
    await expect(voidPaymentAction("t1", "p1", null, form({ reason: "ซ้ำ" }))).rejects.toThrow("redirect /trips/t1/pool-log?voided=1");
    expect(runAction).toHaveBeenCalledWith({ name: "voidPayment" }, { tripId: "t1", paymentId: "p1", reason: "ซ้ำ" });
  });

  it("returns a refusal as it is", async () => {
    runAction.mockResolvedValueOnce({ ok: false, error: "forbidden" });
    expect(await voidPaymentAction("t1", "p1", null, form({}))).toEqual({ ok: false, error: "forbidden" });
    expect(runAction).toHaveBeenCalledWith({ name: "voidPayment" }, { tripId: "t1", paymentId: "p1", reason: "" });
    expect(redirect).not.toHaveBeenCalled();
  });
});
