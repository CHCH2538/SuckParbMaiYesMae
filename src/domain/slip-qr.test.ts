import { describe, expect, it } from "vitest";
import { crc16 } from "./promptpay-qr";
import { readSlipQr } from "./slip-qr";

const tlv = (id: string, value: string) => `${id}${String(value.length).padStart(2, "0")}${value}`;

/** A Slip QR the way Thai bank apps print it: API ID, sending bank, transaction ref, country, CRC. */
function slipQr(bank: string, ref: string, { dropCrcZeros = false } = {}) {
  const body = tlv("00", tlv("00", "000001") + tlv("01", bank) + tlv("02", ref)) + tlv("51", "TH") + "9104";
  const crc = crc16(body);
  if (!dropCrcZeros) return body + crc;
  const short = crc.replace(/^0+/, "");
  return body.slice(0, -2) + String(short.length).padStart(2, "0") + short;
}

describe("readSlipQr", () => {
  it("reads the sending bank code and transaction reference", () => {
    expect(readSlipQr(slipQr("014", "2026120512345678ABCDE"))).toEqual({ bankCode: "014", transRef: "2026120512345678ABCDE" });
  });

  // CRC-16/CCITT-FALSE worked out separately (not with this repo's crc16): 09B7.
  const WORKED = "004400060000010103002022301422901234ABCD5678EFGH5102TH910409B7";

  it("matches a worked example", () => {
    expect(slipQr("002", "01422901234ABCD5678EFGH")).toBe(WORKED);
    expect(readSlipQr(WORKED)).toEqual({ bankCode: "002", transRef: "01422901234ABCD5678EFGH" });
  });

  it("tolerates a CRC printed without its leading zeros", () => {
    const shortened = WORKED.replace(/910409B7$/, "91039B7");
    expect(slipQr("002", "01422901234ABCD5678EFGH", { dropCrcZeros: true })).toBe(shortened);
    expect(readSlipQr(shortened)).toEqual({ bankCode: "002", transRef: "01422901234ABCD5678EFGH" });
  });

  it("refuses a wrong CRC, a broken TLV, a missing bank or ref, and other QR codes", () => {
    const good = slipQr("014", "ABC123");
    expect(readSlipQr(good.slice(0, -1) + (good.endsWith("0") ? "1" : "0"))).toBeNull();
    expect(readSlipQr(good.slice(0, 10))).toBeNull();
    expect(readSlipQr("")).toBeNull();
    const noRef = tlv("00", tlv("00", "000001") + tlv("01", "014")) + tlv("51", "TH") + "9104";
    expect(readSlipQr(noRef + crc16(noRef))).toBeNull();
    const badBank = tlv("00", tlv("00", "000001") + tlv("01", "1A") + tlv("02", "X1")) + tlv("51", "TH") + "9104";
    expect(readSlipQr(badBank + crc16(badBank))).toBeNull();
    // A PromptPay payment QR is not a Slip.
    expect(readSlipQr("00020101021229370016A000000677010111011300668123456785303764540510000.005802TH6304ABCD")).toBeNull();
    expect(readSlipQr("https://example.com/slip")).toBeNull();
  });
});
