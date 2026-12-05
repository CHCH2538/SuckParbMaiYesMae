import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { IMAGE_UPLOAD_MAX_BYTES } from "./limits";
import { cleanSlipImage } from "./slip-image";

const photo = (format: "jpeg" | "png" | "webp" | "gif", size = { width: 40, height: 60 }) =>
  sharp({ create: { ...size, channels: 3, background: "#fafafa" } })
    .withMetadata({ exif: { IFD0: { Make: "PhoneMaker", Copyright: "someone" } }, orientation: 6 })
    .toFormat(format)
    .toBuffer();

describe("cleanSlipImage", () => {
  it("takes JPEG, PNG and WebP by their bytes and returns a JPEG with no EXIF or other metadata", async () => {
    for (const format of ["jpeg", "png", "webp"] as const) {
      const input = await photo(format);
      if (format === "jpeg") expect((await sharp(input).metadata()).exif).toBeDefined();
      const result = await cleanSlipImage(new Uint8Array(input));
      expect(result.ok).toBe(true);
      if (!result.ok) continue;
      const meta = await sharp(result.jpeg).metadata();
      expect(meta.format).toBe("jpeg");
      expect(meta.exif).toBeUndefined();
      expect(meta.icc).toBeUndefined();
      expect(meta.xmp).toBeUndefined();
      expect(meta.orientation).toBeUndefined();
    }
  });

  it("applies the EXIF orientation before dropping it, so the Slip stays upright", async () => {
    const result = await cleanSlipImage(new Uint8Array(await photo("jpeg")));
    expect(result.ok && (await sharp(result.jpeg).metadata())).toMatchObject({ width: 60, height: 40 });
  });

  it("shrinks the longest edge to 2000 px", async () => {
    const tall = await sharp({ create: { width: 1500, height: 3000, channels: 3, background: "#fafafa" } }).png().toBuffer();
    const result = await cleanSlipImage(new Uint8Array(tall));
    expect(result.ok && (await sharp(result.jpeg).metadata())).toMatchObject({ width: 1000, height: 2000 });
  });

  it("refuses anything that is not a JPEG, PNG or WebP by its bytes: GIF, SVG, text, a fake header", async () => {
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"/>');
    const fakePng = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(64, 1)]);
    for (const bytes of [await photo("gif"), svg, Buffer.from("not an image at all"), fakePng, Buffer.alloc(0)]) {
      expect(await cleanSlipImage(new Uint8Array(bytes))).toEqual({ ok: false, code: "not_image" });
    }
  });

  it("refuses more than 1.5 MB before reading it", async () => {
    expect(IMAGE_UPLOAD_MAX_BYTES).toBe(1.5 * 1024 * 1024);
    const big = new Uint8Array(IMAGE_UPLOAD_MAX_BYTES + 1);
    big.set([0xff, 0xd8, 0xff]);
    expect(await cleanSlipImage(big)).toEqual({ ok: false, code: "too_big" });
  });
});
