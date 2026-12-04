import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";

import { CRON_SECRET_MIN_LENGTH } from "./env";

const digest = (text: string) => createHash("sha256").update(text).digest();

/**
 * True when the request carries `Authorization: Bearer <CRON_SECRET>`, which Vercel Cron sends when the
 * project has CRON_SECRET set. Compared in constant time; never logged. Every cron route checks this.
 */
export function isCronRequest(request: Request, secret: string | undefined = process.env.CRON_SECRET): boolean {
  // Shorter than the minimum counts as unset: the route refuses everyone.
  if (!secret || secret.length < CRON_SECRET_MIN_LENGTH) return false;
  const header = request.headers.get("authorization") ?? "";
  return timingSafeEqual(digest(header), digest(`Bearer ${secret}`));
}
