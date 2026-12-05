import { th } from "./th";

type Widen<T> = { readonly [K in keyof T]: T[K] extends string ? string : Widen<T[K]> };

/** The shape every locale must match. */
export type Strings = Widen<typeof th>;

export const locales = { th } as const satisfies Record<string, Strings>;
export type Locale = keyof typeof locales;
export const defaultLocale: Locale = "th";

export function getStrings(locale: import("./locale").Locale = defaultLocale): Strings {
  return (locales as Partial<Record<Locale, Strings>>)[locale] ?? locales.th;
}

/** Fills `{name}` placeholders: format("เหตุผลจาก{name}", { name: "แพร" }). Unknown keys stay as written. */
export function format(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => (key in values ? String(values[key]) : match));
}
