import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { Button } from "@/components/tp";
import { PENDING_SIGN_IN_COOKIE } from "@/server/auth/login-request";
import { readPendingSignIn } from "@/server/auth/web-login";
import { format, getStrings } from "@/strings";
import { confirmSignIn, declineSignIn } from "./actions";

export const metadata: Metadata = { title: getStrings().signIn.heading };

/**
 * "Continue as <name>?": LINE sent the person back to a browser that didn't start this sign-in (iOS
 * hops from LINE's in-app browser to the LINE app and back). They check it is their own LINE account
 * before the session opens, so a stranger's callback link can't sign them in to the stranger's.
 */
export default async function ConfirmSignInPage() {
  const pending = await readPendingSignIn((await cookies()).get(PENDING_SIGN_IN_COOKIE)?.value);
  if (!pending) redirect("/sign-in?error=failed");
  const s = getStrings().signIn;
  return (
    <main className="flex flex-1 flex-col justify-center gap-6 py-8">
      <header className="flex flex-col gap-2 text-center">
        <h1 className="font-display text-[26px] leading-[1.15] font-extrabold tracking-[-0.02em]">
          {format(s.confirmTitle, { name: pending.displayName })}
        </h1>
        <p className="text-base">{s.confirmBody}</p>
      </header>
      <div className="flex flex-col gap-3">
        <form action={confirmSignIn}>
          <Button type="submit" variant="lineBrand" block>
            {s.confirmButton}
          </Button>
        </form>
        <form action={declineSignIn}>
          <Button type="submit" variant="ghost" block>
            {s.notMe}
          </Button>
        </form>
      </div>
    </main>
  );
}
