// A fresh LINE sign-in before a risky step (SUC-48 change the receiving account; SUC-54 delete my account).
// Shown when the last sign-in is older than 10 minutes; LINE brings the person back to the same screen.
import type { Strings } from "@/strings";

export const reauth = {
  title: "Confirm it's you first",
  /** Why, per step. One short line each. */
  reason: {
    promptpay: "Every Member pays into this account, so sign in with LINE again before you change it.",
    /** /account/promptpay: the person's own PromptPay, paid into at the Settlement. */
    myPromptPay: "Friends pay you on this PromptPay at the Settlement, so sign in with LINE again before you change it.",
    deleteAccount: "Deleting your account can't be undone, so sign in with LINE again first.",
  },
  button: "Sign in with LINE again",
  busy: "Opening LINE…",
  comeBack: "You'll come back to this screen after.",
  cancel: "Cancel",
  /** Back from LINE without a sign-in: they backed out (information), or LINE failed (an error). */
  cancelled: { title: "Not confirmed yet", body: "Tap the button below to sign in again." },
  failed: { title: "Not confirmed yet", body: "Couldn't sign in with LINE. Try again." },
  /**
   * SUC-59: back from LINE signed in, but LINE didn't ask for a password or QR (auto login, typically
   * inside the LINE app). Inside LINE: open this screen in the phone's browser. Elsewhere: sign in again.
   */
  notProven: {
    title: "LINE needs to ask for your password first",
    inLine: "Open this page in your phone's browser to continue. LINE will ask for your password or a QR code there.",
    outside: "LINE didn't ask for your password or a QR code. Tap the button below to sign in again.",
    openInBrowser: "Open in your phone's browser",
  },
  /** Back from LINE, signed in: the banner over the form. */
  done: {
    promptpay: "Confirmed. You can change it in the next 10 minutes.",
    myPromptPay: "Confirmed. You can change it in the next 10 minutes.",
    deleteAccount: "Confirmed. You can delete your account in the next 10 minutes.",
  },
} as const satisfies Strings["reauth"];
