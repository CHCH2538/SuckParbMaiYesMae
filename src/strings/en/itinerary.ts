// Itinerary (SUC-19): the day-by-day list, the add and edit sheet, the delete step.
// Thai terms: กำหนดการ (Itinerary, and one item in it), คนสร้างทริป (Trip creator), วันที่ 1 (the Trip's first day).
import type { Strings } from "@/strings";

export const itinerary = {
  title: "Itinerary",
  /** Short weekday names, Sunday first, as Date.getUTCDay() counts. */
  weekdays: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
  /** A Trip day's heading: "Day 1 · Sat 15 Jan". */
  day: "Day {number} · {weekday} {date}",
  /** An item whose date is no longer inside the Trip's dates (the dates changed after it was added). */
  offTrip: "{weekday} {date} · outside Trip dates",
  today: "Today",
  /** Under the screen title: "5 days · 12 items". */
  meta: "{days} {days|day|days} · {count} {count|item|items}",
  /** During the Trip, a link down to today's day. */
  jumpToday: "Go to today",
  /** A day with nothing on it. */
  emptyDay: "Nothing planned yet",
  /** For screen readers, in place of the dash on an item without a time. */
  noTime: "No time set",

  empty: {
    title: "No Itinerary yet",
    creator: "Add each day's plans. Everyone in the Trip sees them here.",
    member: "Once the Trip creator adds plans, you'll see them here.",
    addFirst: "Add the first item",
  },

  add: "Add to Itinerary",
  /** The small link on each day's heading; screen readers also hear the day. */
  addToDay: "Add",
  addToDayLabel: "Add to Itinerary on {day}",
  edit: "Edit {title}",
  map: "Open map",
  /** Read after the map button's words: the link leaves the app. */
  mapLabel: "Open map for {title} outside the app",

  reorder: {
    toggle: "Reorder",
    help: "Tap the arrows to move items. Items with a time sort by time on their own.",
    up: "Move {title} up",
    down: "Move {title} down",
    /** Announced after a move: "Moved Check-in · 2 of 3". */
    moved: "Moved {title} · {position} of {count}",
    failed: "Couldn't move it. Try again.",
  },

  /** One generic line for `failed`. */
  failed: "Couldn't save. Try again.",
  forbidden: "Only the Trip creator can edit the Itinerary.",

  form: {
    titleNew: "Add to Itinerary",
    titleEdit: "Edit Itinerary item",
    dateLabel: "Which day",
    timeLabel: "Time (optional)",
    timeHelp: "No time? It goes at the end of the day.",
    clearTime: "Clear time",
    titleLabel: "What",
    titlePlaceholder: "e.g. Breakfast at the hotel",
    noteLabel: "Details (optional)",
    notePlaceholder: "e.g. Meet in the lobby",
    mapLabel: "Map link (optional)",
    mapHelp: "Paste a link from your map app, starting with https://",
    footnote: "Everyone in the Trip sees this.",
    submitNew: "Add to Itinerary",
    submitEdit: "Save changes",
    saving: "Saving…",
    delete: "Delete this item",
    close: "Close",
    errorSummary: "Fix {count} {count|field|fields} to save",
    issues: {
      date: {
        required: "Pick a day",
        out_of_range: "Pick a day within the Trip",
      },
      time: {
        invalid: "Enter a time like 09:30",
      },
      title: {
        required: "Say what you'll do",
        too_long: "Too long. Keep it to 80 characters.",
      },
      note: {
        too_long: "Details are too long. Keep them to 300 characters.",
      },
      mapUrl: {
        invalid: "Use a link starting with https:// or http://",
        too_long: "Link is too long",
      },
      other: "Check this field again",
    },
  },

  delete: {
    title: "Delete “{title}”?",
    body: "No one in the Trip will see this item again. You can't undo this.",
    cancel: "Cancel",
    confirm: "Delete item",
    deleting: "Deleting…",
    failed: "Couldn't delete. Try again.",
    close: "Close",
  },
} as const satisfies Strings["itinerary"];
