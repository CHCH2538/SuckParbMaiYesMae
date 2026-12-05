// Archive and delete a Trip (SUC-46). Only the Trip creator archives, brings back or deletes a Trip.
// Archived Trip: read-only for every Member, and the bot stays silent about it, until the Trip
// creator brings it back. Delete is the one destructive action in the app: calm words, real numbers,
// never one Member's Balance. Toasts carry no Trip name (the toast text rides in the URL).
import type { Strings } from "@/strings";

export const tripLifecycle = {
  settings: {
    title: "Archive or delete Trip",
    archive: "Archive Trip",
    archiveHelp: "Everyone can still view it, but nothing can be changed. Bring it back any time.",
    unarchive: "Bring Trip back",
    unarchiveHelp: "Everyone can add and edit again. The bot replies in the group again.",
    unarchivePending: "Bringing back…",
    unarchiveFailed: "Couldn't bring the Trip back. Try again.",
    delete: "Delete Trip",
    deleteHelp: "Deleted for good. All of this Trip's data will be gone.",
  },
  archive: {
    title: "Archive this Trip?",
    points: [
      "Everyone can still view the Trip, but can't add or change anything",
      "The bot stops reminders and won't take Slips for this Trip",
      "The Invite link stops working",
      "Bring the Trip back any time, with everything as it was",
    ],
    confirm: "Archive Trip",
    pending: "Archiving…",
    cancel: "Cancel",
    failed: "Couldn't archive the Trip. Try again.",
  },
  delete: {
    title: "Delete this Trip for good?",
    lead: "You can't undo this. What will be gone:",
    members: "{count} {count|Member|Members} will leave this Trip (everyone's account stays)",
    pool: "The whole Pool log, with {amount} in it now",
    records: "Collections, Slips, expenses and Change history",
    openBalance: "Some Balances aren't ฿0 yet. Once deleted, there's no record of who owes whom or how much.",
    evenBalance: "Everyone's Balance is ฿0",
    lineGroup: "The LINE group link. The bot won't reply about this Trip again.",
    offerTitle: "There are money records. Archive the Trip instead?",
    offerBody: "Everyone can still see the records, and you can bring it back any time.",
    offerAction: "Archive instead",
    /** The quotes are part of the label; the Trip name is typed without them. */
    field: "Type the Trip name “{name}” to confirm",
    fieldHelp: "The delete button works once the name matches.",
    mismatch: "That doesn't match the Trip name yet.",
    confirm: "Delete Trip for good",
    pending: "Deleting…",
    cancel: "Cancel",
    failed: "Couldn't delete. Try again.",
  },
  forbidden: "Only the Trip creator can do this.",
  toast: {
    archived: "Trip archived",
    unarchived: "Trip brought back",
    deleted: "Trip deleted",
  },
  archived: {
    /** The pill on the Trip home hero and on the My Trips tile. */
    pill: "Archived",
    title: "This Trip is Archived",
    bodyMember: "The Trip creator archived this Trip. View only.",
    bodyCreator: "View only. Bring it back to add or edit again.",
    /** My Trips group heading, the last group. */
    group: "Archived",
  },
  deleted: {
    title: "This Trip is gone",
    body: "The Trip creator deleted this Trip, so there's nothing to see.",
    action: "Go to My Trips",
  },
  /** Bot reply to a keyword or Slip in a group linked to an Archived Trip. No Trip name (bot rule 1). */
  bot: {
    archived: "This Trip is Archived. The bot won't send reminders or take Slips for it. See the records in the app.",
  },
  /** The invite link of an Archived Trip refuses like a Closed Trip's (members.join.closed*). */
  join: {
    archivedTitle: "This Trip is Archived",
    archivedBody: "The Trip creator archived this Trip, so you can't join.",
  },
} as const satisfies Strings["tripLifecycle"];
