import { beforeEach, describe, expect, it, vi } from "vitest";
import { clearClientMetadataCache, clientIdUrl, fetchClientMetadata, isLoopbackRedirect, redirectUriAllowed } from "./client-metadata";

const CLAUDE_AI = "https://claude.ai/oauth/mcp-client-metadata";
const CLAUDE_CODE = "https://claude.ai/oauth/claude-code-client-metadata";

const document = (overrides: Record<string, unknown> = {}) => ({
  client_id: CLAUDE_AI,
  client_name: "Claude",
  redirect_uris: ["https://claude.ai/api/mcp/auth_callback"],
  token_endpoint_auth_method: "none",
  ...overrides,
});

const jsonResponse = (body: unknown, init: ResponseInit = {}) => new Response(JSON.stringify(body), { status: 200, ...init });

beforeEach(() => clearClientMetadataCache());

describe("clientIdUrl: only a Claude host's https URL can be a client", () => {
  it.each([
    CLAUDE_AI,
    CLAUDE_CODE,
    "https://claude.com/oauth/client",
    "https://anthropic.com/oauth/client",
    // A true subdomain.
    "https://api.anthropic.com/oauth/client",
  ])("%s is a client ID", (value) => {
    expect(clientIdUrl(value)).not.toBeNull();
  });

  it.each([
    ["http, not https", "http://claude.ai/oauth/client"],
    ["a look-alike host", "https://evilclaude.ai/oauth/client"],
    ["a Claude host as a subdomain of another", "https://claude.ai.evil.com/oauth/client"],
    ["another host", "https://example.com/oauth/client"],
    ["user info", "https://user:pw@claude.ai/oauth/client"],
    ["a port", "https://claude.ai:8443/oauth/client"],
    ["no path", "https://claude.ai/"],
    ["a fragment", "https://claude.ai/oauth/client#x"],
    ["a query", "https://claude.ai/oauth/client?x=1"],
    ["dot segments", "https://claude.ai/a/../oauth/client"],
    ["not normalised (upper-case host)", "https://CLAUDE.ai/oauth/client"],
    ["not a URL", "claude"],
    ["too long", `https://claude.ai/${"a".repeat(600)}`],
  ])("refuses %s", (_why, value) => {
    expect(clientIdUrl(value)).toBeNull();
  });
});

