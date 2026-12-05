/**
 * Share cards (SUC-42): LINE Flex messages a person sends into a group with LIFF shareTargetPicker,
 * as their own message (ui-v1 C1, C2). Built like the bot's Flex in docs/design/bot-replies-v1.html:
 * fixed hex colours (LINE draws Flex on white, dark mode too), sizes in px, nothing under 13px.
 * Owner rule: a share card never shows a Balance or a Settlement transfer amount, so no input here
 * carries one. Pure: no react, next or server imports.
 */
import { format, getStrings } from "@/strings";
import { groupMayShowPerPersonAmount } from "./group-disclosure";
import { bahtParts, formatBaht, type Satang } from "./money";
import { formatThaiDate, formatThaiDateRange } from "./thai-date";
import { resolveTripColors, type TripColors } from "./trip-theme";

type Flex = Record<string, unknown>;

/** A message for shareTargetPicker: a Flex card, or plain text. */
export type ShareMessage = { type: "flex"; altText: string; contents: Flex } | { type: "text"; text: string };
export type FlexShareMessage = Extract<ShareMessage, { type: "flex" }>;

const C = { navy: "#0A0F2C", muted: "#4A4F66", rule: "#E6E1D6" };

const filler = (): Flex => ({ type: "filler" });
const text = (value: string, o: Flex = {}): Flex => ({ type: "text", text: value, size: "14px", color: C.navy, wrap: true, ...o });
const vbox = (contents: Flex[], o: Flex = {}): Flex => ({ type: "box", layout: "vertical", contents, ...o });
const hbox = (contents: Flex[], o: Flex = {}): Flex => ({ type: "box", layout: "horizontal", contents, ...o });
const sep = (): Flex => ({ type: "separator", margin: "8px", color: C.rule });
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
/** Key on the left in muted, value bold on the right; rows split by a rule. */
const kvList = (rows: Array<[string, string]>, firstMargin?: string): Flex[] =>
  rows.flatMap(([k, v], i) => {
    const margin = i ? "8px" : firstMargin;
    return [
      ...(i ? [sep()] : []),
      hbox([text(k, { color: C.muted, flex: 0, wrap: false }), text(v, { weight: "bold", align: "end" })], {
        spacing: "md",
        ...(margin ? { margin } : {}),
      }),
    ];
  });
/** The big amount: ฿ smaller, as a span. */
const bigAmount = (satang: Satang): Flex => {
  const { digits } = bahtParts(satang);
  return {
    type: "text",
    contents: [
      { type: "span", text: "฿", size: "20px" },
      { type: "span", text: digits, size: "36px" },
    ],
    size: "36px",
    weight: "bold",
    color: C.navy,
    wrap: false,
  };
};

function head(tripName: string, title: string, colors: TripColors): Flex {
  return vbox(
    [
      disc(84, -24, colors.ac),
      text(format(getStrings().tp.chatKicker, { trip: tripName }), { size: "13px", color: colors.fg, wrap: false }),
      text(title, { size: "17px", weight: "bold", color: colors.fg, margin: "2px" }),
    ],
    { backgroundColor: colors.bg, paddingAll: "16px" },
  );
}

function card(altText: string, parts: { header: Flex; body: Flex[]; footer: Flex }): FlexShareMessage {
  return {
    type: "flex",
    // Messaging API limit.
    altText: altText.slice(0, 400),
    contents: {
      type: "bubble",
      size: "kilo",
      header: parts.header,
      body: vbox(parts.body, { paddingAll: "16px", paddingBottom: "8px" }),
      footer: vbox([parts.footer], { paddingAll: "16px", paddingTop: "4px" }),
    },
  };
}

export type CollectionStartedCardInput = {
  tripName: string;
  /** The Trip's stored colour key ("mint", "mix-200-sod"); unknown keys draw tomato. */
  themeKey: string;
  collectionNumber: number;
  /** Shown under the news when it is a custom name, not "เก็บเงินรอบที่ 1". */
  collectionName?: string;
  /** Only when every Member pays the same amount: the big number. */
  perMemberSatang?: Satang;
  /** The Collection's total, from every Member who owes. */
  totalSatang: Satang;
  memberCount: number;
  /** "YYYY-MM-DD". */
  dueDate: string;
  /** Opens S09 Pay. */
  payUrl: string;
};

/** C2 "Collection started": the news, the amount per person, the due date, the total; one Pay button. */
export function collectionStartedCard(input: CollectionStartedCardInput): FlexShareMessage {
  const t = getStrings().share.collectionStarted;
  const title = format(t.title, { number: input.collectionNumber });
  const date = formatThaiDate(input.dueDate);
  // SUC-55 (H1): with one Member owing, any amount on the card is theirs, so it shows none.
  const mayShow = groupMayShowPerPersonAmount(input.memberCount);
  const perMember = mayShow ? input.perMemberSatang : undefined;
  const isCustomName =
    input.collectionName !== undefined &&
    input.collectionName !== format(getStrings().collections.defaultName, { number: input.collectionNumber });

  const altText =
    perMember === undefined
      ? format(t.alt, { trip: input.tripName, title, date })
      : format(t.altPerMember, { trip: input.tripName, title, amount: formatBaht(perMember), date });

  const body: Flex[] = [
    ...(isCustomName ? [text(input.collectionName!, { size: "15px", weight: "bold" })] : []),
    ...(perMember === undefined
      ? [text(t.perMemberVaries, { size: "13px", color: C.muted, ...(isCustomName ? { margin: "8px" } : {}) })]
      : [
          { ...bigAmount(perMember), ...(isCustomName ? { margin: "8px" } : {}) },
          text(t.perMember, { size: "13px", color: C.muted }),
        ]),
    ...kvList(
      [
        [t.due, date],
        ...(mayShow ? [[t.total, format(t.totalValue, { amount: formatBaht(input.totalSatang), count: input.memberCount })] satisfies [string, string]] : []),
      ],
      "12px",
    ),
  ];

  return card(altText, {
    header: head(input.tripName, title, resolveTripColors(input.themeKey)),
    body,
    footer: button(t.pay, input.payUrl),
  });
}

export type TripInviteCardInput = {
  tripName: string;
  themeKey: string;
  /** The person sharing: the card goes out as their message. */
  inviterName: string;
  destination: string;
  /** "YYYY-MM-DD". */
  startDate: string;
  endDate: string;
  /** The Invite link. */
  joinUrl: string;
};

/** C1 "Trip invite": who invites to which Trip, where and when; one Join button. Carries no money. */
export function tripInviteCard(input: TripInviteCardInput): FlexShareMessage {
  const t = getStrings().share.invite;
  return card(format(t.alt, { name: input.inviterName, trip: input.tripName }), {
    header: head(input.tripName, format(t.title, { name: input.inviterName }), resolveTripColors(input.themeKey)),
    body: kvList(
      [
        [t.route, input.destination],
        [t.dates, formatThaiDateRange(input.startDate, input.endDate)],
      ],
    ),
    footer: button(t.join, input.joinUrl),
  });
}
