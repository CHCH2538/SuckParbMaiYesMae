import "server-only";
import { Account } from "node-appwrite";
import { LOCALE_PREF, type Locale } from "@/strings/locale";
import { createSessionClient } from "../appwrite";

// SUC-30: the person's language lives in their own Appwrite account prefs (`locale`): no table, no schema.

/** The slice of Appwrite's Account service (as the signed-in person) this needs. */
export type PrefsApi = {
  getPrefs(): Promise<Record<string, unknown>>;
  updatePrefs(params: { prefs: Record<string, unknown> }): Promise<unknown>;
};

/** Saves the language in the person's prefs, keeping every other pref (Appwrite replaces the whole object). */
export async function saveLocalePref(account: PrefsApi, locale: Locale): Promise<void> {
  const prefs = await account.getPrefs();
  if (prefs[LOCALE_PREF] === locale) return;
  await account.updatePrefs({ prefs: { ...prefs, [LOCALE_PREF]: locale } });
}

/** Saves it as the signed-in person (their session, never the API key), so it can only change their own prefs. */
export function saveMyLocale(sessionSecret: string, locale: Locale): Promise<void> {
  return saveLocalePref(new Account(createSessionClient(sessionSecret)), locale);
}
