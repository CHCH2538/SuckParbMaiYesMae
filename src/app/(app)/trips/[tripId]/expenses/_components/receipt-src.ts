// Shared by the Receipt pieces (SUC-21). No "use client": the detail section is a server component.
import type { ExpenseMember } from "./types";

/** Any origin works for parsing; only root-relative paths come back. */
const BASE = "https://receipt.invalid";

/**
 * A Receipt image's src, or null when it is none of the three kinds the app makes: the picked file
 * (a `blob:` object URL), our own authed image route (root-relative, "/api/…"), or a signed https URL
 * from private storage (dev-lead decides which). Anything else (javascript:, data:, http:,
 * protocol-relative "//host") renders no image.
 */
export function safeReceiptSrc(src: string | null | undefined): string | null {
  if (!src) return null;
  let url: URL;
  try {
    url = new URL(src, BASE);
  } catch {
    return null;
  }
  if (url.protocol === "blob:" && src.startsWith("blob:")) return url.href;
  // Signed URLs are written out in full; protocol-relative "//host" is not one.
  if (url.protocol === "https:" && url.origin !== BASE && src.startsWith("https://")) return url.href;
  // Root-relative only. Dot segments can normalise to "//host" ("/.//evil"), which would leave the origin.
  if (url.origin === BASE && src.startsWith("/") && !src.startsWith("//") && !url.pathname.startsWith("//")) {
    return url.pathname + url.search;
  }
  return null;
}

/**
 * Where an expense stands on its Receipt. dev-lead derives it; the UI never applies the rule.
 * - `attached`: a photo is on the expense (`src` is the private image route or a signed URL).
 * - `waived`: a Pool expense with no photo, waived by the Trip creator or Money holder.
 * - `missing`: a Pool expense (an Advance too) with neither: incomplete, marked "ขาดใบเสร็จ".
 * - `notNeeded`: a Side expense with no photo. Never marked.
 */
export type ReceiptState =
  | { kind: "attached"; src: string }
  /** `by`: who waived it, by their name now. `at`: ISO timestamp. */
  | { kind: "waived"; by: ExpenseMember; at: string }
  | { kind: "missing" }
  | { kind: "notNeeded" };
