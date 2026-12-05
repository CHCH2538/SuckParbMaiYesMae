import "server-only";
import { cookies } from "next/headers";
import { cache } from "react";
import { locales, type Strings } from "@/strings";
import { defaultLocale, LOCALE_COOKIE, parseLocale, type Locale } from "@/strings/locale";

// SUC-30: the person's language. Saved in their Appwrite account prefs (data/locale-pref.ts) and
// mirrored in the tp_locale cookie, so a page knows it without asking Appwrite. No URL carries it: LINE, LIFF and
// invite links stay as they are. Anything but "th" or "en" is Thai.

/** The catalogue for a language; Thai for one whose catalogue isn't in `locales` (yet). */
export function stringsFor(locale: Locale): Strings {
  return (locales as Partial<Record<Locale, Strings>>)[locale] ?? locales.th;
}

/** This request's language, once read. One object per server render (React cache), never shared. */
const requestLocale = cache((): { current: Locale } => ({ current: defaultLocale }));

/**
 * The language for this request, from the tp_locale cookie. Every page, layout and loading screen awaits
 * it before rendering, so the sync components under it can call getRequestStrings().
 */
export const getLocale = cache(async (): Promise<Locale> => {
  const locale = parseLocale((await cookies()).get(LOCALE_COOKIE)?.value);
  requestLocale().current = locale;
  return locale;
});

/**
 * The catalogue for this request, for server components that can't await: the page above them has
 * already awaited getLocale(). Outside a server render (tests, the bot) this is Thai.
 */
export function getRequestStrings(): Strings {
  return stringsFor(requestLocale().current);
}
