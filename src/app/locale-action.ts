"use server";

import { refresh } from "next/cache";
import { cookies } from "next/headers";
import { SESSION_COOKIE } from "@/server/auth/cookies";
import { saveMyLocale } from "@/server/data/locale-pref";
import { isLocale, LOCALE_COOKIE } from "@/strings/locale";

/** About 400 days, the longest a browser keeps a cookie. */
const LOCALE_COOKIE_MAX_AGE = 400 * 24 * 60 * 60;

/**
 * The language switch (SUC-30): `<button name="locale" value="th|en">` posts here (Server Action, so
 * Next's same-origin check applies). Only "th" or "en" is accepted; anything else changes nothing.
 * Sets the cookie on this device, saves to the person's own Appwrite prefs when signed in (as them,
 * never with the API key), then re-renders the page in the new language.
 */
export async function setLocaleAction(formData: FormData): Promise<void> {
  const locale = formData.get("locale");
  if (!isLocale(locale)) return;

  const jar = await cookies();
  jar.set(LOCALE_COOKIE, locale, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: LOCALE_COOKIE_MAX_AGE,
  });

  const secret = jar.get(SESSION_COOKIE)?.value;
  if (secret) {
    try {
      await saveMyLocale(secret, locale);
    } catch {
      // The cookie already keeps it on this device; other devices pick it up next time it saves.
      console.error("Couldn't save the language to Appwrite prefs; kept it in the cookie only");
    }
  }
  refresh();
}
