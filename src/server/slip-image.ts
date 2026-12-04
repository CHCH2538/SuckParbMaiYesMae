import "server-only";
import sharp from "sharp";

/**
 * Slip intake's image step (SUC-12): what the server stores is never the uploaded file. The type is
 * read from the file's bytes (never its name or the browser's MIME type), then the image is decoded and
 * re-encoded as a JPEG, which drops EXIF, GPS, ICC and every other piece of metadata.
 */

/** The browser compresses first (prepareSlipImage); anything bigger is refused before decoding. */
export const SLIP_MAX_BYTES = 1.5 * 1024 * 1024;
const MAX_EDGE = 2000;
/** Decoding guard: a small file can claim a huge canvas. 2000 × 2000 Slips are far below this. */
const MAX_INPUT_PIXELS = 40_000_000;

type Format = "jpeg" | "png" | "webp";

const startsWith = (bytes: Uint8Array, signature: readonly number[], offset = 0) =>
  bytes.length >= offset + signature.length && signature.every((b, i) => bytes[offset + i] === b);

/** JPEG, PNG or WebP by magic bytes, or null. */
function sniff(bytes: Uint8Array): Format | null {
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return "jpeg";
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "png";
  if (startsWith(bytes, [0x52, 0x49, 0x46, 0x46]) && startsWith(bytes, [0x57, 0x45, 0x42, 0x50], 8)) return "webp";
  return null;
}

export type CleanSlipImage = { ok: true; jpeg: Buffer } | { ok: false; code: "not_image" | "too_big" };

export async function cleanSlipImage(bytes: Uint8Array): Promise<CleanSlipImage> {
  if (bytes.byteLength > SLIP_MAX_BYTES) return { ok: false, code: "too_big" };
  const format = sniff(bytes);
  if (!format) return { ok: false, code: "not_image" };
  try {
    const image = sharp(bytes, { limitInputPixels: MAX_INPUT_PIXELS, failOn: "error" });
    if ((await image.metadata()).format !== format) return { ok: false, code: "not_image" };
    const jpeg = await image
      .rotate() // applies the EXIF orientation; the output carries no metadata at all
      .resize({ width: MAX_EDGE, height: MAX_EDGE, fit: "inside", withoutEnlargement: true })
      .flatten({ background: "#ffffff" })
      .jpeg({ quality: 85 })
      .toBuffer();
    return { ok: true, jpeg };
  } catch {
    return { ok: false, code: "not_image" };
  }
}
