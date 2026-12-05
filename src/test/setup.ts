import { beforeEach } from "vitest";
import { useFakeAccountPrefs } from "./account-prefs";

// No test reaches Appwrite's Users service: account prefs are kept in memory, fresh for every test.
beforeEach(useFakeAccountPrefs);
