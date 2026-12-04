"use client";

// SUC-48 the Money holder's receiving account, for the design system preview (dev only).
// The QR reader here is fake: pick what the next upload returns, then upload any picture.
import { useState, type ReactNode } from "react";
import { Button } from "@/components/tp";
import type { MaskedPromptPayId } from "@/domain/promptpay-id";
import type { FormAction } from "@/app/(app)/trips/[tripId]/collections/_components/types";
import { ChangePromptPayForm } from "@/app/(app)/trips/_components/change-promptpay-form";
import { emptyPromptPayEntry, type PromptPayEntry, type QrReadResult, type ReadQr } from "@/app/(app)/trips/_components/promptpay-entry";
import { PromptPayField } from "@/app/(app)/trips/_components/promptpay-field";
import { AccountChangedNotice, ReceivingAccountRow } from "@/app/(app)/trips/_components/receiving-account";

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// Example values only, not anyone's account.
const OUTCOMES: Record<string, QrReadResult> = {
  phone: { ok: true, payload: "example-phone-payload", id: { kind: "phone", value: "0812345678" }, hadAmount: false },
  "national-id": { ok: true, payload: "example-id-payload", id: { kind: "national-id", value: "1100700000012" }, hadAmount: false },
  ewallet: { ok: true, payload: "example-ewallet-payload", id: { kind: "ewallet", value: "140000000004321" }, hadAmount: false },
  "had-amount": { ok: true, payload: "example-amount-payload", id: { kind: "phone", value: "0812345678" }, hadAmount: true },
  "no-qr": { ok: false, reason: "no-qr" },
  "not-payment": { ok: false, reason: "not-payment" },
  "not-promptpay": { ok: false, reason: "not-promptpay" },
  damaged: { ok: false, reason: "damaged" },
};

const okAction: FormAction = async () => {
  await wait(1500);
  return { ok: true, data: undefined };
};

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

export function ReceivingAccountDemos() {
  const [outcome, setOutcome] = useState("phone");
  const readQr: ReadQr = async () => {
    await wait(900);
    return OUTCOMES[outcome]!;
  };
  const [entry, setEntry] = useState<PromptPayEntry>(emptyPromptPayEntry);

  return (
    <>
      <State label="fake reader: the next upload returns…">
        <div className="flex flex-wrap gap-2" role="group" aria-label="fake QR outcome">
          {Object.keys(OUTCOMES).map((key) => (
            <Button key={key} size="sm" variant={key === outcome ? "primary" : "secondary"} aria-pressed={key === outcome} onClick={() => setOutcome(key)}>
              {key}
            </Button>
          ))}
        </div>
      </State>

      <State label="Create trip, Money step: type, or upload own bank QR">
        <PromptPayField value={entry} onChange={setEntry} readQr={readQr} label="พร้อมเพย์ของคนถือเงิน" />
      </State>

      <State label="Members sheet / Trip settings: the Money holder's way in">
        <ReceivingAccountRow kind="phone" masked={"xxx-xxx-5678" as MaskedPromptPayId} href="#receiving-account" />
      </State>

      <State label="Change screen (Money holder only)">
        <ChangePromptPayForm
          tripId="t1"
          current={"xxx-xxx-5678" as MaskedPromptPayId}
          currentLast4="5678"
          action={okAction}
          readQr={readQr}
          cancelHref="#receiving-account"
        />
      </State>

      <State label="Pay screen (S09) and Collection screen, 7 days after a change">
        <AccountChangedNotice holderName="ต้น" changedOn="2026-12-05" />
      </State>
    </>
  );
}
