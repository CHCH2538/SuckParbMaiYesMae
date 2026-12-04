import "server-only";
import { AppwriteException } from "node-appwrite";
import type { LineProfile } from "./line";

/** The slice of Appwrite's Users service this module needs (lets tests pass a fake). */
export type AccountUsersApi = {
  get(params: { userId: string }): Promise<{ $id: string; name: string; prefs: Record<string, unknown> }>;
  create(params: { userId: string; name?: string }): Promise<{ $id: string; name: string; prefs: Record<string, unknown> }>;
  updateName(params: { userId: string; name: string }): Promise<unknown>;
  updatePrefs(params: { userId: string; prefs: Record<string, unknown> }): Promise<unknown>;
  createSession(params: { userId: string }): Promise<{ secret: string; expire: string }>;
};

export type NewSession = { secret: string; expiresAt: Date };

const MAX_NAME_LENGTH = 128;

/**
 * Finds or creates the account for a verified LINE profile and opens a session.
 * The account ID IS the LINE user ID, so the bot can find a person by it later.
 */
export async function signInLineProfile(profile: LineProfile, users: AccountUsersApi): Promise<NewSession> {
  const userId = profile.lineUserId;
  const name = [...profile.displayName].slice(0, MAX_NAME_LENGTH).join("");

  let account;
  try {
    account = await users.get({ userId });
  } catch (error) {
    if (!(error instanceof AppwriteException && error.code === 404)) throw error;
    account = await users.create({ userId, name });
  }

  if (account.name !== name) await users.updateName({ userId, name });
  if (account.prefs.linePictureUrl !== profile.pictureUrl) {
    await users.updatePrefs({ userId, prefs: { ...account.prefs, linePictureUrl: profile.pictureUrl } });
  }

  const session = await users.createSession({ userId });
  return { secret: session.secret, expiresAt: new Date(session.expire) };
}
