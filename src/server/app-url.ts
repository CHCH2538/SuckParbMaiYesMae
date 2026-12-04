import "server-only";
import { readAppOriginEnv } from "./env";

/** A link into this app for people to open from LINE: APP_ORIGIN (fixed config, never a request header) + path. */
export const appUrl = (path: string): string => new URL(path, readAppOriginEnv().APP_ORIGIN).toString();
