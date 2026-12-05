import { en } from "./en";
import { th } from "./th";

type Widen<T> = { readonly [K in keyof T]: T[K] extends string ? string : Widen<T[K]> };

/** The shape every locale must match. */
export type Strings = Widen<typeof th>;

export const locales = { th, en } as const satisfies Record<string, Strings>;
export type Locale = keyof typeof locales;
export const defaultLocale: Locale = "th";

/** Each language's name in itself, for the language switch: someone who can't read the current one still finds theirs. */
export const localeNames: Record<Locale, string> = { th: "ไทย", en: "English" };
/** The language switch's name, in every language at once. */
export const languageLabel = "ภาษา · Language";

export function getStrings(locale: Locale = defaultLocale): Strings {
  return locales[locale];
}

/**
 * Fills `{name}` placeholders: format("เหตุผลจาก{name}", { name: "แพร" }). Unknown keys stay as written.
 * `{count|item|items}` picks a word by a number (English plurals, SUC-30): the first form when the value
 * is 1, the second otherwise. Thai never needs it.
 */
export function format(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)(?:\|([^|{}]*)\|([^|{}]*))?\}/g, (match, key: string, one?: string, other?: string) => {
    if (!(key in values)) return match;
    const value = values[key]!;
    if (one === undefined) return String(value);
    return Number(String(value).replaceAll(",", "")) === 1 ? one : (other ?? one);
  });
}
