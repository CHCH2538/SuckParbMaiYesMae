import { describe, expect, it } from "vitest";
import { isCronRequest } from "./cron-auth";

const SECRET = "a-test-secret-of-reasonable-length-123456";
const request = (authorization?: string) => new Request("https://example.test/api/cron/slip-drafts", { headers: authorization ? { authorization } : {} });

describe("isCronRequest", () => {
  it("accepts only `Authorization: Bearer <CRON_SECRET>`", () => {
    expect(isCronRequest(request(`Bearer ${SECRET}`), SECRET)).toBe(true);
    expect(isCronRequest(request(`Bearer ${SECRET}x`), SECRET)).toBe(false);
    expect(isCronRequest(request(SECRET), SECRET)).toBe(false);
    expect(isCronRequest(request(), SECRET)).toBe(false);
  });

  it("refuses everything when the secret is missing or too short to be one", () => {
    expect(isCronRequest(request("Bearer "), "")).toBe(false);
    expect(isCronRequest(request("Bearer undefined"), undefined)).toBe(false);
    expect(isCronRequest(request("Bearer short"), "short")).toBe(false);
  });
});
