import "server-only";
import { Query, Users, type Models, type TablesDB } from "node-appwrite";
import { createAdminClient } from "../appwrite";
import { findLineActor, type AppwriteAccount } from "../auth/account";
import { ACCESS_TTL_MS, issuer, REFRESH_TTL_MS, SCOPES, type Scope } from "../oauth/config";
import { newSecret, tokenRowId, usedMarkerId } from "../oauth/tokens";
import { tablesDb } from "./db";
import type { Actor } from "./mutation";
import { DATABASE_ID, TABLES } from "./schema";

/**
 * Rows of claude_grants and oauth_tokens (SUC-29), and the steps every part of the Claude connection
 * shares. The data layer is the only place that touches them; src/server/oauth holds the protocol.
 */

type Db = TablesDB;

export type Grant = {
  userId: string;
  clientId: string;
  clientName: string | null;
  scope: string;
  resource: string;
  lastUsedAt: string | null;
};
export type GrantRow = Models.Row & Grant;

export type TokenKind = "code" | "access" | "refresh" | "used";
export type TokenRow = Models.Row & {
  grantId: string;
  kind: TokenKind;
  expiresAt: string;
  redirectUri?: string | null;
  codeChallenge?: string | null;
  /** Access and refresh tokens from a refresh that asked for less (SUC-60). Null: the grant's. */
  scope?: string | null;
};

const listed = (scope: string): Scope[] => SCOPES.filter((s) => scope.split(" ").includes(s));

/**
 * The scopes a token may use: the one rule for every check (the bearer check, a refresh). Its own
 * scope, never more than its grant's. A token with no scope stored (never narrowed, or issued before
 * SUC-60) has its grant's.
 */
export function tokenScopes(token: Pick<TokenRow, "scope">, grant: Pick<Grant, "scope">): Scope[] {
  const granted = listed(grant.scope);
  return token.scope ? listed(token.scope).filter((s) => granted.includes(s)) : granted;
}

/** The slice of Appwrite's Users service the connection needs: is this person still allowed in? */
export type UsersApi = { get(params: { userId: string }): Promise<AppwriteAccount & { status: boolean }> };

/** What the token endpoint and the bearer check work with. Tests pass fakes. */
export type OAuthDeps = { db: TablesDB; users: UsersApi; now?: Date };

/** The real database and Users service, with the server API key. */
export const oauthDeps = (): OAuthDeps => ({ db: tablesDb(), users: new Users(createAdminClient()) });

const isCode = (error: unknown, code: number) => (error as { code?: number } | null)?.code === code;

async function getRowOrNull<Row extends Models.Row>(db: Db, tableId: string, rowId: string): Promise<Row | null> {
  try {
    return await db.getRow<Row>({ databaseId: DATABASE_ID, tableId, rowId });
  } catch (error) {
    if (isCode(error, 404)) return null;
    throw error;
  }
}

export const getGrant = (db: Db, grantId: string) => getRowOrNull<GrantRow>(db, TABLES.claudeGrants, grantId);

/** The code or token for this secret, or null when unknown, of another kind, or expired. */
export async function getLiveToken(db: Db, secret: string, kinds: ReadonlyArray<Exclude<TokenKind, "used">>, now: Date): Promise<TokenRow | null> {
  const row = await getRowOrNull<TokenRow>(db, TABLES.oauthTokens, tokenRowId(secret));
  if (!row || !kinds.includes(row.kind as Exclude<TokenKind, "used">) || Date.parse(row.expiresAt) <= now.getTime()) return null;
  return row;
}

const ignoreNotFound = (error: unknown) => {
  if (!isCode(error, 404)) throw error;
};

/** Deletes up to 500 rows matching `queries`; a row already gone is fine. Returns how many it found. */
export async function deleteRows(db: Db, tableId: string, queries: string[]): Promise<number> {
  const { rows } = await db.listRows({ databaseId: DATABASE_ID, tableId, queries: [...queries, Query.select(["$id"]), Query.limit(500)], total: false });
  for (const row of rows) await db.deleteRow({ databaseId: DATABASE_ID, tableId, rowId: row.$id }).catch(ignoreNotFound);
  return rows.length;
}

