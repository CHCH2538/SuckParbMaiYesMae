import "server-only";
import { Query, type Models } from "node-appwrite";
import { z } from "zod";
import type { Satang } from "@/domain/money";
import { poolWalletFigures } from "@/domain/pool-wallet";
import { bangkokDay } from "@/domain/thai-date";
import { format, getStrings } from "@/strings";
import type { ChangeAction as StoredAction } from "./change-history";
import { actorMemberRow, listCollectionRows, listMemberRows } from "./collections";
import type { MutationContext } from "./mutation";
import { DATABASE_ID, TABLES } from "./schema";
import { rowId } from "./trips";

/**
 * The Pool log (SUC-14 S12) and the Change history, for the Trip's Members only (null otherwise).
 * Stage 1's Pool log is the Trip's confirmed payments (payments.ts); a Trip is small (about 20
 * Members), so both reads load the Trip's rows and filter, search and page in memory. Members and
 * Collections are named as they are now. The shapes match the screens' props
 * (app/(app)/trips/[tripId]/pool-log/_components/types.ts); hrefs are the page's job.
 */

type Ctx = Pick<MutationContext, "actor" | "db">;
type Db = Ctx["db"];

export type PaymentRow = Models.Row & {
  tripId: string;
  collectionId: string;
  memberId: string;
  amountSatang: number;
  status: "waiting" | "confirmed";
  via: "manual" | "slip";
  method: "transfer" | "cash" | null;
  recordedByMemberId: string | null;
  confirmedAt: string | null;
};
type ChangeRow = Models.Row & {
  tripId: string;
  memberId: string;
  /** Missing on rows written before the column existed. */
  memberName?: string | null;
  action: StoredAction;
  targetId: string;
  fields: string | null;
  reason: string | null;
};

/** Enough for any Trip in v1. */
const ROW_LIMIT = 5000;
/** Entries shown when the page asks for no `limit`. */
const DEFAULT_LIMIT = 30;

// ---------------------------------------------------------------- shapes

export type PoolLogMemberRef = { memberId: string; displayName: string; isViewer: boolean };
export type PoolLogCollectionRef = { collectionId: string; collectionNumber: number; name: string };

export type PoolLogEntry = {
  kind: "collectionPayment";
  entryId: string;
  /** confirmedAt. */
  at: string;
  satang: Satang;
  member: PoolLogMemberRef;
  collection: PoolLogCollectionRef;
  via: "slip" | "manual";
  method?: "transfer" | "cash";
  /** Slip: the Money holder who confirmed it. Manual: who recorded it. */
  confirmedByName: string;
  isEdited: boolean;
};

export type PoolLogQuery = { q?: string; member?: string; collection?: string; date?: string; limit?: number };

export type PoolLogView = {
  /** The whole Trip, never filtered. */
  totals: { inSatang: Satang; outSatang: Satang; poolSatang: Satang; shortfallSatang: Satang };
  /** This page of matches, newest first. */
  entries: PoolLogEntry[];
  /** The query as applied: a Member or Collection that isn't in the Trip is dropped. */
  filters: PoolLogQuery;
  filterOptions: { members: PoolLogMemberRef[]; collections: PoolLogCollectionRef[]; days: string[] };
  /** Every match, when a search or filter is on. */
  match?: { count: number; inSatang: Satang; outSatang: Satang };
  hasMore: boolean;
};

// ---------------------------------------------------------------- rows

/** Every payment of the Trip, or only the confirmed ones (money in). */
export async function listPaymentRowsOfTrip(db: Db, tripId: string, only?: "confirmed"): Promise<PaymentRow[]> {
  const { rows } = await db.listRows<PaymentRow>({
    databaseId: DATABASE_ID,
    tableId: TABLES.payments,
    queries: [Query.equal("tripId", tripId), ...(only ? [Query.equal("status", only)] : []), Query.limit(ROW_LIMIT)],
    total: false,
  });
  return rows;
}

