import "server-only";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { prepareZXingModule, readBarcodes } from "zxing-wasm/reader";
import { readSlipQr } from "@/domain/slip-qr";

/**
 * The Slip check (SUC-13): one interface, so a bank-confirmed service can replace the in-app QR read
 * later without touching intake or the screens (ADR 0001). Nothing it reads is ever logged.
 */
export type SlipCheck =
  | { qr: "unreadable" }
  | {
      qr: "ok";
      /** SHA-256 (hex) of the sending bank code and transaction reference: the reuse key. */
      qrKey: string;
      /** A bank-verified service only: when the transfer happened (ISO). The in-app read never sets it. */
      verifiedTransferAt?: string;
      /** A bank-verified service only: whether the money reached the current Money holder. */
      receiver?: { matchesHolder: boolean };
    };

/** Checks a cleaned Slip image (JPEG bytes from cleanSlipImage). */
export type SlipChecker = (jpeg: Uint8Array) => Promise<SlipCheck>;

export const slipQrKey = (bankCode: string, transRef: string) => createHash("sha256").update(`${bankCode}:${transRef}`).digest("hex");

let wasmReady: Promise<void> | null = null;

/**
 * The reader's WebAssembly, read as a plain file (a bundler must not turn it into a module). On Vercel
 * it is shipped with the function by `outputFileTracingIncludes` in next.config.ts.
 */
export const READER_WASM = "node_modules/zxing-wasm/dist/reader/zxing_reader.wasm";

/** Loads the QR reader's WebAssembly from node_modules: never from a CDN at run time. */
function loadReader(): Promise<void> {
  wasmReady ??= (async () => {
    const wasm = await readFile(join(process.cwd(), READER_WASM));
    await prepareZXingModule({
      overrides: { wasmBinary: wasm.buffer.slice(wasm.byteOffset, wasm.byteOffset + wasm.byteLength) as ArrayBuffer },
      fireImmediately: true,
    });
  })().catch((error: unknown) => {
    wasmReady = null;
    throw error;
  });
  return wasmReady;
}

/** The in-app check: read the Slip's QR, nothing else (the QR has no amount or receiver). */
export const inAppSlipCheck: SlipChecker = async (jpeg) => {
  await loadReader();
  const found = await readBarcodes(jpeg, { formats: ["QRCode", "MicroQRCode"], maxNumberOfSymbols: 4, tryHarder: true });
  for (const { isValid, text } of found) {
    const qr = isValid ? readSlipQr(text) : null;
    if (qr) return { qr: "ok", qrKey: slipQrKey(qr.bankCode, qr.transRef) };
  }
  return { qr: "unreadable" };
};
