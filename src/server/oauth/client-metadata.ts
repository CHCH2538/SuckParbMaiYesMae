import "server-only";
import { z } from "zod";

/**
 * Who can be a client of the Claude connection (SUC-29). A client names itself with a Client ID
 * Metadata Document: its client_id is an https URL, and the document at that URL lists its name and
 * redirect URIs. There is no Dynamic Client Registration.
 *
 * Only URLs on Claude's hosts are ever fetched, so this is no open URL fetcher (SSRF): https only, no
 * redirects, 5 s, 10 KB. A good document is kept for a day. The document's body is never logged.
 */

/** Claude's hosts. A client ID's host is one of these or a true subdomain, never a substring match. */
export const CLIENT_HOSTS = ["claude.ai", "claude.com", "anthropic.com"] as const;

const MAX_CLIENT_ID_LENGTH = 512;
const FETCH_TIMEOUT_MS = 5_000;
const MAX_DOCUMENT_BYTES = 10 * 1024;
const CACHE_MS = 24 * 60 * 60_000;
/** A failed fetch is remembered this long, so repeated requests can't make us fetch again and again. */
const FAILURE_CACHE_MS = 60_000;
const CACHE_MAX_ENTRIES = 50;
const MAX_NAME_LENGTH = 100;

export type ClientMetadata = {
  clientId: string;
  /** Self-asserted by the document: shown beside the host, never instead of it. Null when blank or too long. */
  clientName: string | null;
  /** The client ID URL's host: what the consent screen names as the app asking. */
  host: string;
  redirectUris: string[];
};

const isClaudeHost = (host: string) => CLIENT_HOSTS.some((d) => host === d || host.endsWith(`.${d}`));

/** The client ID as a URL, or null unless it is a plain https URL with a path on a Claude host. */
export function clientIdUrl(value: string): URL | null {
  if (value.length > MAX_CLIENT_ID_LENGTH) return null;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  // href === value: already in normal form, so no dot segments, odd case or encodings slip past the checks.
  if (url.href !== value) return null;
  if (url.protocol !== "https:" || url.username || url.password || url.port || url.search || url.hash) return null;
  if (url.pathname === "/" || !isClaudeHost(url.hostname)) return null;
  return url;
}

const documentSchema = z.object({
  client_id: z.string(),
  client_name: z.string().optional(),
  redirect_uris: z.array(z.string().max(MAX_CLIENT_ID_LENGTH)).min(1).max(20),
  token_endpoint_auth_method: z.string().optional(),
});

type Fetcher = (url: string, init: RequestInit) => Promise<Response>;

/** Per client ID: its document for a day, or null (a failed fetch) for a minute. */
const cache = new Map<string, { metadata: ClientMetadata | null; expiresAt: number }>();

/** For tests. */
export const clearClientMetadataCache = () => cache.clear();

/** The body as text, or null past `max` bytes (read in chunks, so a huge body is never held). */
async function readCapped(response: Response, max: number): Promise<string | null> {
  const declared = Number(response.headers.get("content-length"));
  if (declared > max) return null;
  if (!response.body) return "";
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > max) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks).toString("utf8");
}

async function load(url: URL, fetcher: Fetcher): Promise<ClientMetadata | null> {
  const response = await fetcher(url.href, {
    redirect: "error",
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    headers: { accept: "application/json" },
    cache: "no-store",
  });
  if (!response.ok) return null;
  const text = await readCapped(response, MAX_DOCUMENT_BYTES);
  if (text === null) return null;
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return null;
  }
  const parsed = documentSchema.safeParse(json);
  if (!parsed.success) return null;
  const doc = parsed.data;
  // The document must name itself, and be a public client (PKCE, no secret).
  if (doc.client_id !== url.href) return null;
  if (doc.token_endpoint_auth_method !== undefined && doc.token_endpoint_auth_method !== "none") return null;
  const name = doc.client_name?.trim() ?? "";
  return {
    clientId: url.href,
    clientName: name && name.length <= MAX_NAME_LENGTH ? name : null,
    host: url.hostname,
    redirectUris: doc.redirect_uris,
  };
}

/** The client's metadata, or null for anything but a good document from a Claude host. */
export async function fetchClientMetadata(clientId: string, fetcher: Fetcher = fetch): Promise<ClientMetadata | null> {
  const url = clientIdUrl(clientId);
  if (!url) return null;
  const hit = cache.get(url.href);
  if (hit && Date.now() < hit.expiresAt) return hit.metadata;
  let metadata: ClientMetadata | null;
  try {
    metadata = await load(url, fetcher);
  } catch {
    // A redirect, a timeout or a network failure. Nothing about the response is logged.
    metadata = null;
  }
  if (cache.size >= CACHE_MAX_ENTRIES) cache.clear();
  cache.set(url.href, { metadata, expiresAt: Date.now() + (metadata ? CACHE_MS : FAILURE_CACHE_MS) });
  return metadata;
}

const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

const parse = (value: string) => {
  try {
    return new URL(value);
  } catch {
    return null;
  }
};

const isLoopbackUrl = (url: URL) => url.protocol === "http:" && LOOPBACK_HOSTS.has(url.hostname);

/** A redirect back to this computer (Claude Code): the consent screen says so. */
export function isLoopbackRedirect(redirectUri: string): boolean {
  const url = parse(redirectUri);
  return url !== null && isLoopbackUrl(url);
}

/**
 * The requested redirect URI is one the document lists: exactly, or for a loopback URI (RFC 8252
 * 7.3, Claude Code) the same URI on any port. Nothing else, and never with a fragment or user info.
 */
export function redirectUriAllowed(requested: string, registered: readonly string[]): boolean {
  const url = parse(requested);
  if (!url || url.hash || url.username || url.password) return false;
  if (url.protocol === "https:") return registered.includes(requested);
  if (!isLoopbackUrl(url)) return false;
  const withoutPort = (u: URL) => `${u.protocol}//${u.hostname}${u.pathname}${u.search}`;
  return registered.some((r) => {
    const listed = parse(r);
    return listed !== null && isLoopbackUrl(listed) && withoutPort(listed) === withoutPort(url);
  });
}
