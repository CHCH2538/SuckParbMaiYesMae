import "server-only";
import { z } from "zod";

// LINE Login v2.1. https://developers.line.biz/en/reference/line-login/
const AUTHORIZE_URL = "https://access.line.me/oauth2/v2.1/authorize";
const TOKEN_URL = "https://api.line.me/oauth2/v2.1/token";
const VERIFY_URL = "https://api.line.me/oauth2/v2.1/verify";
const ISSUER = "https://access.line.me";

type Fetch = (input: string, init: RequestInit) => Promise<Response>;

/** A LINE profile we trust: it came from LINE's own verify endpoint. */
export type LineProfile = {
  /** LINE user ID (`sub`), e.g. "U" + 32 hex chars. Same ID the bot sees (same provider). */
  lineUserId: string;
  displayName: string;
  pictureUrl: string | null;
};

/** Sign-in failed. The message is safe to log; it never contains tokens or LINE's error text. */
export class LineAuthError extends Error {
  constructor(reason: string) {
    super(`LINE sign-in failed: ${reason}`);
    this.name = "LineAuthError";
  }
}

export function buildAuthorizeUrl(params: {
  channelId: string;
  redirectUri: string;
  state: string;
  nonce: string;
  codeChallenge: string;
}): string {
  const url = new URL(AUTHORIZE_URL);
  url.search = new URLSearchParams({
    response_type: "code",
    client_id: params.channelId,
    redirect_uri: params.redirectUri,
    state: params.state,
    nonce: params.nonce,
    scope: "openid profile",
    code_challenge: params.codeChallenge,
    code_challenge_method: "S256",
  }).toString();
  return url.toString();
}

async function postForm(fetch: Fetch, url: string, form: Record<string, string>): Promise<unknown> {
  const response = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(form).toString(),
    cache: "no-store",
  });
  if (!response.ok) throw new LineAuthError(`LINE returned ${response.status}`);
  return response.json();
}

const tokenResponse = z.object({ id_token: z.string().min(1) });

/** Trades the authorization code (plus PKCE verifier) for an ID token. */
export async function exchangeCode(
  params: { channelId: string; channelSecret: string; code: string; redirectUri: string; codeVerifier: string },
  fetch: Fetch = globalThis.fetch,
): Promise<string> {
  const body = await postForm(fetch, TOKEN_URL, {
    grant_type: "authorization_code",
    code: params.code,
    redirect_uri: params.redirectUri,
    client_id: params.channelId,
    client_secret: params.channelSecret,
    code_verifier: params.codeVerifier,
  });
  const parsed = tokenResponse.safeParse(body);
  if (!parsed.success) throw new LineAuthError("no ID token in response");
  return parsed.data.id_token;
}

const idTokenClaims = z.object({
  iss: z.string(),
  sub: z.string().regex(/^U[0-9a-f]{32}$/),
  aud: z.string(),
  exp: z.number(),
  nonce: z.string().optional(),
  name: z.string().default(""),
  picture: z.string().optional(),
});

/**
 * Checks an ID token with LINE's verify endpoint (works for web login and LIFF tokens),
 * then re-checks issuer, audience, expiry and nonce ourselves.
 */
export async function verifyIdToken(
  params: { idToken: string; channelId: string; nonce?: string },
  fetch: Fetch = globalThis.fetch,
  now: () => number = Date.now,
): Promise<LineProfile> {
  const form: Record<string, string> = { id_token: params.idToken, client_id: params.channelId };
  if (params.nonce !== undefined) form.nonce = params.nonce;

  const parsed = idTokenClaims.safeParse(await postForm(fetch, VERIFY_URL, form));
  if (!parsed.success) throw new LineAuthError("unexpected ID token claims");
  const claims = parsed.data;

  if (claims.iss !== ISSUER) throw new LineAuthError("wrong issuer");
  if (claims.aud !== params.channelId) throw new LineAuthError("wrong audience");
  if (claims.exp * 1000 <= now()) throw new LineAuthError("expired");
  if (params.nonce !== undefined && claims.nonce !== params.nonce) throw new LineAuthError("nonce mismatch");

  const pictureUrl = claims.picture?.startsWith("https://") ? claims.picture : null;
  return { lineUserId: claims.sub, displayName: claims.name, pictureUrl };
}
