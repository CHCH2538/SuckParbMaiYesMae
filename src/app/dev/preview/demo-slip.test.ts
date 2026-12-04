import { readFile } from "node:fs/promises";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { cleanSlipImage } from "@/server/slip-image";

// The preview's fake Slip (#63 P2): an SVG can't be decoded by prepareSlipImage, so every send demo
// stopped at "can't open this image". It is a tiny JPEG with no real person's data and no metadata.
const bytes = () => readFile(new URL("./demo-slip.jpg", import.meta.url));

describe("the preview's demo Slip", () => {
  it("is a small JPEG with no metadata", async () => {
    const jpeg = await bytes();
    expect(jpeg.length).toBeLessThan(20 * 1024);
    const meta = await sharp(jpeg).metadata();
    expect(meta).toMatchObject({ format: "jpeg", width: 360, height: 600 });
    expect(meta.exif).toBeUndefined();
    expect(meta.icc).toBeUndefined();
    expect(meta.xmp).toBeUndefined();
  });

  it("goes through the real Slip intake's image step", async () => {
    expect(await cleanSlipImage(new Uint8Array(await bytes()))).toMatchObject({ ok: true });
  });
});
