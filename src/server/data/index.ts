import "server-only";
import { Query, TablesDB } from "node-appwrite";
import { createAdminClient } from "../appwrite";
import { getActor } from "../auth/session";
import { memoizeFor } from "../memoize";
import type { Mutation, MutationContext } from "./mutation";

export { defineMutation, ForbiddenError, InvalidInputError } from "./mutation";
export type { Actor, Mutation, MutationContext } from "./mutation";

/** The signed-in person for this request, from the session cookie (never from the request body). */
async function getMutationContext(): Promise<MutationContext> {
  return { actor: await getActor() };
}

/**
 * Entry point for every data change (Server Actions and route handlers call this).
 * Permission rules live in each mutation's `authorize`, nowhere else.
 */
export async function runMutation<Result>(mutation: Mutation<Result>, rawInput: unknown): Promise<Result> {
  return mutation.execute(await getMutationContext(), rawInput);
}

/**
 * True when the server can reach the Appwrite project AND its API key is accepted.
 * (`client.ping()` does not check the key, so this lists at most one database: needs `databases.read`.)
 * Cached for 60s so the public health check cannot be used to spend Appwrite calls.
 */
export const canReachAppwrite = memoizeFor(60_000, async (): Promise<boolean> => {
  try {
    await new TablesDB(createAdminClient()).list({ queries: [Query.limit(1)], total: false });
    return true;
  } catch (error) {
    console.error("Appwrite check failed:", error instanceof Error ? error.name : "unknown error");
    return false;
  }
});
