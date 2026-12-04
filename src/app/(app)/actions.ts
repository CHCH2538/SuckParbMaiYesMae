"use server";

import { redirect } from "next/navigation";
import { endSession } from "@/server/auth/session";

/** Server Action (POST with Next's same-origin check), so a link elsewhere can't sign someone out. */
export async function signOut() {
  await endSession();
  redirect("/sign-in");
}
