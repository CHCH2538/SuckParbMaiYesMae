import Link from "next/link";
import { Lock } from "lucide-react";
import { buttonVariants, ResultState } from "@/components/tp";
import { freshSignInHref } from "@/server/auth/fresh-sign-in";
import { getStrings } from "@/strings";
import { LineSignInLink } from "../../(public)/sign-in/line-sign-in-link";

type Props = {
  /** Why this change needs it, in one line (signIn.fresh.<screen>). */
  body: string;
  /** This screen: LINE sends the person back here (same-site paths only, checked by freshSignInHref). */
  returnTo: string;
  /** Where "not now" goes: the screen this one was opened from. */
  cancelHref: string;
};

/**
 * SUC-48: in place of a form whose change needs a LINE sign-in in the last 10 minutes (fresh-sign-in.ts).
 * One way on: LINE, which always shows its sign-in screen here, then this same screen again.
 */
export function FreshSignInNeeded({ body, returnTo, cancelHref }: Props) {
  const s = getStrings().signIn.fresh;
  return (
    <ResultState
      icon={Lock}
      title={s.title}
      body={
        <>
          <span className="block">{body}</span>
          <span className="mt-1 block">{s.why}</span>
        </>
      }
      className="flex-1"
      action={
        <div className="flex w-full flex-col gap-3">
          <LineSignInLink href={freshSignInHref(returnTo)} label={s.button} busyLabel={s.going} />
          <Link href={cancelHref} className={buttonVariants({ variant: "ghost", block: true })}>
            {s.later}
          </Link>
        </div>
      }
    />
  );
}
