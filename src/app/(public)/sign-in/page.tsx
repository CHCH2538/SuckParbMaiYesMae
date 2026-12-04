import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { isInsideLine } from "@/lib/inside-line";
import { getActor } from "@/server/auth/session";
import { safeReturnTo } from "@/server/auth/return-to";
import { getStrings } from "@/strings";
import { SignInScene } from "./_components/sign-in-scene";

export const metadata: Metadata = { title: getStrings().signIn.heading };

export default async function SignInPage({ searchParams }: PageProps<"/sign-in">) {
  const params = await searchParams;
  const returnTo = safeReturnTo(params.returnTo);
  const error = params.error === "cancelled" || params.error === "failed" ? params.error : null;
  const startUrl = `/auth/line/start?${new URLSearchParams({ returnTo })}`;

  if (await getActor()) redirect(returnTo);
  // Inside LINE, skip this screen. After a failed or cancelled attempt, show it instead of looping.
  if (!error && isInsideLine((await headers()).get("user-agent"))) redirect(startUrl);

  return <SignInScene error={error} startUrl={startUrl} />;
}
