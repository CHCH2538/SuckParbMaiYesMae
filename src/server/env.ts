import "server-only";
import { z } from "zod";

/**
 * Server settings, one zod schema per integration. Nothing here has a NEXT_PUBLIC_ prefix: Appwrite is
 * called only from the server (ADR 0002), so none of these values belong in the browser bundle.
 * Each schema is read lazily, when its integration is used, so `next build` works without secrets.
 */

type EnvSource = Record<string, string | undefined>;

/** Parses `source` with `schema`. Errors name the missing or invalid variables, never their values. */
export function parseEnv<Schema extends z.ZodType>(schema: Schema, source: EnvSource = process.env): z.output<Schema> {
  const parsed = schema.safeParse(source);
  if (!parsed.success) {
    const names = [...new Set(parsed.error.issues.map((issue) => issue.path.join(".")))];
    throw new Error(`Missing or invalid server environment variables: ${names.join(", ")}`);
  }
  return parsed.data;
}

const appwriteEnvSchema = z.object({
  APPWRITE_ENDPOINT: z.url().default("https://sgp.cloud.appwrite.io/v1"),
  APPWRITE_PROJECT_ID: z.string().min(1),
  APPWRITE_API_KEY: z.string().min(1),
});

export type AppwriteEnv = z.output<typeof appwriteEnvSchema>;

export const readAppwriteEnv = (source?: EnvSource): AppwriteEnv => parseEnv(appwriteEnvSchema, source);

const lineLoginEnvSchema = z.object({
  LINE_LOGIN_CHANNEL_ID: z.string().regex(/^\d+$/),
  LINE_LOGIN_CHANNEL_SECRET: z.string().min(1),
});

export type LineLoginEnv = z.output<typeof lineLoginEnvSchema>;

const appOriginEnvSchema = z.object({
  APP_ORIGIN: z.url().default("https://trippuan.vercel.app"),
});

/**
 * The site's own origin, for links we hand out (the Invite link). Fixed in config rather than taken
 * from request headers, which the caller controls. Not secret, but server only.
 */
export const readAppOriginEnv = (source?: EnvSource): z.output<typeof appOriginEnvSchema> => parseEnv(appOriginEnvSchema, source);

/** LINE Login channel settings, read only when someone signs in. */
export const readLineLoginEnv = (source?: EnvSource): LineLoginEnv => parseEnv(lineLoginEnvSchema, source);
