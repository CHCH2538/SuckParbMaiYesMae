import "server-only";
import { randomBytes } from "node:crypto";
import { z } from "zod";

// The Invite link's token, kept apart from invites.ts so trips.ts can make the first link without an
// import cycle (invites.ts imports from trips.ts). A bearer secret: never log it.

/** 24 random bytes (192 bits) as base64url: 32 characters. */
export const inviteToken = z.string().regex(/^[A-Za-z0-9_-]{32}$/);

export const newInviteToken = (): string => randomBytes(24).toString("base64url");
