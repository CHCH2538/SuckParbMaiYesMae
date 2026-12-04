import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getActor } from "@/server/auth/session";
import { safeReturnTo } from "@/server/auth/return-to";
import { getStrings } from "@/strings";

export const metadata: Metadata = { title: getStrings().signIn.heading };

/** LINE's in-app browser (incl. LIFF) logs in to LINE Login without a login screen. */
function isInsideLine(userAgent: string | null): boolean {
  return userAgent !== null && / Line\//i.test(userAgent);
}

export default async function SignInPage({ searchParams }: PageProps<"/sign-in">) {
  const params = await searchParams;
  const returnTo = safeReturnTo(params.returnTo);
  const error = params.error === "cancelled" || params.error === "failed" ? params.error : null;
  const startUrl = `/auth/line/start?${new URLSearchParams({ returnTo })}`;

  if (await getActor()) redirect(returnTo);
  // Inside LINE, skip this screen. After a failed or cancelled attempt, show it instead of looping.
  if (!error && isInsideLine((await headers()).get("user-agent"))) redirect(startUrl);

  const strings = getStrings().signIn;
  return (
    <main className="flex flex-1 flex-col justify-center gap-6 py-8">
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold">{strings.heading}</h1>
        <p className="text-base">{strings.lead}</p>
      </header>
      {error ? (
        <p role="alert" className="border-2 border-current p-3 text-base">
          {error === "cancelled" ? strings.cancelled : strings.failed}
        </p>
      ) : null}
      {/* A plain link: the start route sets the login cookie and redirects to LINE. */}
      <a
        href={startUrl}
        className="flex min-h-12 items-center justify-center bg-[#06C755] px-4 text-base font-semibold text-white focus-visible:outline-3 focus-visible:outline-offset-3"
      >
        {strings.lineButton}
      </a>
    </main>
  );
}
