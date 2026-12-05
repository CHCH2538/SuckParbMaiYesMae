import { beforeEach, describe, expect, it, vi } from "vitest";
import { checkAuthorizationRequest, type RawParams } from "./authorization-request";
import { clearClientMetadataCache } from "./client-metadata";

const CLIENT = "https://claude.ai/oauth/mcp-client-metadata";
const REDIRECT = "https://claude.ai/api/mcp/auth_callback";
const RESOURCE = "https://trippuan.vercel.app/api/mcp";
const CHALLENGE = "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM";

const fetcher = vi.fn(async () =>
  new Response(JSON.stringify({ client_id: CLIENT, client_name: "Claude", redirect_uris: [REDIRECT], token_endpoint_auth_method: "none" })),
);

const params = (overrides: RawParams = {}): RawParams => ({
  response_type: "code",
  client_id: CLIENT,
  redirect_uri: REDIRECT,
  code_challenge: CHALLENGE,
  code_challenge_method: "S256",
  state: "st-1",
  scope: "trips:read",
  resource: RESOURCE,
  ...overrides,
});

const check = (p: RawParams) => checkAuthorizationRequest(p, fetcher);

beforeEach(() => {
  clearClientMetadataCache();
  fetcher.mockClear();
});

describe("checkAuthorizationRequest", () => {
  it("accepts a well-formed request from Claude", async () => {
    await expect(check(params())).resolves.toEqual({
      ok: true,
      request: {
        client: { clientId: CLIENT, clientName: "Claude", host: "claude.ai", redirectUris: [REDIRECT] },
        redirectUri: REDIRECT,
        state: "st-1",
        codeChallenge: CHALLENGE,
        scopes: ["trips:read"],
        resource: RESOURCE,
      },
    });
  });

  it("reads trips:read when no scope is asked for, and both scopes when both are", async () => {
    await expect(check(params({ scope: undefined }))).resolves.toMatchObject({ request: { scopes: ["trips:read"] } });
    await expect(check(params({ scope: "trips:write trips:read" }))).resolves.toMatchObject({ request: { scopes: ["trips:read", "trips:write"] } });
  });

  it("is a client error, checked first, for a missing or non-Claude client ID (no fetch off the allowlist)", async () => {
    await expect(check(params({ client_id: undefined }))).resolves.toEqual({ ok: false, error: "client" });
    await expect(check(params({ client_id: "https://evil.example/c", redirect_uri: "https://evil.example/cb" }))).resolves.toEqual({ ok: false, error: "client" });
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("is a redirect error for a redirect URI the document does not list", async () => {
    await expect(check(params({ redirect_uri: "https://evil.example/cb" }))).resolves.toEqual({ ok: false, error: "redirect_uri" });
    await expect(check(params({ redirect_uri: undefined }))).resolves.toEqual({ ok: false, error: "redirect_uri" });
  });

  it.each([
    ["response_type token", { response_type: "token" }],
    ["the plain PKCE method", { code_challenge_method: "plain" }],
    ["no PKCE method", { code_challenge_method: undefined }],
    ["no code challenge", { code_challenge: undefined }],
    ["a malformed code challenge", { code_challenge: "short" }],
    ["no state", { state: undefined }],
    ["an empty state", { state: "" }],
    ["a scope we do not have", { scope: "trips:read admin" }],
    ["offline_access (not advertised)", { scope: "trips:read offline_access" }],
    ["no resource", { resource: undefined }],
    ["another resource", { resource: "https://evil.example/api/mcp" }],
    ["the resource with a trailing slash", { resource: `${RESOURCE}/` }],
    ["a parameter given twice", { state: ["a", "b"] }],
  ])("is invalid for %s", async (_why, overrides) => {
    await expect(check(params(overrides as RawParams))).resolves.toEqual({ ok: false, error: "invalid_request" });
  });
});