describe("fetchClientMetadata", () => {
  it("reads the Claude document: name, host and redirect URIs", async () => {
    const fetcher = vi.fn(async () => jsonResponse(document()));
    await expect(fetchClientMetadata(CLAUDE_AI, fetcher)).resolves.toEqual({
      clientId: CLAUDE_AI,
      clientName: "Claude",
      host: "claude.ai",
      redirectUris: ["https://claude.ai/api/mcp/auth_callback"],
    });
  });

  it("fetches https with no redirects and a timeout", async () => {
    const fetcher = vi.fn(async (url: string, init: RequestInit) => (url && init ? jsonResponse(document()) : jsonResponse(null)));
    await fetchClientMetadata(CLAUDE_AI, fetcher);
    const [url, init] = fetcher.mock.calls[0]!;
    expect(url).toBe(CLAUDE_AI);
    expect(init.redirect).toBe("error");
    expect(init.signal).toBeInstanceOf(AbortSignal);
  });

  it("never fetches a client ID off the allowlist", async () => {
    const fetcher = vi.fn(async () => jsonResponse(document({ client_id: "https://example.com/c" })));
    await expect(fetchClientMetadata("https://example.com/c", fetcher)).resolves.toBeNull();
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("keeps a good document for a day, and a failed fetch for a minute", async () => {
    vi.useFakeTimers();
    try {
      const fetcher = vi.fn(async () => jsonResponse(document()));
      await fetchClientMetadata(CLAUDE_AI, fetcher);
      await fetchClientMetadata(CLAUDE_AI, fetcher);
      expect(fetcher).toHaveBeenCalledTimes(1);
      vi.advanceTimersByTime(24 * 60 * 60_000 + 1);
      await fetchClientMetadata(CLAUDE_AI, fetcher);
      expect(fetcher).toHaveBeenCalledTimes(2);

      const failing = vi.fn(async () => new Response("", { status: 500 }));
      await expect(fetchClientMetadata(CLAUDE_CODE, failing)).resolves.toBeNull();
      await expect(fetchClientMetadata(CLAUDE_CODE, failing)).resolves.toBeNull();
      expect(failing).toHaveBeenCalledTimes(1);
      vi.advanceTimersByTime(60_000 + 1);
      const recovered = vi.fn(async () => jsonResponse(document({ client_id: CLAUDE_CODE })));
      await expect(fetchClientMetadata(CLAUDE_CODE, recovered)).resolves.toMatchObject({ clientId: CLAUDE_CODE });
      expect(recovered).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it.each([
    ["a document naming another client_id", () => jsonResponse(document({ client_id: CLAUDE_CODE }))],
    ["a confidential client", () => jsonResponse(document({ token_endpoint_auth_method: "client_secret_basic" }))],
    ["no redirect URIs", () => jsonResponse(document({ redirect_uris: [] }))],
    ["not JSON", () => new Response("<html>", { status: 200 })],
    ["an error status", () => new Response(JSON.stringify(document()), { status: 404 })],
    ["a body over 10 KB", () => jsonResponse(document({ client_name: "x".repeat(11 * 1024) }))],
    ["a declared length over 10 KB", () => jsonResponse(document(), { headers: { "content-length": "20000" } })],
  ])("refuses %s", async (_why, respond) => {
    await expect(fetchClientMetadata(CLAUDE_AI, async () => respond())).resolves.toBeNull();
  });

  it("refuses when the fetch fails (redirect, timeout, network)", async () => {
    await expect(
      fetchClientMetadata(CLAUDE_AI, async () => {
        throw new TypeError("fetch failed");
      }),
    ).resolves.toBeNull();
  });

  it("drops a blank or over-long client name rather than show it", async () => {
    await expect(fetchClientMetadata(CLAUDE_AI, async () => jsonResponse(document({ client_name: "  " })))).resolves.toMatchObject({ clientName: null });
    clearClientMetadataCache();
    await expect(fetchClientMetadata(CLAUDE_AI, async () => jsonResponse(document({ client_name: "C".repeat(101) })))).resolves.toMatchObject({ clientName: null });
  });
});

describe("redirectUriAllowed", () => {
  const hosted = ["https://claude.ai/api/mcp/auth_callback"];
  const loopback = ["http://localhost/callback", "http://127.0.0.1/callback"];

  it("matches an https redirect URI exactly", () => {
    expect(redirectUriAllowed("https://claude.ai/api/mcp/auth_callback", hosted)).toBe(true);
  });

  it.each([
    "https://claude.ai/api/mcp/auth_callback/",
    "https://claude.ai/api/mcp/auth_callback?x=1",
    "https://claude.ai/api/mcp/auth_callback#x",
    "https://claude.ai/api/mcp/other",
    "https://evil.example/api/mcp/auth_callback",
    "http://claude.ai/api/mcp/auth_callback",
  ])("refuses %s, which the document does not list", (uri) => {
    expect(redirectUriAllowed(uri, hosted)).toBe(false);
  });

  it("matches a loopback redirect on any port, only when the document lists that loopback URI (RFC 8252)", () => {
    expect(redirectUriAllowed("http://localhost:3118/callback", loopback)).toBe(true);
    expect(redirectUriAllowed("http://127.0.0.1:50123/callback", loopback)).toBe(true);
    expect(redirectUriAllowed("http://localhost/callback", loopback)).toBe(true);
    expect(redirectUriAllowed("http://localhost:3118/other", loopback)).toBe(false);
    expect(redirectUriAllowed("http://localhost:3118/callback", hosted)).toBe(false);
    expect(redirectUriAllowed("http://localhost.evil.com:3118/callback", loopback)).toBe(false);
    expect(redirectUriAllowed("http://user@localhost:3118/callback", loopback)).toBe(false);
  });

  it("knows a loopback redirect (shown as 'on this computer')", () => {
    expect(isLoopbackRedirect("http://127.0.0.1:50123/callback")).toBe(true);
    expect(isLoopbackRedirect("https://claude.ai/api/mcp/auth_callback")).toBe(false);
  });
});
