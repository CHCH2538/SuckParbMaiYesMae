import "server-only";
import { z } from "zod";

// Endpoint and project ID are public (the browser needs them for sign-in in SUC-7).
// The API key is secret and has no NEXT_PUBLIC_ prefix, so it never reaches the browser.
const serverEnvSchema = z.object({
  NEXT_PUBLIC_APPWRITE_ENDPOINT: z.url().default("https://sgp.cloud.appwrite.io/v1"),
  NEXT_PUBLIC_APPWRITE_PROJECT_ID: z.string().min(1),
  APPWRITE_API_KEY: z.string().min(1),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

/**
 * Reads server-only settings. Read lazily so `next build` works without secrets.
 * Throws naming the missing variables, never their values.
 */
export function readServerEnv(source: Record<string, string | undefined> = process.env): ServerEnv {
  const parsed = serverEnvSchema.safeParse(source);
  if (!parsed.success) {
    const names = [...new Set(parsed.error.issues.map((issue) => issue.path.join(".")))];
    throw new Error(`Missing or invalid server environment variables: ${names.join(", ")}`);
  }
  return parsed.data;
}
