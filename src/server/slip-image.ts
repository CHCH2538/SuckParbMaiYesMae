import "server-only";
import sharp from "sharp";
import { IMAGE_UPLOAD_MAX_BYTES, imageTypeOf } from "./limits";

/**
 * Slip intake's image step (SUC-12): what the server stores is never the uploaded file. The type is
 * read from the file's bytes (never its name or the browser's MIME type), then the image is decoded and
 * re-encoded as a JPEG, which drops EXIF, GPS, ICC and every other piece of metadata.
 */

const MAX_EDGE = 2000;
/** Decoding guard: a small file can claim a huge canvas. 2000 × 2000 Slips are far below this. */
const MAX_INPUT_PIXELS = 40_000_000;

export type CleanSlipImage = { ok: true; jpeg: Buffer } | { ok: false; code: "not_image" | "too_big" };

/** The size and type rules are the upload limits' (src/server/limits); anything bigger is refused before decoding. */
export async function cleanSlipImage(bytes: Uint8Array): Promise<CleanSlipImage> {
  if (bytes.byteLength > IMAGE_UPLOAD_MAX_BYTES) return { ok: false, code: "too_big" };
  const format = imageTypeOf(bytes);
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
