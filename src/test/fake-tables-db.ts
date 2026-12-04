import type { TripsDb } from "@/server/trips/repo";

type Row = Record<string, unknown> & { $id: string };
type Staged = { tableId: string; row: Row };

/**
 * An in-memory stand-in for the TablesDB calls the data layer uses. It understands the Query
 * strings node-appwrite builds (equal, limit, select), stages rows in transactions, and refuses
 * a second row on a unique (tripId, userId) Member pair like the real index.
 */
export function fakeTablesDb(options: { failOnCreate?: (tableId: string) => boolean } = {}) {
  const tables = new Map<string, Row[]>();
  const transactions = new Map<string, Staged[]>();
  let nextTx = 1;
  const table = (id: string) => tables.get(id) ?? tables.set(id, []).get(id)!;

  const matches = (row: Row, queries: string[] = []) =>
    queries
      .map((q) => JSON.parse(q) as { method: string; attribute?: string; values?: unknown[] })
      .every((q) => q.method !== "equal" || (q.values ?? []).includes(row[q.attribute!]));

  const db = {
    async createTransaction() {
      const $id = `tx${nextTx++}`;
      transactions.set($id, []);
      return { $id };
    },
    async updateTransaction({ transactionId, commit }: { transactionId: string; commit?: boolean }) {
      const staged = transactions.get(transactionId) ?? [];
      transactions.delete(transactionId);
      if (commit) for (const s of staged) table(s.tableId).push(s.row);
      return { $id: transactionId };
    },
    async createRow({ tableId, rowId, data, transactionId }: { tableId: string; rowId: string; data: object; transactionId?: string }) {
      if (options.failOnCreate?.(tableId)) throw Object.assign(new Error("boom"), { code: 500 });
      const row = { ...data, $id: rowId } as Row;
      if (tableId === "members" && table(tableId).some((r) => r.tripId === row.tripId && r.userId === row.userId)) {
        throw Object.assign(new Error("duplicate"), { code: 409 });
      }
      if (transactionId) transactions.get(transactionId)!.push({ tableId, row });
      else table(tableId).push(row);
      return row;
    },
    async listRows({ tableId, queries }: { tableId: string; queries?: string[] }) {
      const rows = table(tableId).filter((r) => matches(r, queries));
      return { total: rows.length, rows };
    },
    async getRow({ tableId, rowId }: { tableId: string; rowId: string }) {
      const row = table(tableId).find((r) => r.$id === rowId);
      if (!row) throw Object.assign(new Error("not found"), { code: 404 });
      return row;
    },
    async updateRow({ tableId, rowId, data }: { tableId: string; rowId: string; data: object }) {
      const row = table(tableId).find((r) => r.$id === rowId);
      if (!row) throw Object.assign(new Error("not found"), { code: 404 });
      Object.assign(row, data);
      return row;
    },
  };

  return { db: db as unknown as TripsDb, tables: (id: string) => table(id), openTransactions: () => transactions.size };
}
