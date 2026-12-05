import "server-only";
import { createHash } from "node:crypto";
import type { TablesDB } from "node-appwrite";
import { countRateLimitHit, deleteRateLimitRowsBefore } from "../data/rate-limits";

/**
 * Abuse limits (SUC-40, SUC-52): every number that stops one person or one script from filling storage
 * or flooding the app, and the one per-minute limiter. Callers: runAction (every Server Action write),
 * the LINE webhook, createTrip, the Slip and Receipt uploads, and later the MCP connection (SUC-29).
 */

// ---------------------------------------------------------------- the numbers

/**
 * Server Action writes per person per minute. Filling a form or tapping through approvals is a few a
 * minute; 30 is one every two seconds for a whole minute, which only a script keeps up.
 */
export const WRITES_PER_MINUTE = 30;

/**
 * LINE events the bot handles per LINE user per minute. Chatter the bot ignores in a group isn't
 * counted; a keyword, a 1:1 message, a Slip image or a button is. Over it, the bot stays silent.
 */
export const BOT_EVENTS_PER_MINUTE = 20;

/**
 * A person creates at most this many Trips in any hour (SUC-40), counted from the Trips they created,
 * Closed, archived or being deleted too: closing or deleting one does not free a create. One organiser
 * rarely makes more than one or two at a sitting; 5 leaves room for mistakes and redoing one, and caps a
 * script at 120 Trips a day, where the open-Trip cap alone would let it close and refill 20 again and again.
 */
export const MAX_TRIPS_CREATED_PER_HOUR = 5;

/**
 * LINE sign-in starts per network address per minute (SUC-60). Each start saves a login request row, so
 * this caps how fast one script fills that table. Generous because many phones share one address on
 * Thai mobile networks (carrier NAT): a person taps it once or twice, a busy shared address a few dozen.
 */
export const SIGN_IN_STARTS_PER_MINUTE = 60;

/** A person can be a Member of at most this many Trips that are not Closed or archived (SUC-40). */
export const MAX_OPEN_TRIPS = 20;

/**
 * The largest Slip or Receipt photo the server takes (SUC-12, SUC-21). The browser compresses first
 * (src/lib/slip-image.ts), so a real photo arrives well under it.
 */
export const IMAGE_UPLOAD_MAX_BYTES = 1.5 * 1024 * 1024;

// ---------------------------------------------------------------- race-safe row IDs

/**
 * A row ID made from a hash of `parts` (at most Appwrite's 36 characters). The same parts always give
 * the same ID, so two writes racing for one slot collide on it and the second gets a 409.
 */
export function hashedRowId(prefix: string, parts: readonly unknown[]): string {
  const digest = createHash("sha256").update(JSON.stringify(parts)).digest("hex");
  return `${prefix}-${digest.slice(0, 35 - prefix.length)}`;
}

// ---------------------------------------------------------------- the per-minute limiter

const MINUTE_MS = 60_000;

/**
 * Counts one hit for `key` (a person's ID, a grant's ID) in `scope` and says whether it is within
 * `perMinute` for the current minute. True: go on. False: refuse, quietly.
 *
 * A fixed window per minute, in the `rate_limits` table so it holds across Vercel instances. The count
 * only goes up by Appwrite's atomic increment, so a burst at one moment is counted exactly. The key is
 * hashed into the row ID and never stored. If the counter can't be reached the hit is let through (and
 * logged by name): a limiter outage must not stop every write in the app.
 */
export async function checkLimit(
  db: TablesDB,
  scope: string,
  key: string,
  limit: { perMinute: number },
  now: Date = new Date(),
): Promise<boolean> {
  const window = Math.floor(now.getTime() / MINUTE_MS);
  try {
    return (await countRateLimitHit(db, scope, hashedRowId("rl", [scope, key, window]))) <= limit.perMinute;
  } catch (error) {
    console.error(`Rate limit ${scope} unavailable:`, error instanceof Error ? error.name : "unknown error");
    return true;
  }
}

/** For the daily cron: deletes counters more than an hour old. Returns how many went. */
export async function deleteOldLimitWindows(db: TablesDB, now: Date = new Date()): Promise<number> {
  return deleteRateLimitRowsBefore(db, new Date(now.getTime() - 60 * MINUTE_MS).toISOString());
}

// ---------------------------------------------------------------- uploads

export type ImageType = "jpeg" | "png" | "webp";

const startsWith = (bytes: Uint8Array, signature: readonly number[], offset = 0) =>
  bytes.length >= offset + signature.length && signature.every((b, i) => bytes[offset + i] === b);

/** JPEG, PNG or WebP by the file's own first bytes (never its name or MIME type), or null. */
export function imageTypeOf(bytes: Uint8Array): ImageType | null {
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return "jpeg";
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "png";
  if (startsWith(bytes, [0x52, 0x49, 0x46, 0x46]) && startsWith(bytes, [0x57, 0x45, 0x42, 0x50], 8)) return "webp";
  return null;
}

export type ImageUpload = { ok: true; bytes: Uint8Array } | { ok: false; code: "required" | "too_big" | "not_image" };

/**
 * A photo sent in a form field (a Slip, a Receipt): refused when missing, over IMAGE_UPLOAD_MAX_BYTES
 * (checked before the bytes are read) or not a JPEG, PNG or WebP by its bytes. The image step
 * (cleanSlipImage) still decodes and re-encodes whatever passes.
 */
export async function readImageUpload(value: FormDataEntryValue | null): Promise<ImageUpload> {
  if (!(value instanceof File) || value.size === 0) return { ok: false, code: "required" };
  if (value.size > IMAGE_UPLOAD_MAX_BYTES) return { ok: false, code: "too_big" };
  const bytes = new Uint8Array(await value.arrayBuffer());
  return imageTypeOf(bytes) ? { ok: true, bytes } : { ok: false, code: "not_image" };
}
