import "server-only";
import { Client } from "node-appwrite";
import { readAppwriteEnv } from "./env";

/**
 * Appwrite client with the server API key. Bypasses Appwrite permissions,
 * so it is used only inside the data layer, after a mutation's `authorize`.
 */
export function createAdminClient(): Client {
  const env = readAppwriteEnv();
  return new Client()
    .setEndpoint(env.APPWRITE_ENDPOINT)
    .setProject(env.APPWRITE_PROJECT_ID)
    .setKey(env.APPWRITE_API_KEY);
}

/** Appwrite client acting as one signed-in person (their session secret, no API key). */
export function createSessionClient(sessionSecret: string): Client {
  const env = readAppwriteEnv();
  return new Client()
    .setEndpoint(env.APPWRITE_ENDPOINT)
    .setProject(env.APPWRITE_PROJECT_ID)
    .setSession(sessionSecret);
}
