import "server-only";
import { TablesDB } from "node-appwrite";
import { createAdminClient } from "../appwrite";

/** TablesDB with the server API key. Only for code that already checked who may read or change what. */
export function tablesDb(): TablesDB {
  return new TablesDB(createAdminClient());
}
