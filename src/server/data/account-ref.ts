import "server-only";
import { randomBytes } from "node:crypto";
import { Users } from "node-appwrite";
import { createAdminClient } from "../appwrite";

/**
 * SUC-54: a random ID per account, kept in the person's Appwrite prefs and made the first time a Change
 * history row needs it: when they are removed from a Trip, so the rows that keep their name can still be
 * found once their account is deleted (change_history.accountRef). Never their user ID or anything made
 * from it, so the rows link to no LINE account. It never leaves the server: the history reads drop it.
 *
 * A person can edit their own prefs. Changing or dropping theirs only stops their own name being replaced
 * later; another person's is never shown anywhere, so it can't be copied.
 */

/** The key in the account's prefs. */
const PREF = "historyRef";

/** 16 random bytes as hex: the only shape taken from prefs. */
const SHAPE = /^[0-9a-f]{32}$/;

const isNotFound = (error: unknown) => (error as { code?: number }).code === 404;

/** Kept on an object so tests can stand in for Appwrite's Users service (API key). */
export const accountPrefs: {
  get(userId: string): Promise<Record<string, unknown>>;
  update(userId: string, prefs: Record<string, unknown>): Promise<void>;
} = {
  get: (userId) => new Users(createAdminClient()).getPrefs({ userId }),
  update: async (userId, prefs) => {
    await new Users(createAdminClient()).updatePrefs({ userId, prefs });
  },
};

/** The account's reference if one was ever made; null when none, or no such account. */
export async function savedAccountRefOf(userId: string): Promise<string | null> {
  try {
    const saved = (await accountPrefs.get(userId))[PREF];
    return typeof saved === "string" && SHAPE.test(saved) ? saved : null;
  } catch (error) {
    if (isNotFound(error)) return null;
    throw error;
  }
}

/**
 * The account's reference, made and saved (keeping every other pref) when it has none. Null when the
 * account no longer exists: there is then no delete to come. Read again after saving, so two first
 * uses at once end up on the one that was kept.
 */
export async function accountRefOf(userId: string): Promise<string | null> {
  let prefs: Record<string, unknown>;
  try {
    prefs = await accountPrefs.get(userId);
  } catch (error) {
    if (isNotFound(error)) return null;
    throw error;
  }
  const saved = prefs[PREF];
  if (typeof saved === "string" && SHAPE.test(saved)) return saved;
  await accountPrefs.update(userId, { ...prefs, [PREF]: randomBytes(16).toString("hex") });
  return savedAccountRefOf(userId);
}
