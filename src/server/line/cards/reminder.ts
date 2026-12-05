import "server-only";
import { formatBaht, type Satang } from "@/domain/money";
import { formatDate } from "@/domain/dates";
import { resolveTripColors, type TripColors } from "@/domain/trip-theme";
import { format } from "@/strings";
import type { LineMessage } from "../client";
import type { Locale } from "@/strings/locale";
import { botLocale, botStrings, inLanguage } from "../reply-language";

/**
 * C3 payment reminder (SUC-37, docs/design/ui-v1.html cardDef('C3')): the bot pushes it into the Trip's
 * linked LINE group 3 days and 1 day before a Collection's due date, while someone is unpaid.
 * Built like messages.ts and share-cards.ts: fixed hex colours (LINE draws Flex on white in dark mode
 * too), the Trip's colours in the head, sizes in px, nothing under 13px, status always in words.
 *
 * Group rules (SUC-16 security review): no Balance and no one Member's amount. The amount per person
 * shows only when every Member owes the same. Unpaid Members are listed by name as plain text, with no
 * red label and no @mention, so a Name-only Member is named the same way as everyone else and no LINE
 * user ID is ever in the message.
 */

type Flex = Record<string, unknown>;

const C = { navy: "#0A0F2C", muted: "#4A4F66", rule: "#E6E1D6" };

/** Names shown before "และอีก N คน". A list of one more than this shows whole: the tail would be as long. */
export const REMINDER_MAX_NAMES = 8;
/** LINE display names are at most 20 characters; longer app names are cut to this many with "…". */
export const REMINDER_NAME_MAX = 20;

const filler = (): Flex => ({ type: "filler" });
const text = (value: string, o: Flex = {}): Flex => ({ type: "text", text: value, size: "14px", color: C.navy, wrap: true, ...o });
const vbox = (contents: Flex[], o: Flex = {}): Flex => ({ type: "box", layout: "vertical", contents, ...o });
const hbox = (contents: Flex[], o: Flex = {}): Flex => ({ type: "box", layout: "horizontal", contents, ...o });
const sep = (margin: string): Flex => ({ type: "separator", margin, color: C.rule });
/** The one cut-off accent disc in the head's corner. */
const disc = (d: number, off: number, color: string): Flex =>
  vbox([filler()], {
    position: "absolute",
    width: `${d}px`,
    height: `${d}px`,
    cornerRadius: `${d / 2}px`,
    backgroundColor: color,
    offsetTop: `${off}px`,
    offsetEnd: `${off}px`,
  });
const button = (label: string, uri: string): Flex => ({
  type: "button",
  style: "primary",
  color: C.navy,
  height: "md",
  action: { type: "uri", label, uri },
});
/** Paid share: navy on a #E6E1D6 track, as the bot's status card (bot-replies-v1 `bar`). The words carry the count. */
const bar = (paid: number, of: number): Flex => {
  const pct = of > 0 ? (paid / of) * 100 : 0;
  return vbox(
    pct > 0 ? [vbox([filler()], { width: `${Math.max(2, Math.min(100, Math.round(pct)))}%`, height: "10px", backgroundColor: C.navy, cornerRadius: "5px" })] : [filler()],
    { height: "10px", backgroundColor: C.rule, cornerRadius: "5px", margin: "12px" },
  );
};
/** Thai wraps between any two words: keep each name, and "และอีก N คน", whole on one line. */
const NBSP = "\u00A0";
const noBreak = (value: string) => value.replace(/ /g, NBSP);

const graphemes = new Intl.Segmenter("th", { granularity: "grapheme" });
/** Cuts by grapheme, so a Thai vowel or tone mark never loses its consonant. */
function shortName(name: string): string {
  const parts = [...graphemes.segment(name.trim())].map((s) => s.segment);
  return parts.length > REMINDER_NAME_MAX ? `${parts.slice(0, REMINDER_NAME_MAX - 1).join("")}…` : parts.join("");
}

/** The names shown, and how many more are left out: "กาย, นุ่น, …" and 6 for a long list. */
function nameList(names: string[]): { list: string; rest: number } {
  const shown = names.length > REMINDER_MAX_NAMES + 1 ? names.slice(0, REMINDER_MAX_NAMES) : names;
  return { list: shown.map((n) => noBreak(shortName(n))).join(", "), rest: names.length - shown.length };
}

/** The names in navy, then "และอีก N คน" in muted so a count never reads as one more name. */
function namesText(names: { list: string; rest: number }, more: string): Flex {
  const o = { size: "15px", margin: "4px" };
  if (!names.rest) return text(names.list, o);
  return {
    ...text(`${names.list} ${more}`, o),
    contents: [
      { type: "span", text: names.list },
      { type: "span", text: ` ${more}`, color: C.muted },
    ],
  };
}

