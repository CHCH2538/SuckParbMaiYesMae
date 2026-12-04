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
  collections: "collections",
  collectionAmounts: "collection_amounts",
  payments: "payments",
  changeHistory: "change_history",
  groupLinks: "group_links",
  pushLog: "push_log",
  claims: "claims",
  unlinkedNotices: "unlinked_notices",
  remindersSent: "reminders_sent",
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

/**
 * The largest amount any money column holds: ฿10,000,000,000 in satang. Above 2^31, so Appwrite stores
 * these columns as 64-bit integers, and still far below Number.MAX_SAFE_INTEGER.
 */
export const MAX_SATANG = 1_000_000_000_000;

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
      // The Member the Trip creator asked to become Money holder (SUC-9). Empty when nobody is asked.
      // Only that Member can accept, with their own PromptPay ID.
      { key: "pendingHolderMemberId", type: "varchar", size: ID_SIZE, required: false },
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
    id: TABLES.collections,
    name: "Collections",
    columns: [
      { key: "tripId", type: "varchar", size: ID_SIZE, required: true },
      // 1, 2, 3… in the order they were made; never reused. The default name is "เก็บเงินรอบที่ {number}".
      { key: "number", type: "integer", required: true, min: 1, max: 1000 },
      // A custom name from S07. Empty means the default name.
      { key: "name", type: "varchar", size: 60, required: false },
      // Calendar date, YYYY-MM-DD, no time zone.
      { key: "dueDate", type: "varchar", size: 10, required: true },
      // What each Member pays, unless collection_amounts has their own amount.
      { key: "amountSatang", type: "integer", required: true, min: 0, max: MAX_SATANG },
    ],
    indexes: [
      { key: "trip_number", type: "unique", columns: ["tripId", "number"] },
      // SUC-37: the daily reminder job finds the Collections due in 3 days and tomorrow.
      { key: "due", type: "key", columns: ["dueDate"] },
    ],
  },
  {
    id: TABLES.collectionAmounts,
    name: "Collection amounts",
    columns: [
      { key: "tripId", type: "varchar", size: ID_SIZE, required: true },
      { key: "collectionId", type: "varchar", size: ID_SIZE, required: true },
      { key: "memberId", type: "varchar", size: ID_SIZE, required: true },
      // This Member's own amount for the Collection, when it differs from the Collection's. 0 = exempt.
      { key: "amountSatang", type: "integer", required: true, min: 0, max: MAX_SATANG },
    ],
    indexes: [{ key: "collection_member", type: "unique", columns: ["collectionId", "memberId"] }],
  },
  {
    id: TABLES.payments,
    name: "Payments",
    columns: [
      { key: "tripId", type: "varchar", size: ID_SIZE, required: true },
      { key: "collectionId", type: "varchar", size: ID_SIZE, required: true },
      // Who paid: any Member, name-only Members included.
      { key: "memberId", type: "varchar", size: ID_SIZE, required: true },
      { key: "amountSatang", type: "integer", required: true, min: 1, max: MAX_SATANG },
      // waiting: a Slip sent, not confirmed yet (SUC-12/13). Only confirmed payments count.
      { key: "status", type: "enum", required: true, elements: ["waiting", "confirmed"] },
      // manual: recorded by the Trip creator or Money holder (S08 record). slip: a Slip (SUC-12).
      { key: "via", type: "enum", required: true, elements: ["manual", "slip"] },
      { key: "method", type: "enum", required: false, elements: ["transfer", "cash"] },
      // The Bangkok calendar day the money arrived, YYYY-MM-DD.
      { key: "receivedDate", type: "varchar", size: 10, required: true },
      { key: "note", type: "varchar", size: 200, required: false },
      // The Member who recorded or confirmed it. Every Member of the Trip sees who.
      { key: "recordedByMemberId", type: "varchar", size: ID_SIZE, required: false },
      { key: "confirmedAt", type: "datetime", required: false },
    ],
    indexes: [
      { key: "collection", type: "key", columns: ["collectionId"] },
      { key: "trip_member", type: "key", columns: ["tripId", "memberId"] },
      { key: "trip_status", type: "key", columns: ["tripId", "status"] },
    ],
  },
  {
    id: TABLES.changeHistory,
    name: "Change history",
    columns: [
      { key: "tripId", type: "varchar", size: ID_SIZE, required: true },
      // The Member who made the change. When: the row's $createdAt.
      { key: "memberId", type: "varchar", size: ID_SIZE, required: true },
      // Their name when they made it, so the change still names them once they are removed. Null on
      // rows written before this column existed.
      { key: "memberName", type: "varchar", size: 80, required: false },
      {
        key: "action",
        type: "enum",
        required: true,
        elements: ["collection_created", "collection_updated", "collection_deleted", "payment_recorded", "payment_confirmed"],
      },
      // The Collection or payment that changed.
      { key: "targetId", type: "varchar", size: ID_SIZE, required: true },
      // JSON per-field changes: [{ field, before?, after?, memberId? }]. Money in satang, dates YYYY-MM-DD.
      { key: "fields", type: "varchar", size: 4000, required: false },
      // Why, when the person gave a reason (up to 200 characters).
      { key: "reason", type: "varchar", size: 200, required: false },
    ],
    indexes: [{ key: "trip", type: "key", columns: ["tripId"] }],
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
  {
    // A person claiming a Name-only Member as themselves (SUC-9). The unique memberId index makes the
    // claim atomic: whoever creates the row first has it. `pending` waits for the Trip creator's OK
    // (the Member already has money recorded); `done` means the Member is bound to the person.
    id: TABLES.claims,
    name: "Claims",
    columns: [
      { key: "tripId", type: "varchar", size: ID_SIZE, required: true },
      { key: "memberId", type: "varchar", size: ID_SIZE, required: true },
      // The claimant's Appwrite user ID (LINE user ID). Never sent to the browser.
      { key: "userId", type: "varchar", size: ID_SIZE, required: true },
      // The claimant's LINE display name, so the Trip creator knows who is asking.
      { key: "name", type: "varchar", size: 80, required: true },
      // pending: waits for the Trip creator. binding: being bound now. done: the Member is bound.
      { key: "status", type: "enum", required: true, elements: ["pending", "binding", "done"] },
    ],
    indexes: [
      { key: "member", type: "unique", columns: ["memberId"] },
      { key: "trip", type: "key", columns: ["tripId"] },
    ],
  },
  {
    // SUC-18: when the bot last told a LINE group that it isn't linked to a Trip, so it says so at most
    // once a day and is otherwise silent there. Bot bookkeeping, not a link: a group_links row needs a
    // Trip, and holding an unlinked group's ID there would block linking it. The unique index makes one
    // notice per group atomic.
    id: TABLES.unlinkedNotices,
    name: "Unlinked notices",
    columns: [
      // LINE group ID ("C" + 32 hex). Never logged, never sent to the browser.
      { key: "groupId", type: "varchar", size: ID_SIZE, required: true },
      { key: "sentAt", type: "datetime", required: true },
    ],
    indexes: [{ key: "group", type: "unique", columns: ["groupId"] }],
  },
  {
    // SUC-37: every Collection reminder the daily job has handled, written BEFORE the push. The unique
    // index makes a rerun on the same day find its marker and send nothing, even two runs at once.
    id: TABLES.remindersSent,
    name: "Reminders sent",
    columns: [
      { key: "tripId", type: "varchar", size: ID_SIZE, required: true },
      { key: "collectionId", type: "varchar", size: ID_SIZE, required: true },
      // Which of the two reminders: 3 days before the due date, or the day before.
      { key: "kind", type: "enum", required: true, elements: ["3-days", "1-day"] },
      // The Bangkok calendar day it was handled, YYYY-MM-DD.
      { key: "date", type: "varchar", size: 10, required: true },
      // Empty while the push is under way. quota: skipped, the month's push quota would be passed.
      { key: "result", type: "enum", required: false, elements: ["sent", "quota", "no-group", "failed", "type-off"] },
    ],
    indexes: [{ key: "collection_kind_date", type: "unique", columns: ["collectionId", "kind", "date"] }],
  },
];
