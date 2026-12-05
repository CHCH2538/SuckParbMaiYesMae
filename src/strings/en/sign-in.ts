// Sign in with LINE (SUC-7). Look: S01 direction C "the gang", copy set C2 (owner pick, 5 Dec 2026).
// No place names or airport codes on this screen: it is not about any one Trip.
import type { Strings } from "@/strings";

export const signIn = {
  heading: "Sign in",
  tagline: "Trip money? We'll keep track.",
  /** The boarding pass (decorative). */
  passLabel: "Next Trip",
  passengerLabel: "Passenger",
  passengerValue: "You & friends",
  lineButton: "Sign in with LINE",
  retryButton: "Try again",
  signingIn: "Signing in…",
  privacy: "We only see your LINE name and profile picture.",
  cancelled: "Not signed in yet",
  cancelledHelp: "Tap the button below to try again.",
  failed: "Couldn't sign in",
  failedHelp: "Try again, or open the Trip from your group's LINE chat.",

  // "Continue as": LINE came back in a different browser from the one that started, so the person
  // checks it is their own LINE account before the session opens.
  confirmTitle: "Sign in as {name}?",
  confirmBody: "Check it's your LINE account. If it isn't, tap “Not me”.",
  confirmButton: "Yes, sign in",
  notMe: "Not me",

  // A fresh sign-in (SUC-48): changing where money is paid needs a LINE sign-in in the last 10 minutes.
  fresh: {
    title: "Confirm with LINE again",
    receivingAccount: "For safety, confirm it's you with LINE before you change the receiving account.",
    myPromptPay: "For safety, confirm it's you with LINE before you change your PromptPay.",
    holderAccept: "For safety, confirm it's you with LINE before you become the Money holder, then tap accept again.",
    why: "So nobody who picks up your phone can change the account friends pay into.",
    button: "Confirm with LINE",
    going: "Opening LINE…",
    later: "Not now",
  },
} as const satisfies Strings["signIn"];
