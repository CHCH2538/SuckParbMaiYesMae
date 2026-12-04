import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { Account, Users } from "node-appwrite";
import { createAdminClient, createSessionClient } from "../appwrite";
import type { Actor } from "../data/mutation";
import { findLineActor, signInLineProfile } from "./account";
import { SESSION_COOKIE } from "./cookies";
import type { LineProfile } from "./line";

/** Opens a session for a verified LINE profile and stores it in an httpOnly cookie. */
export async function startSession(profile: LineProfile): Promise<void> {
  const session = await signInLineProfile(profile, new Users(createAdminClient()));
  (await cookies()).set(SESSION_COOKIE, session.secret, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: session.expiresAt,
  });
}

/** The signed-in person for this request, or null. Checked with Appwrite once per request. */
export const getActor = cache(async (): Promise<Actor | null> => {
  const secret = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!secret) return null;
  try {
    const account = await new Account(createSessionClient(secret)).get();
    return { userId: account.$id, name: account.name };
  } catch {
    return null;
  }
});

/** For the LINE bot: the person behind a LINE user ID from a signature-checked event, or null. */
export function findBotActor(lineUserId: string): Promise<Actor | null> {
  return findLineActor(new Users(createAdminClient()), lineUserId);
}

/** For pages: the signed-in person, or a redirect to sign-in that comes back to `returnTo`. */
export async function requireActor(returnTo: string): Promise<Actor> {
  const actor = await getActor();
  if (!actor) redirect(`/sign-in?${new URLSearchParams({ returnTo })}`);
  return actor;
}

/** Ends the Appwrite session (best effort) and clears the cookie. */
export async function endSession(): Promise<void> {
  const jar = await cookies();
  const secret = jar.get(SESSION_COOKIE)?.value;
  jar.delete(SESSION_COOKIE);
  if (!secret) return;
  try {
    await new Account(createSessionClient(secret)).deleteSession({ sessionId: "current" });
  } catch {
    // Already expired or revoked: nothing left to end.
  }
}
