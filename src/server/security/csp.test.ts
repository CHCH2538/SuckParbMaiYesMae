import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import nextConfig from "../../../next.config";
import { proxy } from "@/proxy";
import { SESSION_COOKIE } from "@/server/auth/cookies";

// PR 1 of SUC-58 reports only. PR 2 flips this to "content-security-policy".
const POLICY_HEADER = "content-security-policy-report-only";

function request(path: string, { signedIn = false } = {}) {
  const req = new NextRequest(new URL(path, "https://trippuan.example"));
  if (signedIn) req.cookies.set(SESSION_COOKIE, "session");
  return req;
}

function policyOf(response: Response): string {
  const policy = response.headers.get(POLICY_HEADER);
  if (!policy) throw new Error(`no ${POLICY_HEADER} header`);
  return policy;
}

function directive(policy: string, name: string): string[] {
  const found = policy.split(";").map((d) => d.trim().split(/\s+/)).find(([key]) => key === name);
  if (!found) throw new Error(`no ${name} directive in: ${policy}`);
  return found.slice(1);
}

function nonceOf(response: Response): string {
  const nonce = directive(policyOf(response), "script-src").find((source) => source.startsWith("'nonce-"));
  if (!nonce) throw new Error("no nonce in script-src");
  return nonce.slice("'nonce-".length, -1);
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("Content-Security-Policy (SUC-58)", () => {
  it("a signed-in page gets a script policy with a nonce and strict-dynamic", () => {
    const response = proxy(request("/trips/trip-1", { signedIn: true }));
    const scriptSrc = directive(policyOf(response), "script-src");
    expect(scriptSrc).toContain("'self'");
    expect(scriptSrc).toContain("'strict-dynamic'");
    expect(nonceOf(response)).toMatch(/^[A-Za-z0-9+/]{16,}={0,2}$/);
  });

  it("hands the same policy to the page render, so Next stamps its own scripts with the nonce", () => {
    const response = proxy(request("/trips/trip-1", { signedIn: true }));
    // NextResponse.next({ request: { headers } }) passes overridden request headers on like this.
    const seenByRender = response.headers.get("x-middleware-request-content-security-policy");
    expect(seenByRender).toBe(policyOf(response));
  });

  it("the LINE sign-in callback route gets the policy with a nonce", () => {
    const response = proxy(request("/auth/line/callback?code=c&state=s"));
    expect(nonceOf(response)).toBeTruthy();
  });

  it("the redirect to sign-in and the liff.state redirect carry the policy too", () => {
    expect(nonceOf(proxy(request("/trips/trip-1")))).toBeTruthy();
    expect(nonceOf(proxy(request("/?liff.state=%2Ftrips%2Ftrip-1")))).toBeTruthy();
  });

  it("every request gets a fresh nonce", () => {
    const nonces = new Set(Array.from({ length: 20 }, () => nonceOf(proxy(request("/trips/trip-1", { signedIn: true })))));
    expect(nonces.size).toBe(20);
  });

  it("only reports in PR 1: no enforcing policy from the proxy", () => {
    const response = proxy(request("/trips/trip-1", { signedIn: true }));
    expect(response.headers.get("content-security-policy")).toBeNull();
  });

  it("in production, scripts get neither unsafe-inline nor unsafe-eval", () => {
    vi.stubEnv("NODE_ENV", "production");
    const scriptSrc = directive(policyOf(proxy(request("/trips/trip-1", { signedIn: true }))), "script-src");
    expect(scriptSrc).not.toContain("'unsafe-inline'");
    expect(scriptSrc).not.toContain("'unsafe-eval'");
  });

  it("in development only, React's debugging gets unsafe-eval", () => {
    vi.stubEnv("NODE_ENV", "development");
    const scriptSrc = directive(policyOf(proxy(request("/trips/trip-1", { signedIn: true }))), "script-src");
    expect(scriptSrc).toContain("'unsafe-eval'");
    expect(scriptSrc).not.toContain("'unsafe-inline'");
  });

  it("locks down plugins, base, forms and framing, and names every outside source", () => {
    vi.stubEnv("NODE_ENV", "production");
    const policy = policyOf(proxy(request("/trips/trip-1", { signedIn: true })));
    expect(directive(policy, "default-src")).toEqual(["'self'"]);
    expect(directive(policy, "object-src")).toEqual(["'none'"]);
    expect(directive(policy, "base-uri")).toEqual(["'self'"]);
    expect(directive(policy, "form-action")).toEqual(["'self'"]);
    expect(directive(policy, "frame-ancestors")).toEqual(["'none'"]);
    // The LIFF SDK's own calls to LINE; nothing else leaves the site from the browser.
    expect(directive(policy, "connect-src").sort()).toEqual(
      ["'self'", "https://access.line.me", "https://api.line.me", "https://liff.line.me", "https://liffsdk.line-scdn.net"].sort(),
    );
  });

  it("next.config keeps enforcing the framing, base, plugin and form rules while the full policy only reports", async () => {
    const rules = await nextConfig.headers!();
    const everyPath = rules.find((rule) => rule.source === "/:path*");
    const enforced = everyPath?.headers.find((h) => h.key === "Content-Security-Policy")?.value ?? "";
    expect(directive(enforced, "frame-ancestors")).toEqual(["'none'"]);
    expect(directive(enforced, "base-uri")).toEqual(["'self'"]);
    expect(directive(enforced, "object-src")).toEqual(["'none'"]);
    expect(directive(enforced, "form-action")).toEqual(["'self'"]);
    expect(enforced).not.toContain("script-src");
  });
});
