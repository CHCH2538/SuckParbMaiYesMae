import "server-only";
import { ID, type Models } from "node-appwrite";
import type { MutationContext } from "./mutation";
import { DATABASE_ID, TABLES } from "./schema";

/**
 * The change history (design S08 record): who changed which Collection or payment, and how. One row
 * per change, written in the same transaction as the change. When: the row's $createdAt. Payments are
 * never edited or deleted: a payment has payment_recorded or payment_confirmed, then maybe payment_voided.
 */

export type ChangeAction =
  | "collection_created"
  | "collection_updated"
  | "collection_deleted"
  | "payment_recorded"
  | "payment_confirmed"
  | "pool_expense_created"
  | "pool_expense_updated"
  | "pool_expense_deleted"
  | "trip_archived"
  | "trip_unarchived"
  /** SUC-48: the Money holder's receiving account, set at create-Trip and changed later. Masked values only. */
  | "promptpay_set"
  | "promptpay_changed"
  /** SUC-22: an Advance's life. targetId is the Advance, also for a repayment. A reject keeps its reason. */
  | "advance_recorded"
  | "advance_updated"
  | "advance_deleted"
  | "advance_approved"
  | "advance_rejected"
  | "advance_repaid"
  /** SUC-21: a Pool expense's Receipt attached (or replaced), or waived. No fields; the target is the expense. */
  | "receipt_attached"
  | "receipt_waived"
  /** SUC-23: Side expenses, written like a Pool expense's rows. The Pool log does not show them. */
  | "side_expense_created"
  | "side_expense_updated"
  | "side_expense_deleted"
  /** SUC-26: the Trip creator marks a Member as a Left member, or brings them back. targetId: that Member. No fields. */
  | "member_left"
  | "member_brought_back"
  /** SUC-27: the Settlement started or settled (targetId: the Trip), or one transfer marked received (targetId: its row). */
  | "settlement_started"
  | "settlement_transfer_received"
  | "settlement_settled"
  /** SUC-28: the Trip creator closed the Trip (targetId: the Trip). Field `openTransfers`: how many were still open. */
  | "trip_closed"
  /** SUC-56 M5: the Money holder voided a payment recorded by hand (targetId: the payment). Field `amountSatang` before; reason optional. */
  | "payment_voided"
  /**
   * SUC-54: a Member deleted their account; they are now a Left member under the neutral name.
   * targetId and memberId: that Member. No fields, no reason: nothing personal.
   */
  | "account_deleted"
  /** SUC-61: the Trip creator added a Name-only Member (targetId: that Member). No fields. */
  | "member_added"
  /** SUC-61: the Trip creator removed a Member with nothing recorded (targetId: that Member). Field `memberName` before. */
  | "member_removed"
  /** SUC-61: the Trip creator made a new Invite link, or turned it off. targetId: the Trip. Never the token. */
  | "invite_link_created"
  | "invite_link_turned_off"
  /**
   * SUC-61: the Money holder rejected a Slip. targetId: the sender. Never the Slip's ID (its image's file
   * ID) and never the reason, which only the sender sees.
   */
  | "slip_rejected"
  /** SUC-61: the payer marked a Settlement transfer sent (targetId: the sent row). Field `amountSatang` after, memberId the receiver. */
  | "settlement_transfer_sent"
  /**
   * SUC-61: someone joined by the Invite link, as a new Member or by claiming a Name-only Member (at once,
   * or when the Trip creator approves). targetId and memberId: that Member. No fields, never the token.
   */
  | "member_joined";

/**
 * One field's change. Money is integer satang, dates YYYY-MM-DD; memberId when it is one Member's value.
 * A list of memberIds (a Pool expense's `chargedTo`, in Trip order) is stored as an array.
 */
export type FieldChange = {
  field: string;
  before?: string | number | string[] | null;
  after?: string | number | string[] | null;
  memberId?: string;
};

/** The `fields` column's size (about 50 Members' own amounts). */
const FIELDS_MAX = 4000;

/** The `memberName` column's size: a Member's name. */
const NAME_MAX = 80;

/**
 * `memberName` is the actor's name as it is now, kept so the change still names them after they are
 * removed from the Trip (Members are deleted). Read from their row when the caller doesn't pass it.
 */
export async function addChange(
  db: MutationContext["db"],
  change: {
    tripId: string;
    memberId: string;
    memberName?: string;
    /**
     * A fixed row ID makes the change a one-time event: a second write of it fails with 409 and rolls
     * back its transaction (a double-submitted Slip confirm). Default: a new ID.
     */
    rowId?: string;
    action: ChangeAction;
    targetId: string;
    fields?: FieldChange[];
    reason?: string;
  },
  transactionId: string,
): Promise<void> {
  const { fields = [], reason, memberName, rowId = ID.unique(), ...rest } = change;
  const name = memberName ?? (await memberNameOf(db, change.memberId));
  let kept = fields;
  let json = JSON.stringify(kept);
  // A Collection with many Members' own amounts: keep what fits and say the rest was cut.
  while (json.length > FIELDS_MAX && kept.length > 0) {
    kept = kept.slice(0, -1);
    json = JSON.stringify([...kept, { field: "truncated" }]);
  }
  await db.createRow({
    databaseId: DATABASE_ID,
    tableId: TABLES.changeHistory,
    rowId,
    data: { ...rest, memberName: name ? name.slice(0, NAME_MAX) : null, fields: fields.length > 0 ? json : null, reason: reason ?? null },
    transactionId,
  });
}

async function memberNameOf(db: MutationContext["db"], memberId: string): Promise<string | null> {
  try {
    const row = await db.getRow<Models.Row & { name: string }>({ databaseId: DATABASE_ID, tableId: TABLES.members, rowId: memberId });
    return row.name;
  } catch (error) {
    // The name is only for after they leave; the change itself must still be written.
    if ((error as { code?: number }).code === 404) return null;
    throw error;
  }
}

/** Where a change came from, when not the app or the bot (null on the row). SUC-29: a Claude connection. */
export type ChangeSource = "claude";

/**
 * The database as the Claude connection's tools get it (SUC-29): every Change history row it writes
 * carries `via`, inside a transaction too, whatever the data said. Every other table and call passes
 * through untouched, so no mutation needs a `via` argument and none can be given one.
 */
export function withChangeSource(db: MutationContext["db"], via: ChangeSource): MutationContext["db"] {
  return new Proxy(db, {
    get(target, key) {
      if (key === "createRow") {
        // The object form, the only one the data layer uses (the positional form is deprecated).
        type Params = { databaseId: string; tableId: string; rowId: string; data: Record<string, unknown>; permissions?: string[]; transactionId?: string };
        return (params: Params) => target.createRow(params.tableId === TABLES.changeHistory ? { ...params, data: { ...params.data, via } } : params);
      }
      const value: unknown = Reflect.get(target, key, target);
      return typeof value === "function" ? value.bind(target) : value;
    },
  });
}
