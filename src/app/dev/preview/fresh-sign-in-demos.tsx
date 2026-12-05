"use client";

// SUC-48 fresh LINE sign-in before changing the receiving account (and SUC-54 deleting my account),
// for the design system preview (dev only). The LINE links point back at this block: nothing signs in.
import type { ReactNode } from "react";
import { FreshSignIn, FreshSignInDone } from "@/components/tp";
import type { MaskedPromptPayId } from "@/domain/promptpay-id";
import type { FormAction } from "@/app/(app)/trips/[tripId]/collections/_components/types";
import { ChangePromptPayForm } from "@/app/(app)/trips/_components/change-promptpay-form";
import type { ReadQr } from "@/app/(app)/trips/_components/promptpay-entry";

const START = "#fresh-sign-in";
const CANCEL = "#fresh-sign-in";

const okAction: FormAction = async () => ({ ok: true, data: undefined });
const noQr: ReadQr = async () => ({ ok: false, reason: "no-qr" });

function State({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="mt-6">
      <p className="m-0 mb-2 text-small text-ink-muted" lang="en">
        {label}
      </p>
      {children}
    </div>
  );
}

/** A phone-height screen body, so the buttons sit at the bottom as they do under the TopBar. */
function Screen({ children }: { children: ReactNode }) {
  return <div className="flex min-h-[600px] flex-col border-2 border-ink px-4">{children}</div>;
}

export function FreshSignInDemos() {
  return (
    <>
      <State label="change the receiving account, last sign-in older than 10 minutes: shown in place of the form">
        <Screen>
          <FreshSignIn reason="promptpay" startUrl={START} cancelHref={CANCEL} />
        </Screen>
      </State>

      <State label="back from LINE, backed out (error=cancelled): information, button stays">
        <Screen>
          <FreshSignIn reason="promptpay" startUrl={START} cancelHref={CANCEL} error="cancelled" />
        </Screen>
      </State>

      <State label="back from LINE, failed (error=failed): alert, button stays">
        <Screen>
          <FreshSignIn reason="promptpay" startUrl={START} cancelHref={CANCEL} error="failed" />
        </Screen>
      </State>

      <State label="SUC-59 back from LINE inside the LINE app, no password or QR asked (notProven): one link to the phone's browser, no LINE button">
        <Screen>
          <FreshSignIn reason="promptpay" startUrl={START} cancelHref={CANCEL} notProven={{ openInPhoneBrowserUrl: START }} />
        </Screen>
      </State>

      <State label="SUC-59 the same outside the LINE app (notProven, no phone-browser link): message, LINE button stays">
        <Screen>
          <FreshSignIn reason="promptpay" startUrl={START} cancelHref={CANCEL} notProven={{ openInPhoneBrowserUrl: null }} />
        </Screen>
      </State>

      <State label="back from LINE, signed in: the banner over the change form, once">
        <Screen>
          <FreshSignInDone reason="promptpay" />
          <ChangePromptPayForm
            tripId="t1"
            current={"xxx-xxx-5678" as MaskedPromptPayId}
            currentLast4="5678"
            action={okAction}
            readQr={noQr}
            cancelHref={CANCEL}
          />
        </Screen>
      </State>

      <State label="SUC-54 delete my account, same gate">
        <Screen>
          <FreshSignIn reason="deleteAccount" startUrl={START} cancelHref={CANCEL} />
        </Screen>
      </State>

      <State label="SUC-54 back from LINE, signed in">
        <FreshSignInDone reason="deleteAccount" />
      </State>
    </>
  );
}
