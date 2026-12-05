// The account page (S18, SUC-54, PDPA): the signed-in person's profile from LINE, their language, their
// PromptPay, a download of their own data, and deleting their account. Deleting never changes anyone's
// money: in every Trip the person becomes a Left member under a neutral name, their LINE ID, picture
// and PromptPay go, and the records the others rely on stay. A Trip creator or Money holder of a Trip
// that isn't Closed is told what to do first. Calm words: it's their right, not an alarm.
import type { Strings } from "@/strings";

export const account = {
  title: "Account",

  profile: {
    /** Under the LINE display name. */
    sub: "Signed in with LINE",
    note: "Change your name or picture in the LINE app",
  },

  language: "Language",

  /** The section over the My PromptPay row (the row's title is myPromptPay.row.title). */
  settlement: "Settlement",
  promptPaySub: "For getting paid at Settlement, in all your Trips",

  data: {
    title: "My data",
    lead: "One JSON file with your profile, the Trips you're in and the records you made.",
    download: "Download my data",
  },

  /** The quiet way in, at the foot of the page. The danger style waits for the confirm. */
  deleteLink: "Delete account",
  deleteHelp: "Removes your name, picture and PromptPay from Trip Puan. The money in your Trips stays.",

  /**
   * The name a deleted person shows under, in every Trip they were in (Members, Pool log, Settlement,
   * Change history). Dev uses this in place of their name.
   */
  formerMember: "Former member",

  /** A Trip that isn't Closed still needs this person: what to do first, per Trip. */
  blocked: {
    title: "Can't delete your account yet",
    lead: "A Trip that isn't Closed needs its Trip creator and Money holder. Sort these out first, then come back.",
    /** No handover of the Trip creator exists: closing the Trip is the way. */
    creator: "You're the Trip creator · Close the Trip first",
    /** Only the Trip creator closes a Trip. */
    holder: "You're the Money holder · Ask the Trip creator to close it",
    both: "You're the Trip creator and Money holder · Close the Trip first",
    /** Not "Close": it would read as "close the Trip". */
    ok: "OK",
  },

  confirm: {
    title: "Delete your account for good?",
    lead: "You can't undo this. Here's what happens:",
    money: "Money and records in every Trip stay. No one else's Balance changes.",
    left: "You become a Left member in every Trip, shown as “{name}”",
    removed: "Your LINE ID, profile picture and PromptPay are removed",
    signOut: "You're signed out right away",
    keepFirst: "Want a copy? Cancel, then download your data first.",
    /** Typed to confirm. Either language's phrase is accepted (matchesDeletePhrase). */
    phrase: "delete my account",
    /** The quotes are part of the label; the phrase is typed without them. */
    field: "Type “{phrase}” to confirm",
    fieldHelp: "You can delete once it matches",
    mismatch: "That doesn't match yet",
    submit: "Delete account",
    pending: "Deleting…",
    cancel: "Cancel",
    failed: "Couldn't delete your account. Try again.",
    /** The server found a blocking Trip after the sheet opened. */
    blockedLate: "A Trip still needs you. Close this and open it again to see what to do first.",
  },

  /** After the delete: signed out, the whole screen. */
  deleted: {
    title: "Account deleted",
    body: "The Trips you were in keep their records for the other Members.",
    action: "Go to sign in",
  },
} as const satisfies Strings["account"];
