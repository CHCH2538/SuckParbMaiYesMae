"use client";

import { ChangePromptPayForm, type ChangePromptPayFormProps } from "../../../_components/change-promptpay-form";
import { readQrInBrowser } from "../../../_components/read-qr";

/** The change form with the on-device QR reader (a function can't be passed from the server page). */
export function ChangePromptPay(props: Omit<ChangePromptPayFormProps, "readQr">) {
  return <ChangePromptPayForm {...props} readQr={readQrInBrowser} />;
}
