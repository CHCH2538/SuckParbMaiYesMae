import "server-only";
import { TablesDB } from "node-appwrite";
import { createAdminClient } from "../appwrite";

/** TablesDB with the server API key. The data layer passes it to mutations and reads as `db`. */
export function tablesDb(): TablesDB {
  return new TablesDB(createAdminClient());
}