/** The Trip's change history rows, newest first. */
async function listChangeRows(db: Db, tripId: string): Promise<ChangeRow[]> {
  const { rows } = await db.listRows<ChangeRow>({
    databaseId: DATABASE_ID,
    tableId: TABLES.changeHistory,
    queries: [Query.equal("tripId", tripId), Query.orderDesc("$createdAt"), Query.limit(ROW_LIMIT)],
    total: false,
  });
  return rows.toSorted((a, b) => b.$createdAt.localeCompare(a.$createdAt) || Number(b.$sequence) - Number(a.$sequence));
}

/** The records with an edit in the change history (Stage 2 adds payment edits; none in Stage 1). */
export async function editedRecordIds(db: Db, tripId: string): Promise<ReadonlySet<string>> {
  const rows = await listChangeRows(db, tripId);
  return new Set(rows.filter((r) => r.action.endsWith("_updated")).map((r) => r.targetId));
}

/** "เก็บเงินรอบที่ 1" unless the Collection has its own name. */
export function collectionRef(row: { $id: string; number: number; name: string | null }): PoolLogCollectionRef {
  return {
    collectionId: row.$id,
    collectionNumber: row.number,
    name: row.name ?? format(getStrings().collections.defaultName, { number: row.number }),
  };
}

export type Refs = { members: Map<string, PoolLogMemberRef>; collections: Map<string, PoolLogCollectionRef> };

/** Members and Collections by ID, keeping the order they come in. */
export function refsOf(
  members: ReadonlyArray<{ $id: string; name: string }>,
  collections: ReadonlyArray<{ $id: string; number: number; name: string | null }>,
  viewerMemberId: string,
): Refs {
  return {
    members: new Map(members.map((m) => [m.$id, { memberId: m.$id, displayName: m.name, isViewer: m.$id === viewerMemberId }])),
    collections: new Map(collections.map((c) => [c.$id, collectionRef(c)])),
  };
}

/** Every Member and Collection of the Trip, in Trip order and Collection order. */
async function loadRefs(db: Db, tripId: string, viewerMemberId: string): Promise<Refs> {
  const [members, collections] = await Promise.all([listMemberRows(db, tripId), listCollectionRows(db, tripId)]);
  return refsOf(members, collections, viewerMemberId);
}

/** Confirmed payments as Pool log entries, newest first. */
export function toPoolLogEntries(payments: readonly PaymentRow[], refs: Refs, edited: ReadonlySet<string>): PoolLogEntry[] {
  return payments
    .filter((p) => p.status === "confirmed")
    .flatMap((p): PoolLogEntry[] => {
      const member = refs.members.get(p.memberId);
      const collection = refs.collections.get(p.collectionId);
      // A paid Member can't be removed and a paid Collection can't be deleted, so both are always there.
      if (!member || !collection) return [];
      return [
        {
          kind: "collectionPayment",
          entryId: p.$id,
          at: p.confirmedAt ?? p.$createdAt,
          satang: p.amountSatang,
          member,
          collection,
          via: p.via,
          ...(p.via === "manual" && p.method ? { method: p.method } : {}),
          confirmedByName: (p.recordedByMemberId && refs.members.get(p.recordedByMemberId)?.displayName) || "",
          isEdited: edited.has(p.$id),
        },
      ];
    })
    .sort((a, b) => b.at.localeCompare(a.at) || b.entryId.localeCompare(a.entryId));
}

const sum = (entries: readonly PoolLogEntry[]) => entries.reduce((total, e) => total + e.satang, 0);
const folded = (text: string) => text.normalize("NFC").toLowerCase();

// ---------------------------------------------------------------- reads

/**
 * S12: the Trip's Pool log. Totals cover the whole Trip. A search matches the paying Member's name or
 * the Collection's name (its default name too), case-insensitively; notes are not searched.
 */