/**
 * Revokes a grant (Disconnect, revoke, a reused code or refresh token, account delete). The grant row
 * goes first, so every token of it fails at once; then its codes, tokens and used markers, so none
 * stays behind. Already gone is fine, and running it again finishes a half-done one.
 */
export async function revokeGrant(db: Db, grantId: string): Promise<void> {
  await db.deleteRow({ databaseId: DATABASE_ID, tableId: TABLES.claudeGrants, rowId: grantId }).catch(ignoreNotFound);
  while ((await deleteRows(db, TABLES.oauthTokens, [Query.equal("grantId", grantId)])) > 0);
}

/**
 * Spends a code or refresh token in one atomic step: creates its fixed-ID `used` marker. A 409 means
 * it was spent before (or is being spent right now), so the whole grant is revoked and this returns
 * false. Never read-then-delete: of two exchanges at once, exactly one creates the marker.
 */
export async function spend(db: Db, secret: string, token: TokenRow): Promise<boolean> {
  try {
    await db.createRow({
      databaseId: DATABASE_ID,
      tableId: TABLES.oauthTokens,
      rowId: usedMarkerId(secret),
      // Kept as long as the secret itself could be shown, so a late reuse still finds it.
      data: { grantId: token.grantId, kind: "used", expiresAt: token.expiresAt },
    });
    return true;
  } catch (error) {
    if (!isCode(error, 409)) throw error;
    await revokeGrant(db, token.grantId);
    return false;
  }
}

/**
 * The account behind a grant, while it may still use the app: it exists, is not blocked, and is an
 * account our LINE sign-in made (the bot's rule). Null otherwise.
 */
export async function findActiveActor(users: UsersApi, userId: string): Promise<Actor | null> {
  let account: AppwriteAccount & { status: boolean };
  try {
    account = await users.get({ userId });
  } catch (error) {
    if (isCode(error, 404)) return null;
    throw error;
  }
  if (account.status === false) return null;
  return findLineActor({ get: async () => account }, userId);
}

export type TokenResponse = {
  access_token: string;
  token_type: "Bearer";
  expires_in: number;
  refresh_token: string;
  scope: string;
};

/**
 * A new access token (1 hour) and refresh token (30 days) for a grant, for `scopes` (from
 * tokenScopes), and the grant's "last used" time. Both rows store `scope` only when it is narrower
 * than the grant's, so a narrowed refresh token caps every later refresh too.
 * Null when the grant was revoked meanwhile (its row is gone): the new tokens could never be used.
 */
export async function issueTokens(db: Db, grant: GrantRow, scopes: Scope[], now: Date): Promise<TokenResponse | null> {
  try {
    await db.updateRow({ databaseId: DATABASE_ID, tableId: TABLES.claudeGrants, rowId: grant.$id, data: { lastUsedAt: now.toISOString() } });
  } catch (error) {
    if (isCode(error, 404)) return null;
    throw error;
  }
  const access = newSecret();
  const refresh = newSecret();
  const at = (ms: number) => new Date(now.getTime() + ms).toISOString();
  const scope = scopes.join(" ");
  const narrowed = scope !== tokenScopes({}, grant).join(" ") && { scope };
  for (const [secret, kind, expiresAt] of [
    [access, "access", at(ACCESS_TTL_MS)],
    [refresh, "refresh", at(REFRESH_TTL_MS)],
  ] as const) {
    await db.createRow({ databaseId: DATABASE_ID, tableId: TABLES.oauthTokens, rowId: tokenRowId(secret), data: { grantId: grant.$id, kind, expiresAt, ...narrowed } });
  }
  return { access_token: access, token_type: "Bearer", expires_in: ACCESS_TTL_MS / 1000, refresh_token: refresh, scope };
}

/** Where Allow or Deny sends the browser: the validated redirect URI with the response and `iss`. */
export function authorizationRedirect(redirectUri: string, values: Record<string, string>): string {
  const url = new URL(redirectUri);
  for (const [key, value] of Object.entries({ ...values, iss: issuer() })) url.searchParams.set(key, value);
  return url.toString();
}
