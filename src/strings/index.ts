import { th } from "./th";

type Widen<T> = { readonly [K in keyof T]: T[K] extends string ? string : Widen<T[K]> };

/** The shape every locale must match. */
export type Strings = Widen<typeof th>;

export const locales = { th } as const satisfies Record<string, Strings>;
export type Locale = keyof typeof locales;
export const defaultLocale: Locale = "th";

export function getStrings(locale: Locale = defaultLocale): Strings {
  return locales[locale];
}
