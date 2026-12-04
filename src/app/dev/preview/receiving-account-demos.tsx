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
import { MyPromptPayForm, MyPromptPayRow, type MyPromptPayCurrent } from "@/app/(app)/trips/_components/my-promptpay";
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

const sameAction: FormAction = async () => {
  await wait(900);
  return { ok: false, error: "invalid", issues: [{ path: "promptPayId", code: "same" }] };
};

const failedAction: FormAction = async () => {
  await wait(900);
  return { ok: false, error: "failed" };
};

// Example value only.
const MINE: MyPromptPayCurrent = { kind: "phone", masked: "xxx-xxx-4321" as MaskedPromptPayId, last4: "4321" };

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

/** SUC-38: a Member's own PromptPay for the Settlement. Same fake reader as the Money holder's. */
export function MyPromptPayDemos() {
  const [outcome, setOutcome] = useState("phone");
  const readQr: ReadQr = async () => {
    await wait(900);
    return OUTCOMES[outcome]!;
  };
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

      <State label="the way in (S16, Settlement, S18): nothing on file / on file">
        <MyPromptPayRow current={null} href="#my-promptpay" />
        <MyPromptPayRow current={MINE} href="#my-promptpay" className="mt-3" />
      </State>

      <div id="my-promptpay-empty">
        <State label="screen, nothing on file: who sees it, then the field (save goes straight in)">
          <MyPromptPayForm current={null} saveAction={okAction} readQr={readQr} cancelHref="#my-promptpay" />
        </State>
      </div>

      <div id="my-promptpay-set">
        <State label="screen, on file: เปลี่ยน opens the field and a sheet; ลบ opens a sheet">
          <MyPromptPayForm current={MINE} saveAction={okAction} removeAction={okAction} readQr={readQr} cancelHref="#my-promptpay" />
        </State>
      </div>

      <State label="server says it's the same account (type any other valid number, press เปลี่ยนบัญชี)">
        <MyPromptPayForm current={MINE} saveAction={sameAction} removeAction={failedAction} readQr={readQr} cancelHref="#my-promptpay" />
      </State>
    </>
  );
}
