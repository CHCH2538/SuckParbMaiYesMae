import { describe, expect, it } from "vitest";
import { isValidLineSignature } from "./signature";

// Worked example, computed independently with:
//   printf '%s' '{"destination":"Ufake","events":[]}' | openssl dgst -sha256 -hmac 'fake-channel-secret' -binary | base64
const SECRET = "fake-channel-secret";
const BODY = Buffer.from('{"destination":"Ufake","events":[]}');
const SIGNATURE = "aueoBwem+MA4Ga2hxndEXQY3HuiU9xcjSqNwl5UQ7+0=";

describe("isValidLineSignature", () => {
  it("accepts the HMAC-SHA256 of the raw body, base64", () => {
    expect(isValidLineSignature(SECRET, BODY, SIGNATURE)).toBe(true);
  });

  it("refuses a missing, empty, wrong or truncated signature", () => {
    expect(isValidLineSignature(SECRET, BODY, null)).toBe(false);
    expect(isValidLineSignature(SECRET, BODY, "")).toBe(false);
    expect(isValidLineSignature(SECRET, BODY, SIGNATURE.replace("a", "b"))).toBe(false);
    expect(isValidLineSignature(SECRET, BODY, SIGNATURE.slice(0, 20))).toBe(false);
  });

  it("refuses a body changed by one byte, or signed with another secret", () => {
    expect(isValidLineSignature(SECRET, Buffer.from('{"destination":"Ufake","events":[ ]}'), SIGNATURE)).toBe(false);
    expect(isValidLineSignature("other-secret", BODY, SIGNATURE)).toBe(false);
  });
});
