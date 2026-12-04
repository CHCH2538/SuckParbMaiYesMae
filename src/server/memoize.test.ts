import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { memoizeFor } from "./memoize";

describe("memoizeFor", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("reuses the result until it expires, then calls again", async () => {
    const fn = vi.fn(async () => Math.random());
    const cached = memoizeFor(60_000, fn);

    const first = await cached();
    expect(await cached()).toBe(first);
    expect(fn).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(60_001);
    await cached();
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it("shares one in-flight call between concurrent callers", async () => {
    const fn = vi.fn(async () => true);
    const cached = memoizeFor(60_000, fn);
    await Promise.all([cached(), cached(), cached()]);
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it("does not keep a rejected call", async () => {
    const fn = vi.fn().mockRejectedValueOnce(new Error("down")).mockResolvedValueOnce("up");
    const cached = memoizeFor(60_000, fn);
    await expect(cached()).rejects.toThrow("down");
    await expect(cached()).resolves.toBe("up");
  });
});
