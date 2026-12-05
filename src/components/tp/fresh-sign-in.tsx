import Link from "next/link";
import { useId } from "react";
import { ShieldCheck } from "lucide-react";
import { cn } from "@/lib/utils";
import { getStrings } from "@/strings/thai";
import { Banner } from "./banner";
import { buttonVariants } from "./button-variants";
import { Icon } from "./icon";
import { LineSignInLink } from "./line-sign-in-link";

/**
 * The risky step behind the gate: changing a Trip's receiving account or my own PromptPay (SUC-48), or
 * deleting my account (SUC-54).
 */
export type FreshSignInReason = "promptpay" | "myPromptPay" | "deleteAccount";

export type FreshSignInProps = {
  reason: FreshSignInReason;
  /**
   * Dev's `/auth/line/start` URL with `returnTo` already set to this same screen (path and query, e.g.
   * `/trips/abc/promptpay?from=settings`). This component never builds URLs.
   */
  startUrl: string;
  /** Where Cancel goes: the screen the person came from. */
  cancelHref: string;
  /**
   * Back from LINE without a sign-in. `cancelled`: they backed out (information, sun). `failed`: LINE or
   * the callback failed (an error, tomato). The button stays, so they can try again.
   */
  error?: "cancelled" | "failed";
  /**
   * SUC-59 safety net: the last forced LINE login came back without a password or QR (dev decides, from
   * the callback's verified result). A banner says why. With `openInPhoneBrowserUrl` (inside the LINE
   * app) the LINE button is replaced by ONE link that opens this screen in the phone's browser, so the
   * person never loops through LINE's auto login; with null, the LINE button stays.
   */
  notProven?: { openInPhoneBrowserUrl: string | null };
  className?: string;
};

/**
 * Shown in place of the form when the last LINE sign-in is older than 10 minutes (SUC-48 PM decision):
 * why it is asked, the official LINE button, "you come back to this screen", and Cancel.
 *
 * Dev's contract: render `FreshSignIn` when the step needs a fresh sign-in and the session's sign-in is
 * older than 10 minutes, else the form (with `FreshSignInDone` on top right after returning). The server
 * checks the 10 minutes again on submit: this screen is a courtesy, not the guard.
 */
export function FreshSignIn({ reason, startUrl, cancelHref, error, notProven, className }: FreshSignInProps) {
  const t = getStrings().reauth;
  const titleId = useId();
  const noteId = useId();
  const phoneBrowserUrl = notProven?.openInPhoneBrowserUrl;
  return (
    <section aria-labelledby={titleId} className={cn("flex flex-1 flex-col pb-6", className)}>
      {notProven ? (
        <Banner
          variant="info"
          live="status"
          title={t.notProven.title}
          body={phoneBrowserUrl ? t.notProven.inLine : t.notProven.outside}
          className="mt-3"
        />
      ) : null}
      {error === "cancelled" ? (
        <Banner variant="info" live="status" title={t.cancelled.title} body={t.cancelled.body} className="mt-3" />
      ) : null}
      {error === "failed" ? <Banner live="alert" title={t.failed.title} body={t.failed.body} className="mt-3" /> : null}

      <div className="flex flex-col items-center gap-1.5 px-2 pt-9 text-center">
        {/* A round outline plate on a square sun: the shape mix of ResultState, turned around. */}
        <span aria-hidden="true" className="relative block h-[92px] w-[104px]">
          <i className="absolute top-0 right-0 size-11 bg-sun" />
          <b className="absolute bottom-0 left-2 grid size-[76px] place-items-center rounded-full border-2 border-ink bg-surface">
            <Icon icon={ShieldCheck} size={34} strokeWidth={2.5} />
          </b>
        </span>
        <h2 id={titleId} className="m-0 mt-2.5 text-[22px] leading-[1.3] font-bold text-balance">
          {t.title}
        </h2>
        <p className="m-0 max-w-[32ch] text-body text-pretty">{t.reason[reason]}</p>
      </div>

      <div className="mt-auto grid gap-3 pt-space-6">
        {phoneBrowserUrl ? (
          <a href={phoneBrowserUrl} className={buttonVariants({ variant: "primary", block: true })}>
            {t.notProven.openInBrowser}
          </a>
        ) : (
          <>
            <LineSignInLink href={startUrl} label={t.button} busyLabel={t.busy} describedBy={noteId} />
            <p id={noteId} className="m-0 text-center text-small text-ink-muted">
              {t.comeBack}
            </p>
          </>
        )}
        <Link href={cancelHref} className={buttonVariants({ variant: "secondary", block: true })}>
          {t.cancel}
        </Link>
      </div>
    </section>
  );
}

export type FreshSignInDoneProps = {
  reason: FreshSignInReason;
  className?: string;
};

/**
 * Back from LINE, signed in: a short banner at the top of the form saying the step is open for 10
 * minutes. Show it once, on the return (dev decides, e.g. from a `reauth=done` flag it sets).
 */
export function FreshSignInDone({ reason, className }: FreshSignInDoneProps) {
  const t = getStrings().reauth;
  return <Banner variant="info" live="status" icon={ShieldCheck} title={t.done[reason]} className={cn("mt-3", className)} />;
}