function head(tripName: string, title: string, colors: TripColors): Flex {
  return vbox(
    [
      disc(84, -24, colors.ac),
      text(format(botStrings().bot.kicker, { name: tripName }), { size: "13px", color: colors.fg, wrap: false }),
      text(title, { size: "17px", weight: "bold", color: colors.fg, margin: "2px" }),
    ],
    { backgroundColor: colors.bg, paddingAll: "16px" },
  );
}

export type CollectionReminderInput = {
  tripName: string;
  /** The Trip's stored colour key ("mint", "mix-200-sod"); unknown keys draw tomato. */
  themeKey: string;
  collectionNumber: number;
  /** Shown above the lead when it is a custom name, not "เก็บเงินรอบที่ 1" (as on C2). */
  collectionName?: string;
  /** Whole days from today (Bangkok) to the due date, computed by the server: 3 and 1 are sent. */
  daysLeft: number;
  /** "YYYY-MM-DD". */
  dueDate: string;
  /** Only when every Member owes the same amount. Leave it out when amounts differ: the card then says so. */
  perMemberSatang?: Satang;
  /** Members who owe on this Collection (exempt Members left out), and how many of them have paid. */
  paidCount: number;
  memberCount: number;
  /** Unpaid Members in Trip order. Names only: never a LINE user ID. Empty names nobody (SUC-55: one Member owing). */
  unpaid: ReadonlyArray<{ displayName: string }>;
  /** Opens S09 Pay. */
  payUrl: string;
};

function title(daysLeft: number): string {
  const t = botStrings().botReminder;
  if (!Number.isInteger(daysLeft) || daysLeft < 0) throw new RangeError(`daysLeft is a whole number of days, 0 or more; got ${daysLeft}`);
  if (daysLeft === 0) return t.titleToday;
  if (daysLeft === 1) return t.titleTomorrow;
  return format(t.titleDays, { days: daysLeft });
}

/** C3 "Payment reminder": days left, the paid count with a bar, who is still unpaid, the amount; one Pay button. */
// SUC-30: groups are Thai; a per-Trip group language would pass its own `locale`.
export function collectionReminderCard(input: CollectionReminderInput, locale: Locale = "th"): LineMessage {
  return inLanguage(locale, () => reminderCard(input));
}

function reminderCard(input: CollectionReminderInput): LineMessage {
  const t = botStrings().botReminder;
  const heading = title(input.daysLeft);
  const date = formatDate(input.dueDate, botLocale());
  const collection = format(botStrings().collections.defaultName, { number: input.collectionNumber });
  const customName = input.collectionName?.trim();
  const isCustomName = customName !== undefined && customName !== "" && customName !== collection;
  const paid = format(t.paidCount, { paid: input.paidCount, count: input.memberCount });
  const names = nameList(input.unpaid.map((m) => m.displayName));
  const more = noBreak(format(t.more, { count: names.rest }));
  const namesLine = names.rest ? `${names.list} ${more}` : names.list;
  const perMember = input.perMemberSatang;

  const altValues = { trip: input.tripName, title: heading, collection, date, paid, names: namesLine.replaceAll(NBSP, " ") };
  const altText =
    perMember !== undefined
      ? format(t.altPerMember, { ...altValues, amount: formatBaht(perMember) })
      : input.unpaid.length
        ? format(t.alt, altValues)
        : format(t.altNoNames, altValues);

  const body: Flex[] = [
    ...(isCustomName ? [text(customName, { size: "15px", weight: "bold" })] : []),
    text(format(t.lead, { collection, date }), { size: "13px", color: C.muted, ...(isCustomName ? { margin: "2px" } : {}) }),
    bar(input.paidCount, input.memberCount),
    text(paid, { weight: "bold", margin: "6px" }),
    ...(input.unpaid.length
      ? [
          sep("14px"),
          text(format(t.unpaid, { count: input.unpaid.length }), { size: "13px", color: C.muted, margin: "12px" }),
          namesText(names, more),
        ]
      : []),
    sep("14px"),
    perMember === undefined
      ? text(t.perMemberVaries, { size: "13px", color: C.muted, margin: "12px" })
      : hbox(
          [text(t.perMember, { color: C.muted, flex: 0, wrap: false }), text(formatBaht(perMember), { size: "17px", weight: "bold", align: "end", wrap: false })],
          { spacing: "md", alignItems: "center", margin: "12px" },
        ),
  ];

  return {
    type: "flex",
    // Messaging API limit.
    altText: altText.slice(0, 400),
    contents: {
      type: "bubble",
      size: "kilo",
      header: head(input.tripName, heading, resolveTripColors(input.themeKey)),
      body: vbox(body, { paddingAll: "16px", paddingBottom: "8px" }),
      footer: vbox([button(t.pay, input.payUrl)], { paddingAll: "16px", paddingTop: "4px" }),
    },
  };
}