export async function getPoolLogFor(ctx: Ctx, tripId: string, query: PoolLogQuery = {}): Promise<PoolLogView | null> {
  if (!ctx.actor || !rowId.safeParse(tripId).success) return null;
  const me = await actorMemberRow(ctx, tripId);
  if (!me) return null;
  const [refs, payments, edited] = await Promise.all([
    loadRefs(ctx.db, tripId, me.$id),
    listPaymentRowsOfTrip(ctx.db, tripId, "confirmed"),
    editedRecordIds(ctx.db, tripId),
  ]);
  const all = toPoolLogEntries(payments, refs, edited);

  const filters: PoolLogQuery = { ...query };
  if (filters.member && !refs.members.has(filters.member)) delete filters.member;
  if (filters.collection && !refs.collections.has(filters.collection)) delete filters.collection;
  const q = filters.q ? folded(filters.q) : "";
  const matches = all.filter(
    (e) =>
      (!filters.member || e.member.memberId === filters.member) &&
      (!filters.collection || e.collection.collectionId === filters.collection) &&
      (!filters.date || bangkokDay(e.at) === filters.date) &&
      (!q || folded(e.member.displayName).includes(q) || folded(e.collection.name).includes(q)),
  );
  const isFiltered = Boolean(q || filters.member || filters.collection || filters.date);
  const limit = filters.limit ?? DEFAULT_LIMIT;

  const inSatang = payments.reduce((total, p) => total + p.amountSatang, 0);
  const outSatang = 0; // Pool expenses arrive in Stage 2.
  const { walletSatang, shortfallSatang } = poolWalletFigures({ inSatang, outSatang });
  return {
    totals: { inSatang, outSatang, poolSatang: walletSatang, shortfallSatang },
    entries: matches.slice(0, limit),
    filters,
    filterOptions: {
      members: [...refs.members.values()],
      collections: [...refs.collections.values()].reverse(),
      days: [...new Set(all.map((e) => bangkokDay(e.at)))],
    },
    ...(isFiltered && { match: { count: matches.length, inSatang: sum(matches), outSatang: 0 } }),
    hasMore: matches.length > limit,
  };
}

// ---------------------------------------------------------------- change history

export type ChangeSubject =
  | { kind: "collectionPayment"; recordId: string; member: PoolLogMemberRef; collection: PoolLogCollectionRef; via: "slip" | "manual" }
  | { kind: "collection"; recordId: string; collection: PoolLogCollectionRef };

export type ChangeField =
  | { field: "amount"; before?: Satang; after?: Satang }
  | { field: "memberAmount"; member: PoolLogMemberRef; before?: Satang; after?: Satang }
  | { field: "receivedDate" | "dueDate"; before?: string; after?: string }
  | { field: "method"; before?: "transfer" | "cash"; after?: "transfer" | "cash" }
  | { field: "name" | "note"; before?: string; after?: string };

export type ChangeEntry = {
  changeId: string;
  at: string;
  actor: PoolLogMemberRef;
  action: "create" | "edit" | "delete";
  subject: ChangeSubject;
  fields: ChangeField[];
  reason?: string;
};

export type ChangeHistoryView = {
  /** Newest first. */
  changes: ChangeEntry[];
  /** The one record asked for with `record`, when it has changes in this Trip. */
  record?: ChangeSubject;
  hasMore: boolean;
};

const ACTIONS: Record<StoredAction, ChangeEntry["action"]> = {
  collection_created: "create",
  collection_updated: "edit",
  collection_deleted: "delete",
  payment_recorded: "create",
  payment_confirmed: "create",
};

const value = z.union([z.string(), z.number(), z.null()]).optional();
const storedFields = z.array(z.object({ field: z.string(), before: value, after: value, memberId: z.string().optional() }));
type StoredField = z.output<typeof storedFields>[number];

/** The `fields` column (change-history.ts writes it). Anything unreadable shows no fields. */
function parseFields(json: string | null): StoredField[] {
  if (!json) return [];
  try {
    const parsed = storedFields.safeParse(JSON.parse(json));
    return parsed.success ? parsed.data : [];
  } catch {
    return [];
  }
}

/** One side of a stored field, with null (an empty value) left out like an absent one. */
function sides<T>(f: StoredField, keep: (v: unknown) => v is T): { before?: T; after?: T } {
  return { ...(keep(f.before) && { before: f.before }), ...(keep(f.after) && { after: f.after }) };
}
const isNumber = (v: unknown): v is number => typeof v === "number";
const isText = (v: unknown): v is string => typeof v === "string" && v !== "";
const isMethod = (v: unknown): v is "transfer" | "cash" => v === "transfer" || v === "cash";

