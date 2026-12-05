"use client";

import { createContext, use } from "react";
import type { Strings } from ".";
import { defaultLocale, type Locale } from "./locale";
import { th } from "./th";

// Client components read UI text from here, never from getStrings(): the root layout passes the chosen
// catalogue down, so the browser bundle carries Thai (the default) and no other language.

type StringsContextValue = { locale: Locale; strings: Strings };

const StringsContext = createContext<StringsContextValue>({ locale: defaultLocale, strings: th });

/** Set once by the root layout. `strings` is left out for Thai, which the bundle already has. */
export function StringsProvider({ locale, strings, children }: { locale: Locale; strings?: Strings; children: React.ReactNode }) {
  return <StringsContext value={{ locale, strings: strings ?? th }}>{children}</StringsContext>;
}

/** The UI text in the person's language. */
export function useStrings(): Strings {
  return use(StringsContext).strings;
}

/** The person's language, for formatting dates. */
export function useLocale(): Locale {
  return use(StringsContext).locale;
}
