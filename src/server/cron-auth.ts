import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";

/** Below this, a CRON_SECRET is treated as unset: the route refuses everyone. */
const MIN_SECRET_LENGTH = 32;

const digest = (text: string) => createHash("sha256").update(text).digest();

/**
 * True when the request carries `Authorization: Bearer <CRON_SECRET>`, which Vercel Cron sends when the
 * project has CRON_SECRET set. Compared in constant time; never logged.
 */
export function isCronRequest(request: Request, secret: string | undefined = process.env.CRON_SECRET): boolean {
  if (!secret || secret.length < MIN_SECRET_LENGTH) return false;
  const header = request.headers.get("authorization") ?? "";
  return timingSafeEqual(digest(header), digest(`Bearer ${secret}`));
}
