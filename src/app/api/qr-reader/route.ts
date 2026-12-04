import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ZXING_WASM_VERSION } from "zxing-wasm/reader";

/**
 * The QR reader's WebAssembly for the browser (SUC-48): the Money holder's own bank QR is read on their
 * device, so the picture never leaves it. Served from here, never from a CDN. Shipped with this route
 * by `outputFileTracingIncludes` in next.config.ts. The file is public code: nothing about anyone.
 */
const WASM = "node_modules/zxing-wasm/dist/reader/zxing_reader.wasm";

let bytes: Promise<Uint8Array> | null = null;

export async function GET(request: Request) {
  bytes ??= readFile(join(process.cwd(), WASM)).catch((error: unknown) => {
    bytes = null;
    throw error;
  });
  // The page asks for ?v=<the reader's version>: that URL's bytes never change, so it may be kept.
  const pinned = new URL(request.url).searchParams.get("v") === ZXING_WASM_VERSION;
  return new Response(new Uint8Array(await bytes), {
    headers: {
      "Content-Type": "application/wasm",
      "Cache-Control": pinned ? "public, max-age=31536000, immutable" : "public, max-age=3600",
    },
  });
}
