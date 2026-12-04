import { describe, expect, it } from "vitest";
import { parsePromptPayId } from "./promptpay-id";
import { crc16, promptPayPayload } from "./promptpay-qr";

const phone = parsePromptPayId("081-234-5678")!;
const nationalId = parsePromptPayId("1101700230708")!;

/** Splits an EMVCo payload into [id, value] pairs, checking each length. */
function fields(payload: string): [string, string][] {
  const out: [string, string][] = [];
  for (let i = 0; i < payload.length; ) {
    const id = payload.slice(i, i + 2);
    const length = Number(payload.slice(i + 2, i + 4));
    out.push([id, payload.slice(i + 4, i + 4 + length)]);
    i += 4 + length;
  }
  return out;
}

describe("crc16", () => {
  it("matches the CRC-16/CCITT-FALSE check value", () => {
    expect(crc16("123456789")).toBe("29B1");
    expect(crc16("")).toBe("FFFF");
  });
});

describe("promptPayPayload", () => {
  // Expected payloads, with CRCs computed independently (Python binascii.crc_hqx, start 0xFFFF).
  it("builds the exact payload for a mobile number with an amount", () => {
    expect(promptPayPayload(phone, 1000050)).toBe(
      "00020101021229370016A000000677010111011300668123456785303764540810000.505802TH63049F9F",
    );
  });

  it("builds the exact static payload for a national ID", () => {
    expect(promptPayPayload(nationalId)).toBe(
      "00020101021129370016A0000006770101110213110170023070853037645802TH6304E850",
    );
  });

  it("puts a mobile number as 0066 plus the number without its 0, and a national ID as is", () => {
    const merchant = (payload: string) => fields(fields(payload).find(([id]) => id === "29")![1]);
    expect(merchant(promptPayPayload(phone, 100))).toEqual([["00", "A000000677010111"], ["01", "0066812345678"]]);
    expect(merchant(promptPayPayload(nationalId, 100))).toEqual([["00", "A000000677010111"], ["02", "1101700230708"]]);
  });

  it("writes the amount in baht with two decimals, and leaves it out of a static QR", () => {
    const amount = (payload: string) => fields(payload).find(([id]) => id === "54")?.[1];
    expect(amount(promptPayPayload(phone, 1))).toBe("0.01");
    expect(amount(promptPayPayload(phone, 77000))).toBe("770.00");
    expect(amount(promptPayPayload(phone, 123456789))).toBe("1234567.89");
    expect(amount(promptPayPayload(phone))).toBeUndefined();
    expect(fields(promptPayPayload(phone))[1]).toEqual(["01", "11"]);
    expect(fields(promptPayPayload(phone, 100))[1]).toEqual(["01", "12"]);
  });

  it("ends with a valid CRC over everything before it", () => {
    for (const payload of [promptPayPayload(phone, 1000050), promptPayPayload(nationalId), promptPayPayload(nationalId, 5)]) {
      const [rest, crc] = [payload.slice(0, -4), payload.slice(-4)];
      expect(rest.endsWith("6304")).toBe(true);
      expect(crc).toBe(crc16(rest));
      expect(crc).toMatch(/^[0-9A-F]{4}$/);
    }
  });

  it("refuses an amount that is zero, negative or not whole satang", () => {
    expect(() => promptPayPayload(phone, 0)).toThrow(RangeError);
    expect(() => promptPayPayload(phone, -100)).toThrow(RangeError);
    expect(() => promptPayPayload(phone, 10.5)).toThrow(TypeError);
  });
});
