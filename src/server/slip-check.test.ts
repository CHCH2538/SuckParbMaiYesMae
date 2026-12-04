import { describe, expect, it } from "vitest";
import { fakeSlipJpeg, slipQrText } from "@/test/fake-slip";
import { cleanSlipImage } from "./slip-image";
import { inAppSlipCheck, slipQrKey } from "./slip-check";

async function check(bytes: Buffer) {
  const cleaned = await cleanSlipImage(new Uint8Array(bytes));
  if (!cleaned.ok) throw new Error(cleaned.code);
  return inAppSlipCheck(cleaned.jpeg);
}

describe("inAppSlipCheck", () => {
  it("reads the Slip QR from a cleaned image and keys it by bank code and transaction ref", async () => {
    const result = await check(await fakeSlipJpeg(slipQrText("014", "2026120512345678ABCDE")));
    expect(result).toEqual({ qr: "ok", qrKey: slipQrKey("014", "2026120512345678ABCDE") });
    // The key is a hash: the ref itself is never stored.
    expect(result.qr === "ok" && result.qrKey).toMatch(/^[0-9a-f]{64}$/);
    expect(slipQrKey("014", "A")).not.toBe(slipQrKey("004", "A"));
  });

  it("calls a Slip with no QR, or a QR that is not a Slip's, unreadable", async () => {
    expect(await check(await fakeSlipJpeg(null))).toEqual({ qr: "unreadable" });
    expect(await check(await fakeSlipJpeg("https://example.com"))).toEqual({ qr: "unreadable" });
  });
});
