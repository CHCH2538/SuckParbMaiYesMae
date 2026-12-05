import { beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";
import { z } from "zod";

const actor = vi.hoisted(() => ({ current: null as { userId: string; name: string } | null }));
const fake = vi.hoisted(() => ({ current: null as unknown as ReturnType<typeof import("@/test/fake-tables-db").fakeTablesDb> }));
vi.mock("../auth/session", () => ({ getActor: async () => actor.current }));
vi.mock("./db", () => ({ tablesDb: () => fake.current.db }));

const { fakeTablesDb } = await import("@/test/fake-tables-db");
const { WRITES_PER_MINUTE } = await import("../limits");
const { defineMutation, runAction, runMutation } = await import("./index");

const rename = defineMutation({
  name: "rename",
  input: z.object({ name: z.string().min(1) }),
  authorize: (ctx) => ctx.actor !== null,
  run: async (ctx, input) => ({ name: input.name, sawDb: ctx.db === fake.current.db }),
});

const explode = defineMutation({
  name: "explode",
  input: z.object({}),
  authorize: () => true,
  run: async () => {
    throw new Error("secret detail 0812345678");
  },
});

beforeEach(() => {
  actor.current = { userId: "U1", name: "ต้น" };
  fake.current = fakeTablesDb();
});

describe("runMutation", () => {
  it("passes the session's actor and the data layer's db", async () => {
    await expect(runMutation(rename, { name: "x" })).resolves.toEqual({ name: "x", sawDb: true });
  });
});

describe("runAction", () => {
  it("returns data on success", async () => {
    await expect(runAction(rename, { name: "x" })).resolves.toEqual({ ok: true, data: { name: "x", sawDb: true } });
  });

  it("returns field issues for invalid input, without the values", async () => {
    const result = await runAction(rename, { name: "" });
    expect(result).toEqual({ ok: false, error: "invalid", issues: [{ path: "name", code: "too_small" }] });
  });

  it("returns forbidden for a refused actor", async () => {
    actor.current = null;
    await expect(runAction(rename, { name: "x" })).resolves.toEqual({ ok: false, error: "forbidden" });
  });

  it("returns failed and logs only the error name for anything else", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    await expect(runAction(explode, {})).resolves.toEqual({ ok: false, error: "failed" });
    expect(JSON.stringify(log.mock.calls)).not.toContain("0812345678");
    log.mockRestore();
  });

  it("returns rate_limited for a burst over WRITES_PER_MINUTE, before validating or running", async () => {
    vi.useFakeTimers({ now: new Date("2027-01-10T03:00:10.000Z"), toFake: ["Date"] }); // all in one minute
    onTestFinished(() => void vi.useRealTimers());
    const run = vi.fn(async () => undefined);
    const counted = defineMutation({ name: "counted", input: z.object({}), authorize: () => true, run });
    for (let i = 0; i < WRITES_PER_MINUTE; i++) expect((await runAction(counted, {})).ok).toBe(true);
    await expect(runAction(counted, {})).resolves.toEqual({ ok: false, error: "rate_limited" });
    await expect(runAction(rename, { name: "" })).resolves.toEqual({ ok: false, error: "rate_limited" });
    expect(run).toHaveBeenCalledTimes(WRITES_PER_MINUTE);
    // Someone else is counted on their own.
    actor.current = { userId: "U2", name: "มิ้นท์" };
    await expect(runAction(counted, {})).resolves.toEqual({ ok: true, data: undefined });
  });

  it("does not count signed-out calls: authorize refuses them anyway", async () => {
    actor.current = null;
    await runAction(rename, { name: "x" });
    expect(fake.current.tables("rate_limits")).toHaveLength(0);
  });
});
