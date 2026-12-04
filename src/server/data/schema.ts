/**
 * The Appwrite database, as code. `scripts/setup-appwrite.mjs` creates whatever is missing, so a new
 * Appwrite project (e.g. one for Preview) gets the same tables.
 *
 * Every table has no permissions and row security off: browsers can neither read nor write rows.
 * All access goes through the server data layer with the API key, after a mutation's `authorize`.
 *
 * Plain data with no imports, so the setup script can load this file with Node's type stripping.
 */

export const DATABASE_ID = "tp";

export const TABLES = {
  trips: "trips",
  members: "members",
  poolWallets: "pool_wallets",
  invites: "invites",
  groupLinks: "group_links",
  pushLog: "push_log",
} as const;

export type ColumnSpec =
  | { key: string; type: "varchar"; size: number; required: boolean; encrypt?: boolean }
  | { key: string; type: "integer"; required: boolean; min: number; max: number }
  | { key: string; type: "enum"; required: boolean; elements: string[] }
  | { key: string; type: "datetime"; required: boolean };

export type IndexSpec = { key: string; type: "key" | "unique"; columns: string[] };

export type TableSpec = { id: string; name: string; columns: ColumnSpec[]; indexes: IndexSpec[] };

/** Appwrite user IDs are LINE user IDs (33 characters); 36 leaves room for Appwrite's own IDs. */
const ID_SIZE = 36;

export const SCHEMA: TableSpec[] = [
  {
    id: TABLES.trips,
    name: "Trips",
    columns: [
      { key: "name", type: "varchar", size: 60, required: true },
      { key: "destination", type: "varchar", size: 60, required: true },
      // Calendar dates, YYYY-MM-DD, no time zone.
      { key: "startDate", type: "varchar", size: 10, required: true },
      { key: "endDate", type: "varchar", size: 10, required: true },
      { key: "code", type: "varchar", size: 3, required: true },
      // The look: one of the 36 themes (themeId) or a mixed colour (mixHue + mixTone).
      { key: "themeId", type: "varchar", size: 24, required: false },
      { key: "mixHue", type: "integer", required: false, min: 0, max: 359 },
      { key: "mixTone", type: "enum", required: false, elements: ["sod", "pastel", "khem"] },
      { key: "sticker", type: "varchar", size: 48, required: true },
      { key: "creatorUserId", type: "varchar", size: ID_SIZE, required: true },
      { key: "closedAt", type: "datetime", required: false },
    ],
    indexes: [],
  },
  {
    id: TABLES.members,
    name: "Members",
    columns: [
      { key: "tripId", type: "varchar", size: ID_SIZE, required: true },
      // The person's Appwrite user ID (their LINE user ID). Empty for name-only Members (SUC-9).
      // Never sent to the browser.
      { key: "userId", type: "varchar", size: ID_SIZE, required: false },
      { key: "name", type: "varchar", size: 80, required: true },
    ],
    indexes: [
      { key: "trip_user", type: "unique", columns: ["tripId", "userId"] },
      { key: "user", type: "key", columns: ["userId"] },
    ],
  },
  {
    id: TABLES.poolWallets,
    name: "Pool wallets",
    columns: [
      { key: "tripId", type: "varchar", size: ID_SIZE, required: true },
      { key: "moneyHolderMemberId", type: "varchar", size: ID_SIZE, required: true },
      // Normalized digits: a Thai mobile number or a national ID. Never queried, never logged, masked
      // in the UI. Not encrypted: Appwrite's free plan has no encrypted columns (accepted risk, SUC-31).
      { key: "promptPayId", type: "varchar", size: 13, required: true },
    ],
    indexes: [{ key: "trip", type: "unique", columns: ["tripId"] }],
  },
  {
    id: TABLES.invites,
    name: "Invites",
    columns: [
      { key: "tripId", type: "varchar", size: ID_SIZE, required: true },
      // The invite link's bearer token: 192 random bits, base64url. Empty while the link is turned off.
      // Stored as is (not hashed) so the Trip creator can copy the current link at any time (S04).
      // Never logged, never sent to anyone but the Trip creator.
      { key: "token", type: "varchar", size: 32, required: false },
    ],
    indexes: [
      { key: "trip", type: "unique", columns: ["tripId"] },
      { key: "token", type: "unique", columns: ["token"] },
    ],
  },
  {
    // SUC-16: the LINE group chat a Trip is linked to, and the one-time code that links it. One row
    // per Trip; the unique indexes make one group chat link to one Trip and one Trip to one group chat.
    id: TABLES.groupLinks,
    name: "Group links",
    columns: [
      { key: "tripId", type: "varchar", size: ID_SIZE, required: true },
      // LINE group ID ("C" + 32 hex). Empty until linked, and again after unlinking. Never logged,
      // never sent to the browser.
      { key: "groupId", type: "varchar", size: ID_SIZE, required: false },
      // The one-time code (6 digits) the Trip creator types in the group. Empty once used.
      { key: "code", type: "varchar", size: 6, required: false },
      { key: "codeExpiresAt", type: "datetime", required: false },
    ],
    indexes: [
      { key: "trip", type: "unique", columns: ["tripId"] },
      { key: "group", type: "unique", columns: ["groupId"] },
      { key: "code", type: "unique", columns: ["code"] },
    ],
  },
  {
    // SUC-16: every push message the bot sends, so it stays within the free monthly quota.
    id: TABLES.pushLog,
    name: "Push log",
    columns: [
      // Bangkok calendar month, YYYY-MM.
      { key: "month", type: "varchar", size: 7, required: true },
      // How many people the push reached: LINE counts a push to a group once per person in it.
      { key: "recipientCount", type: "integer", required: true, min: 1, max: 100000 },
      { key: "messageType", type: "enum", required: true, elements: ["reminder", "slip-confirmed", "slip-rejected"] },
    ],
    indexes: [{ key: "month", type: "key", columns: ["month"] }],
  },
];
