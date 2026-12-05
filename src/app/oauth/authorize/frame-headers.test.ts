import { describe, expect, it } from "vitest";
import nextConfig from "../../../../next.config";

describe("/oauth/authorize can't be framed (SUC-29, clickjacking)", () => {
  it("every page sends frame-ancestors 'none' and X-Frame-Options DENY, and no later rule loosens them for /oauth", async () => {
    const rules = await nextConfig.headers!();
    const all = rules.find((r) => r.source === "/:path*")!;
    const value = (key: string) => all.headers.find((h) => h.key === key)?.value;
    expect(value("Content-Security-Policy")).toContain("frame-ancestors 'none'");
    expect(value("X-Frame-Options")).toBe("DENY");
    const later = rules.filter((r) => r !== all && r.source.startsWith("/oauth"));
    for (const rule of later) for (const h of rule.headers) expect(["Content-Security-Policy", "X-Frame-Options"]).not.toContain(h.key);
  });
});
