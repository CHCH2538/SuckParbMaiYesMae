import { accountPrefs } from "@/server/data/account-ref";

/**
 * Appwrite account prefs in memory, by user ID (SUC-54's history reference lives there). Put in place
 * before every test by src/test/setup.ts, by plain assignment so `vi.restoreAllMocks()` keeps it.
 */
export const fakePrefs = new Map<string, Record<string, unknown>>();

export function useFakeAccountPrefs(): void {
  fakePrefs.clear();
  accountPrefs.get = async (userId) => ({ ...(fakePrefs.get(userId) ?? {}) });
  accountPrefs.update = async (userId, prefs) => void fakePrefs.set(userId, { ...prefs });
}
