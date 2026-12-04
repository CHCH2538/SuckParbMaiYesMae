import "server-only";

/** Never cached anywhere but this browser tab's memory, never sniffed, never run as a page. */
const PRIVATE = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
  "Content-Security-Policy": "default-src 'none'; sandbox",
  "Cross-Origin-Resource-Policy": "same-origin",
} as const;

/** The image route's answer: the JPEG, or a bare 404 that says nothing about why. */
export function slipImageResponse(jpeg: Uint8Array | null): Response {
  if (!jpeg) return new Response(null, { status: 404, headers: PRIVATE });
  return new Response(new Uint8Array(jpeg), {
    status: 200,
    headers: { ...PRIVATE, "Content-Type": "image/jpeg", "Content-Disposition": "inline", "Content-Length": String(jpeg.byteLength) },
  });
}
