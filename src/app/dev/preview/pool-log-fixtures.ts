// Sample Pool log data for the design system preview only (dev tool, never shipped as app data).
import type {
  ChangeEntry,
  CollectionPaymentEntry,
  PoolLogCollectionRef,
  PoolLogEntry,
  PoolLogFilterOptions,
  PoolLogFilters,
  PoolLogMatch,
  PoolLogMemberRef,
  PoolLogTotals,
} from "@/app/(app)/trips/[tripId]/pool-log/_components/types";
import { bangkokDay } from "@/app/(app)/trips/[tripId]/pool-log/_components/bangkok-time";

export const POOL_MEMBERS: PoolLogMemberRef[] = [
  { memberId: "m1", displayName: "ต้น" },
  { memberId: "m2", displayName: "กาย" },
  { memberId: "m3", displayName: "นุ่น", isViewer: true },
  { memberId: "m4", displayName: "มิ้นท์" },
  { memberId: "m5", displayName: "บอม" },
  { memberId: "m6", displayName: "แพร" },
];
const [TON, GUY, NUN, MINT, BOM, PRAE] = POOL_MEMBERS as [
  PoolLogMemberRef,
  PoolLogMemberRef,
  PoolLogMemberRef,
  PoolLogMemberRef,
  PoolLogMemberRef,
  PoolLogMemberRef,
];

export const C1: PoolLogCollectionRef = { collectionId: "c1", collectionNumber: 1, name: "เก็บเงินรอบที่ 1" };
export const C2: PoolLogCollectionRef = { collectionId: "c2", collectionNumber: 2, name: "ค่าที่พักเกียวโต" };

const pay = (
  entryId: string,
  member: PoolLogMemberRef,
  collection: PoolLogCollectionRef,
  at: string,
  satang: number,
  extra: Partial<CollectionPaymentEntry> = {},
): CollectionPaymentEntry => ({
  kind: "collectionPayment",
  entryId,
  at,
  satang,
  member,
  collection,
  via: "slip",
  confirmedByName: "แพร",
  href: `/dev/preview#poollog`,
  ...extra,
});

/** Newest first, as the server sends them. */
export const POOL_ENTRIES: PoolLogEntry[] = [
  pay("e9", GUY, C2, "2027-02-20T11:05:00Z", 500_000, { via: "manual", method: "cash", confirmedByName: "แพร" }),
  pay("e8", NUN, C2, "2027-02-18T02:40:00Z", 500_000),
  pay("e7", TON, C2, "2027-02-18T01:12:00Z", 500_000),
  pay("e6", GUY, C1, "2027-01-16T03:00:00Z", 500_000, { via: "manual", method: "transfer", confirmedByName: "แพร" }),
  pay("e5", NUN, C1, "2027-01-15T07:32:00Z", 1_000_000),
  pay("e4", BOM, C1, "2027-01-05T09:20:00Z", 1_200_000),
  pay("e3", PRAE, C1, "2027-01-03T08:00:00Z", 1_000_000, { via: "manual", method: "cash", confirmedByName: "แพร" }),
  pay("e2", MINT, C1, "2027-01-03T05:10:00Z", 1_000_000),
  pay("e1", TON, C1, "2027-01-03T04:58:00Z", 1_000_000),
];

const sum = (entries: PoolLogEntry[]) => entries.reduce((n, e) => n + e.satang, 0);

export const POOL_TOTALS: PoolLogTotals = {
  inSatang: sum(POOL_ENTRIES),
  outSatang: 0,
  poolSatang: sum(POOL_ENTRIES),
  shortfallSatang: 0,
};

export const POOL_OPTIONS: PoolLogFilterOptions = {
  members: POOL_MEMBERS,
  collections: [C2, C1],
  days: [...new Set(POOL_ENTRIES.map((e) => bangkokDay(e.at)))],
};

/** What the server does: in-memory filtering, NFC case-insensitive substring search (dev-lead's rule). */
export function filterPoolLog(filters: PoolLogFilters): { entries: PoolLogEntry[]; match: PoolLogMatch; total: number } {
  const q = filters.q?.normalize("NFC").toLowerCase();
  const all = POOL_ENTRIES.filter(
    (e) =>
      (!filters.member || e.member.memberId === filters.member) &&
      (!filters.collection || e.collection.collectionId === filters.collection) &&
      (!filters.date || bangkokDay(e.at) === filters.date) &&
      (!q ||
        e.member.displayName.normalize("NFC").toLowerCase().includes(q) ||
        e.collection.name.normalize("NFC").toLowerCase().includes(q)),
  );
  return {
    entries: all.slice(0, filters.limit ?? 30),
    match: { count: all.length, inSatang: sum(all), outSatang: 0 },
    total: all.length,
  };
}

export const CHANGES: ChangeEntry[] = [
  {
    changeId: "h7",
    at: "2027-02-20T11:05:00Z",
    actor: PRAE,
    action: "create",
    subject: { kind: "collectionPayment", recordId: "e9", member: GUY, collection: C2, via: "manual" },
    fields: [
      { field: "amount", after: 500_000 },
      { field: "method", after: "cash" },
      { field: "receivedDate", after: "2027-02-20" },
    ],
  },
  {
    changeId: "h6",
    at: "2027-02-18T02:40:00Z",
    actor: PRAE,
    action: "create",
    subject: { kind: "collectionPayment", recordId: "e8", member: NUN, collection: C2, via: "slip" },
    fields: [{ field: "amount", after: 500_000 }],
  },
  {
    changeId: "h5",
    at: "2027-02-10T13:30:00Z",
    actor: TON,
    action: "edit",
    subject: { kind: "collection", recordId: "c2", collection: C2 },
    fields: [
      { field: "amount", before: 400_000, after: 500_000 },
      { field: "memberAmount", member: BOM, before: 500_000, after: 0 },
      { field: "dueDate", before: "2027-03-01", after: "2027-03-15" },
      { field: "name", before: "ค่าที่พัก", after: "ค่าที่พักเกียวโต" },
    ],
  },
  {
    changeId: "h4",
    at: "2027-02-10T13:02:00Z",
    actor: TON,
    action: "delete",
    subject: {
      kind: "collection",
      recordId: "c3",
      collection: { collectionId: "c3", collectionNumber: 3, name: "เก็บเงินรอบที่ 3" },
    },
    fields: [
      { field: "amount", before: 300_000 },
      { field: "dueDate", before: "2027-03-01" },
    ],
    reason: "เปิดซ้ำกับรอบที่ 2 ใช้รอบที่ 2 อันเดียวพอ",
  },
  {
    changeId: "h3",
    at: "2027-02-08T04:00:00Z",
    actor: TON,
    action: "create",
    subject: { kind: "collection", recordId: "c2", collection: C2 },
    fields: [
      { field: "amount", after: 400_000 },
      { field: "dueDate", after: "2027-03-01" },
    ],
  },
  {
    changeId: "h2",
    at: "2027-01-15T07:32:00Z",
    actor: PRAE,
    action: "create",
    subject: { kind: "collectionPayment", recordId: "e5", member: NUN, collection: C1, via: "slip" },
    fields: [{ field: "amount", after: 1_000_000 }],
  },
  {
    changeId: "h1",
    at: "2026-12-20T09:00:00Z",
    actor: TON,
    action: "create",
    subject: { kind: "collection", recordId: "c1", collection: C1 },
    fields: [
      { field: "amount", after: 1_000_000 },
      { field: "dueDate", after: "2027-01-15" },
    ],
  },
];
