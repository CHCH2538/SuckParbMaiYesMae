"use client";

import { MyPromptPayForm, type MyPromptPayFormProps } from "../../../trips/_components/my-promptpay";
import { readQrInBrowser } from "../../../trips/_components/read-qr";

/** The form with the on-device QR reader (a function can't be passed from the server page). */
export function MyPromptPay(props: Omit<MyPromptPayFormProps, "readQr">) {
  return <MyPromptPayForm {...props} readQr={readQrInBrowser} />;
}
