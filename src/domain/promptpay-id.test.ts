import { describe, expect, it } from "vitest";
import { parsePromptPayId } from "./promptpay-id";

// A made-up 13-digit number with a valid check digit (not a real person's ID).
const NATIONAL_ID = "1101700230708";

describe("parsePromptPayId", () => {
  it("accepts a Thai mobile number, ignoring spaces and dashes", () => {
    expect(parsePromptPayId("081-234-5678")).toEqual({ kind: "phone", value: "0812345678" });
    expect(parsePromptPayId(" 09 1234 5678 ")).toEqual({ kind: "phone", value: "0912345678" });
  });

  it("accepts a national ID with a valid check digit", () => {
    expect(parsePromptPayId("1-1017-00230-70-8")).toEqual({ kind: "national-id", value: NATIONAL_ID });
  });

  it("refuses a national ID with a wrong check digit", () => {
    expect(parsePromptPayId("1101700230705")).toBeNull();
  });

  it("refuses anything else", () => {
    for (const bad of ["", "12345", "1812345678", "08123456789", "0812345678x", "+66812345678", "021234567"]) {
      expect(parsePromptPayId(bad), bad).toBeNull();
    }
  });
});