/** The stored per-field JSON as the screen shows it. A Collection's `number` is named by the subject. */
function toChangeFields(json: string | null, subject: ChangeSubject, refs: Refs): ChangeField[] {
  return parseFields(json).flatMap((f): ChangeField[] => {
    switch (f.field) {
      case "amountSatang": {
        if (subject.kind === "collection" && f.memberId) {
          const member = refs.members.get(f.memberId);
          return member ? [{ field: "memberAmount", member, ...sides(f, isNumber) }] : [];
        }
        return [{ field: "amount", ...sides(f, isNumber) }];
      }
      case "dueDate":
      case "receivedDate":
      case "name":
      case "note":
        return [{ field: f.field, ...sides(f, isText) }];
      case "method":
        return [{ field: "method", ...sides(f, isMethod) }];
      default:
        // "number" (the subject names it) and "truncated" (too many own amounts to store).
        return [];
    }
  });
}

/**
 * The Trip's Change history: every create, edit and delete of a Collection or payment, newest first,
 * with who did it and each field before and after. `record` narrows it to one Collection or payment.
 */
export async function getChangeHistoryFor(
  ctx: Ctx,
  tripId: string,
  query: { record?: string; limit?: number } = {},
): Promise<ChangeHistoryView | null> {
  if (!ctx.actor || !rowId.safeParse(tripId).success) return null;
  const me = await actorMemberRow(ctx, tripId);
  if (!me) return null;
  const [refs, payments, rows] = await Promise.all([
    loadRefs(ctx.db, tripId, me.$id),
    listPaymentRowsOfTrip(ctx.db, tripId),
    listChangeRows(ctx.db, tripId),
  ]);
  const paymentById = new Map(payments.map((p) => [p.$id, p]));

  // A deleted Collection is named from its delete record, which keeps its number and name.
  const collections = new Map(refs.collections);
  for (const row of rows.filter((r) => r.action === "collection_deleted" && !collections.has(r.targetId))) {
    const fields = parseFields(row.fields);
    const before = (field: string) => fields.find((f) => f.field === field)?.before;
    const number = before("number");
    const name = before("name");
    if (typeof number === "number") collections.set(row.targetId, collectionRef({ $id: row.targetId, number, name: isText(name) ? name : null }));
  }
  const { formerMember, removedMember } = getStrings().poolLog.history;

  const changes = rows.flatMap((row): ChangeEntry[] => {
    const action = ACTIONS[row.action];
    if (!action) return [];
    let subject: ChangeSubject;
    if (row.action.startsWith("collection_")) {
      const collection = collections.get(row.targetId);
      if (!collection) return [];
      subject = { kind: "collection", recordId: row.targetId, collection };
    } else {
      // Payments are never deleted in Stage 1, so the payment, its Member and Collection are there.
      const payment = paymentById.get(row.targetId);
      const member = payment && refs.members.get(payment.memberId);
      const collection = payment && collections.get(payment.collectionId);
      if (!member || !collection) return [];
      subject = { kind: "collectionPayment", recordId: row.targetId, member, collection, via: row.action === "payment_confirmed" ? "slip" : "manual" };
    }
    // The actor was the Trip creator or Money holder; a former Money holder may have been removed since.
    const actor = refs.members.get(row.memberId) ?? {
      memberId: row.memberId,
      displayName: row.memberName ? format(removedMember, { name: row.memberName }) : formerMember,
      isViewer: false,
    };
    return [
      {
        changeId: row.$id,
        at: row.$createdAt,
        actor,
        action,
        subject,
        fields: toChangeFields(row.fields, subject, refs),
        ...(row.reason ? { reason: row.reason } : {}),
      },
    ];
  });

  const record = query.record ? changes.find((c) => c.subject.recordId === query.record)?.subject : undefined;
  const shown = record ? changes.filter((c) => c.subject.recordId === record.recordId) : changes;
  const limit = query.limit ?? DEFAULT_LIMIT;
  return { changes: shown.slice(0, limit), ...(record && { record }), hasMore: shown.length > limit };
}
