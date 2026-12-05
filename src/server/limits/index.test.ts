import sharp from "sharp";
import { afterEach, describe, expect, it, vi } from "vitest";
import { fakeTablesDb } from "@/test/fake-tables-db";
import { checkLimit, deleteOldLimitWindows, IMAGE_UPLOAD_MAX_BYTES, readImageUpload } from "./index";

// Obviously fake LINE user IDs.
const ANN = "U0123456789abcdef0123456789abcdef";
const BEN = "Ufedcba9876543210fedcba9876543210";
const AT = new Date("2027-01-10T03:00:10.000Z");
const later = (ms: number) => new Date(AT.getTime() + ms);

afterEach(() => {
  vi.useRealTimers();
});

describe("checkLimit", () => {
  it("allows up to the limit in one minute and refuses a burst over it", async () => {
    const { db } = fakeTablesDb();
    const results = [];
    for (let i = 0; i < 4; i++) results.push(await checkLimit(db, "write", ANN, { perMinute: 3 }, later(i * 1000)));
    expect(results).toEqual([true, true, true, false]);
  });

  it("counts a burst of calls at the same moment exactly, the first ones in the minute included", async () => {
    const { db } = fakeTablesDb();
    const results = await Promise.all(Array.from({ length: 8 }, () => checkLimit(db, "write", ANN, { perMinute: 5 }, AT)));
    expect(results.filter(Boolean)).toHaveLength(5);
  });

  it("starts again in the next minute", async () => {
    const { db } = fakeTablesDb();
    expect(await checkLimit(db, "write", ANN, { perMinute: 1 }, AT)).toBe(true);
    expect(await checkLimit(db, "write", ANN, { perMinute: 1 }, later(1000))).toBe(false);
    expect(await checkLimit(db, "write", ANN, { perMinute: 1 }, later(60_000))).toBe(true);
  });

  it("counts each person and each scope on its own", async () => {
    const { db } = fakeTablesDb();
    expect(await checkLimit(db, "write", ANN, { perMinute: 1 }, AT)).toBe(true);
    expect(await checkLimit(db, "write", BEN, { perMinute: 1 }, AT)).toBe(true);
    expect(await checkLimit(db, "bot", ANN, { perMinute: 1 }, AT)).toBe(true);
    expect(await checkLimit(db, "write", ANN, { perMinute: 1 }, AT)).toBe(false);
  });

  it("keeps no LINE user ID in the stored row", async () => {
    const fake = fakeTablesDb();
    await checkLimit(fake.db, "write", ANN, { perMinute: 1 }, AT);
    expect(JSON.stringify(fake.tables("rate_limits"))).not.toContain(ANN);
  });

  it("lets the action through and logs the error name only when the counter can't be reached", async () => {
    const { db } = fakeTablesDb({ failOnCreate: (tableId) => tableId === "rate_limits" });
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect(await checkLimit(db, "write", ANN, { perMinute: 1 }, AT)).toBe(true);
    expect(log).toHaveBeenCalledOnce();
    expect(JSON.stringify(log.mock.calls)).not.toContain(ANN);
  });
});

describe("deleteOldLimitWindows", () => {
  it("deletes counters older than an hour and keeps the recent ones", async () => {
    const fake = fakeTablesDb();
    vi.useFakeTimers({ now: AT, toFake: ["Date"] });
    await checkLimit(fake.db, "write", ANN, { perMinute: 5 }, AT);
    vi.setSystemTime(later(2 * 60 * 60_000));
    await checkLimit(fake.db, "write", BEN, { perMinute: 5 }, later(2 * 60 * 60_000));
    expect(await deleteOldLimitWindows(fake.db, later(2 * 60 * 60_000))).toBe(1);
    expect(fake.tables("rate_limits")).toHaveLength(1);
  });
});

const jpeg = async () => sharp({ create: { width: 20, height: 20, channels: 3, background: "#fafafa" } }).jpeg().toBuffer();

describe("readImageUpload", () => {
  it("takes a JPEG, PNG or WebP by its bytes", async () => {
    const bytes = new Uint8Array(await jpeg());
    expect(await readImageUpload(new File([bytes], "slip.jpg", { type: "image/jpeg" }))).toEqual({ ok: true, bytes });
  });

  it("refuses a file that is too large, before reading it", async () => {
    const big = new File([new Uint8Array(IMAGE_UPLOAD_MAX_BYTES + 1)], "slip.jpg", { type: "image/jpeg" });
    const read = vi.spyOn(big, "arrayBuffer");
    expect(await readImageUpload(big)).toEqual({ ok: false, code: "too_big" });
    expect(read).not.toHaveBeenCalled();
  });

  it("refuses a file of the wrong type, whatever its name and MIME type say", async () => {
    const pdf = new File(["%PDF-1.7 not an image"], "slip.jpg", { type: "image/jpeg" });
    const svg = new File(['<svg xmlns="http://www.w3.org/2000/svg"/>'], "slip.png", { type: "image/png" });
    expect(await readImageUpload(pdf)).toEqual({ ok: false, code: "not_image" });
    expect(await readImageUpload(svg)).toEqual({ ok: false, code: "not_image" });
  });

  it("refuses a missing or empty field, or text in place of a file", async () => {
    expect(await readImageUpload(null)).toEqual({ ok: false, code: "required" });
    expect(await readImageUpload("slip.jpg")).toEqual({ ok: false, code: "required" });
    expect(await readImageUpload(new File([], "slip.jpg"))).toEqual({ ok: false, code: "required" });
  });
});
