// Client-safe. Shrinks a picked Slip before it is sent (SUC-12): the longest edge at 2000 px, saved as a
// JPEG at quality 0.85, so a Slip screenshot is about 200–600 KB. Drawing on a canvas also drops the
// photo's EXIF. The server still checks the bytes and re-encodes (src/server/slip-image.ts).

/**
 * The largest photo the browser takes before shrinking it (a Slip, or a Receipt in SUC-21): too_big
 * above this. What reaches the server is the shrunk JPEG, capped at IMAGE_UPLOAD_MAX_BYTES there (src/server/limits).
 */
export const PICKED_IMAGE_MAX_BYTES = 20 * 1024 * 1024;

const MAX_EDGE = 2000;
const QUALITY = 0.85;

/** Throws when the browser cannot read `file` as an image (SlipSender shows not_image). */
export async function prepareSlipImage(file: File): Promise<File> {
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("No canvas");
    context.drawImage(bitmap, 0, 0, width, height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", QUALITY));
    if (!blob) throw new Error("Could not encode the Slip");
    return new File([blob], "slip.jpg", { type: "image/jpeg" });
  } finally {
    bitmap.close();
  }
}
