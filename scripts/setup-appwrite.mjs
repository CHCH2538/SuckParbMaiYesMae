// Creates the Appwrite database, tables, columns and indexes in src/server/data/schema.ts that are missing.
// Safe to run again: it only adds. It also resets every table to no permissions and row security off.
//
//   node --env-file=.env.local scripts/setup-appwrite.mjs
//
// Needs NEXT_PUBLIC_APPWRITE_ENDPOINT, NEXT_PUBLIC_APPWRITE_PROJECT_ID and an APPWRITE_API_KEY with the
// databases.write, tables.write and columns/indexes scopes. Prints names only, never the key.
import { Client, TablesDB } from "node-appwrite";
import { DATABASE_ID, SCHEMA } from "../src/server/data/schema.ts";

const { NEXT_PUBLIC_APPWRITE_ENDPOINT: endpoint, NEXT_PUBLIC_APPWRITE_PROJECT_ID: project, APPWRITE_API_KEY: key } =
  process.env;
for (const [name, value] of Object.entries({ NEXT_PUBLIC_APPWRITE_ENDPOINT: endpoint, NEXT_PUBLIC_APPWRITE_PROJECT_ID: project, APPWRITE_API_KEY: key })) {
  if (!value) throw new Error(`Missing ${name}`);
}

const db = new TablesDB(new Client().setEndpoint(endpoint).setProject(project).setKey(key));
const notFound = (error) => error?.code === 404;

async function ensureDatabase() {
  try {
    await db.get({ databaseId: DATABASE_ID });
  } catch (error) {
    if (!notFound(error)) throw error;
    await db.create({ databaseId: DATABASE_ID, name: "Trip Puan" });
    console.log(`created database ${DATABASE_ID}`);
  }
}

async function ensureTable(table) {
  try {
    await db.getTable({ databaseId: DATABASE_ID, tableId: table.id });
    await db.updateTable({ databaseId: DATABASE_ID, tableId: table.id, name: table.name, permissions: [], rowSecurity: false });
  } catch (error) {
    if (!notFound(error)) throw error;
    await db.createTable({ databaseId: DATABASE_ID, tableId: table.id, name: table.name, permissions: [], rowSecurity: false });
    console.log(`created table ${table.id}`);
  }
}

async function createColumn(tableId, c) {
  const base = { databaseId: DATABASE_ID, tableId, key: c.key, required: c.required };
  if (c.type === "varchar") return db.createVarcharColumn({ ...base, size: c.size });
  if (c.type === "integer") return db.createIntegerColumn({ ...base, min: c.min, max: c.max });
  if (c.type === "enum") return db.createEnumColumn({ ...base, elements: c.elements });
  if (c.type === "datetime") return db.createDatetimeColumn(base);
  throw new Error(`Unknown column type ${c.type}`);
}

async function waitForColumns(tableId) {
  for (let i = 0; i < 60; i++) {
    const { columns } = await db.listColumns({ databaseId: DATABASE_ID, tableId });
    const pending = columns.filter((c) => c.status !== "available");
    if (pending.some((c) => c.status === "failed")) throw new Error(`A column failed in ${tableId}`);
    if (pending.length === 0) return;
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw new Error(`Columns in ${tableId} not ready after 60s`);
}

await ensureDatabase();
for (const table of SCHEMA) {
  await ensureTable(table);
  const { columns } = await db.listColumns({ databaseId: DATABASE_ID, tableId: table.id });
  const have = new Set(columns.map((c) => c.key));
  for (const column of table.columns.filter((c) => !have.has(c.key))) {
    await createColumn(table.id, column);
    console.log(`created column ${table.id}.${column.key}`);
  }
  await waitForColumns(table.id);
  const { indexes } = await db.listIndexes({ databaseId: DATABASE_ID, tableId: table.id });
  const haveIndex = new Set(indexes.map((i) => i.key));
  for (const index of table.indexes.filter((i) => !haveIndex.has(i.key))) {
    await db.createIndex({ databaseId: DATABASE_ID, tableId: table.id, key: index.key, type: index.type, columns: index.columns });
    console.log(`created index ${table.id}.${index.key}`);
  }
}
console.log("Appwrite schema is up to date.");
