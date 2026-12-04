/**
 * Pool expense categories (SUC-20). Every Trip starts with these six; their ID is their key and their
 * name comes from strings. The Trip creator can add more, each with its own stored ID and name.
 */
export const DEFAULT_CATEGORY_KEYS = ["food", "drinks", "stay", "transport", "activities", "other"] as const;

export type DefaultCategoryKey = (typeof DEFAULT_CATEGORY_KEYS)[number];

/** The category a new expense starts on when the viewer has none yet. */
export const FIRST_CATEGORY: DefaultCategoryKey = "food";

/** The longest category name, in characters (code points). */
export const CATEGORY_NAME_MAX = 40;

export function isDefaultCategoryKey(id: string): id is DefaultCategoryKey {
  return (DEFAULT_CATEGORY_KEYS as readonly string[]).includes(id);
}

/** Two names are the same category when they match after NFC and trimming, ignoring case. */
export function categoryNameKey(name: string): string {
  return name.normalize("NFC").trim().toLowerCase();
}
