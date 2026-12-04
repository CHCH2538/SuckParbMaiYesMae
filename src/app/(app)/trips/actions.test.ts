import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeTablesDb } from "@/test/fake-tables-db";

// The real runAction and createTrip, on a fake database: what the create-Trip form gets back.
const fake = vi.hoisted(() => ({ current: null as ReturnType<typeof fakeTablesDb> | null }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`redirect ${url}`);
  },
}));
vi.mock("@/server/auth/session", () => ({ getActor: async () => ({ userId: "U0123456789abcdef0123456789abcdef", name: "ต้น" }) }));
vi.mock("@/server/data/db", () => ({ tablesDb: () => fake.current!.db }));

const { createTripAction } = await import("./actions");

const newTrip = {
  details: { name: "ญี่ปุ่น", destination: "Tokyo", startDate: "2027-04-03", endDate: "2027-04-07" },
  look: { code: "HND", theme: { kind: "preset", id: "tomato" }, sticker: "tokyo_tower" },
  promptPayId: "0812345678",
};

beforeEach(() => {
  fake.current = fakeTablesDb();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-05T10:00:00.000Z"));
});
afterEach(() => vi.useRealTimers());

describe("createTripAction (SUC-40)", () => {
  it("returns the hourly limit as an invalid result on the trip, not a throw, and saves nothing", async () => {
    for (let i = 0; i < 5; i++) await expect(createTripAction(newTrip)).rejects.toThrow(/^redirect \/trips\/.+\/invite\?created=1$/);
    await expect(createTripAction(newTrip)).resolves.toEqual({ ok: false, error: "invalid", issues: [{ path: "trip", code: "rate_limited" }] });
    expect(fake.current!.tables("trips")).toHaveLength(5);
  });
});
