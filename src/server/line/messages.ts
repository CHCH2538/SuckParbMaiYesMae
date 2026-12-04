import "server-only";
import { mixKey, resolveTripColors, type TripColors } from "@/domain/trip-theme";
import { format, getStrings } from "@/strings";
import type { TripLook } from "../data/trips";
import type { LineMessage } from "./client";

/**
 * The bot's replies as Flex Messages, built like docs/design/bot-replies-v1.html (SUC-36) builds them:
 * E group link, F sign-in, G "app" and unknown message. Fixed hex colours (LINE draws Flex on white in
 * dark mode too), the system font, sizes in px, nothing under 13px, status always in words.
 * Group replies carry no money amounts (decided 4 Dec 2026).
 */

type Flex = Record<string, unknown>;

const C = { navy: "#0A0F2C", muted: "#4A4F66", rule: "#E6E1D6", white: "#FFFFFF", sun: "#FFD84D" };
const BRAND: TripColors = { bg: C.navy, fg: C.white, ac: C.sun, mg: C.white };

const t = () => getStrings().bot;
/** The words the bot answers today, in the order the design lists them. */
const keywords = () => Object.values(t().keywords);
/** [a, b, c, d, e] as [[a, b], [c, d], [e]]. */
const pairs = (items: string[]): string[][] => items.flatMap((item, i) => (i % 2 ? [] : [items.slice(i, i + 2)]));

// ---------------------------------------------------------------- parts (as in the design file)

const filler = (): Flex => ({ type: "filler" });
const text = (value: string, o: Flex = {}): Flex => ({ type: "text", text: value, size: "14px", color: C.navy, wrap: true, ...o });
const vbox = (contents: Flex[], o: Flex = {}): Flex => ({ type: "box", layout: "vertical", contents, ...o });
const hbox = (contents: Flex[], o: Flex = {}): Flex => ({ type: "box", layout: "horizontal", contents, ...o });
const sep = (margin = "8px"): Flex => ({ type: "separator", margin, color: C.rule });
const rule2 = (margin?: string): Flex => vbox([filler()], { height: "2px", backgroundColor: C.navy, ...(margin ? { margin } : {}) });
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
/** The quieter second button under a primary one, as in the money cards. */
const linkButton = (label: string, uri: string): Flex => ({
  type: "button",
  style: "link",
  color: C.navy,
  height: "sm",
  action: { type: "uri", label, uri },
});
const body = (contents: Flex[]): Flex => vbox(contents, { paddingAll: "16px", paddingBottom: "8px" });
const foot = (...contents: Flex[]): Flex => vbox(contents, { paddingAll: "16px", paddingTop: "4px" });
const bubble = (size: string, parts: Flex): Flex => ({ type: "bubble", size, ...parts });
/** altText is at most 400 characters (Messaging API limit). */
const flex = (altText: string, contents: Flex): LineMessage => ({ type: "flex", altText: altText.slice(0, 400), contents });
const messageAction = (word: string) => ({ type: "message", label: word, text: word });
/** Thai wraps between any two words: keep a Trip name in a title on one line. */
const noBreak = (name: string) => name.replace(/ /g, " ");

function head(title: string, colors: TripColors, kicker: string): Flex {
  return vbox(
    [
      disc(84, -24, colors.ac),
      text(kicker, { size: "13px", color: colors.fg, wrap: false }),
      text(title, { size: "17px", weight: "bold", color: colors.fg, margin: "2px" }),
    ],
    { backgroundColor: colors.bg, paddingAll: "16px" },
  );
}

/** A compact white card with a "!" badge: errors and one-line answers. */
function compact(title: string, lines: string[], footer?: Flex): Flex {
  const mark = vbox([text("!", { weight: "bold", color: C.white, align: "center", wrap: false })], {
    width: "24px",
    height: "24px",
    flex: 0,
    backgroundColor: C.navy,
    justifyContent: "center",
  });
  return bubble("kilo", {
    body: vbox(
      [
        hbox([...(footer ? [] : [mark]), text(title, { size: "16px", weight: "bold", gravity: "center" })], {
          spacing: "md",
          alignItems: "center",
        }),
        ...lines.map((line, i) => text(line, { size: i ? "13px" : "14px", color: i ? C.muted : C.navy, margin: i ? "4px" : "10px" })),
      ],
      { paddingAll: "16px", ...(footer ? { paddingBottom: "8px" } : {}) },
    ),
    ...(footer ? { footer: foot(footer) } : {}),
  });
}

/** The stored colour key the card builders take ("tomato", "mix-200-sod"). */
export function tripThemeKey(look: TripLook): string {
  const theme = look.theme;
  return theme.kind === "preset" ? theme.id : mixKey(theme.hue, theme.tone);
}

export function tripColors(look: TripLook): TripColors {
  return resolveTripColors(tripThemeKey(look));
}

// ---------------------------------------------------------------- E: group link

const step = (n: number, value: string): Flex =>
  hbox(
    [
      vbox([text(String(n), { size: "13px", weight: "bold", color: C.white, align: "center", wrap: false })], {
        width: "24px",
        height: "24px",
        flex: 0,
        backgroundColor: C.navy,
        cornerRadius: "12px",
        justifyContent: "center",
      }),
      text(value, { flex: 1 }),
    ],
    { spacing: "md", margin: "12px" },
  );

/**
 * E_join: the bot was added to a group. Most groups have no Trip yet, so "สร้างทริป" leads (SUC-47);
 * "เปิดแอป" is for a group whose Trip already exists and only needs linking. Neither link says which
 * group the button was pressed in: linking stays the one-time code.
 */
export function joinedMessage(links: { newTrip: string; trips: string }): LineMessage {
  const s = t().join;
  return flex(
    s.alt,
    bubble("kilo", {
      header: head(s.title, BRAND, t().brand),
      body: body([text(s.lead, { size: "15px", weight: "bold" }), step(1, s.create), step(2, s.link), step(3, s.step3)]),
      footer: foot(button(t().newTrip, links.newTrip), linkButton(t().openApp, links.trips)),
    }),
  );
}

const bullet = (value: string): Flex =>
  hbox([vbox([filler()], { width: "8px", height: "8px", flex: 0, backgroundColor: C.navy, offsetTop: "7px" }), text(value, { flex: 1 })], {
    spacing: "md",
    margin: "8px",
  });

const keywordChip = (word: string): Flex =>
  vbox([text(word, { weight: "bold", align: "center", wrap: false })], {
    flex: 1,
    height: "40px",
    justifyContent: "center",
    borderWidth: "2px",
    borderColor: C.navy,
    cornerRadius: "20px",
    action: messageAction(word),
  });

/** E_linked: the group is now linked to the Trip. Trip cover head: its colour, giant code and disc. */
export function linkedMessage(trip: { name: string; look: TripLook }, links: { trip: string }): LineMessage {
  const s = t().linked;
  const colors = tripColors(trip.look);
  return flex(
    format(s.alt, { name: trip.name, keywords: keywords().join(", ") }),
    bubble("mega", {
      header: vbox(
        [
          disc(110, -30, colors.ac),
          text(trip.look.code, {
            size: "76px",
            weight: "bold",
            color: colors.mg,
            wrap: false,
            position: "absolute",
            offsetStart: "12px",
            offsetBottom: "-16px",
          }),
          text(format(t().kicker, { name: trip.name }), { size: "13px", color: colors.fg, wrap: false }),
          text(format(s.title, { name: noBreak(trip.name) }), { size: "17px", weight: "bold", color: colors.fg, margin: "2px" }),
        ],
        { backgroundColor: colors.bg, paddingAll: "16px", paddingEnd: "84px", height: "156px" },
      ),
      body: body([
        text(s.lead, { weight: "bold" }),
        bullet(s.remind),
        bullet(s.slips),
        bullet(s.answer),
        rule2("20px"),
        hbox(
          [
            text(s.askTitle, { weight: "bold", flex: 0, wrap: false }),
            text(s.askHint, { size: "13px", color: C.muted, align: "end", gravity: "center", wrap: false }),
          ],
          { margin: "8px" },
        ),
        // Two chips a row, as the design's E_linked, so a long keyword never squeezes the others.
        ...pairs(keywords()).map((row, i) => hbox(row.map(keywordChip), { spacing: "md", margin: i ? "8px" : "10px" })),
      ]),
      footer: foot(button(t().openTrip, links.trip)),
    }),
  );
}

/** E_badcode: wrong, used or expired code. */
export function badCodeMessage(): LineMessage {
  const s = t().badCode;
  return flex(s.alt, compact(s.title, [s.body, s.next]));
}

/** E_taken: this group is linked to another Trip. Names that Trip: the group already sees it. */
export function takenMessage(tripName: string): LineMessage {
  const s = t().taken;
  return flex(format(s.alt, { name: tripName }), compact(s.title, [format(s.body, { name: tripName }), format(s.next, { name: tripName })]));
}

/** E_notcreator: someone other than the Trip creator typed the code. */
export function notCreatorMessage(tripName: string, minutesLeft: number): LineMessage {
  const s = t().notCreator;
  return flex(
    format(s.alt, { name: tripName }),
    compact(s.title, [format(s.body, { name: tripName }), format(s.minutesLeft, { minutes: minutesLeft })]),
  );
}

// ---------------------------------------------------------------- F: sign-in

/** F_signin: the sender never signed in, so the bot doesn't know who they are. */
export function signInMessage(signInUrl: string): LineMessage {
  const s = t().signIn;
  return flex(s.alt, compact(s.title, [s.body, s.next], button(s.button, signInUrl)));
}

// ---------------------------------------------------------------- G: app and unknown

const kv = (key: string, value: string, margin?: string): Flex =>
  hbox([text(key, { color: C.muted, flex: 0, wrap: false }), text(value, { weight: "bold", align: "end" })], {
    spacing: "md",
    ...(margin ? { margin } : {}),
  });

/** G_app: one Trip, opened in the app. No money in it, so it is safe in a group. */
export function appMessage(
  trip: { name: string; look: TripLook; dates: string; memberCount: number; moneyHolderName: string | null },
  links: { trip: string },
): LineMessage {
  const s = t().app;
  const count = format(s.memberCount, { count: trip.memberCount });
  const rows = [kv(s.dates, trip.dates), sep("8px"), kv(s.members, count, "8px")];
  if (trip.moneyHolderName) rows.push(sep("8px"), kv(s.moneyHolder, trip.moneyHolderName, "8px"));
  return flex(
    format(s.alt, { name: trip.name, dates: trip.dates, count: trip.memberCount }),
    bubble("kilo", {
      header: head(s.title, tripColors(trip.look), format(t().kicker, { name: trip.name })),
      body: body(rows),
      footer: foot(button(t().openTrip, links.trip)),
    }),
  );
}

/** G_trips: "app" in a 1:1 chat from someone with several Trips (or none). */
export function tripsMessage(
  trips: Array<{ name: string; look: TripLook; sub: string; url: string }>,
  links: { trips: string },
): LineMessage {
  const s = t().trips;
  const rows = trips.flatMap((trip, i) => [
    ...(i ? [sep("4px")] : []),
    hbox(
      [
        vbox([filler()], { width: "28px", height: "28px", flex: 0, backgroundColor: tripColors(trip.look).bg }),
        vbox(
          [text(trip.name, { size: "15px", weight: "bold", wrap: false }), text(trip.sub, { size: "13px", color: C.muted, wrap: false })],
          { flex: 1, paddingStart: "12px" },
        ),
      ],
      { alignItems: "center", paddingTop: "8px", paddingBottom: "8px", action: { type: "uri", label: trip.name.slice(0, 40), uri: trip.url } },
    ),
  ]);
  return flex(
    format(s.alt, { count: trips.length, names: trips.map((trip) => trip.name).join(", ") }),
    bubble("kilo", {
      header: head(s.title, BRAND, t().brand),
      body: body(rows.length ? rows : [text(s.none)]),
      footer: foot(button(s.all, links.trips)),
    }),
  );
}

/** G_unknown: any other text in a 1:1 chat. Lists the words the bot answers, as tappable rows. */
export function unknownMessage(links: { trips: string }): LineMessage {
  const s = t().unknown;
  const help = t().keywordHelp;
  const rows = (Object.keys(t().keywords) as Array<keyof typeof help>).flatMap((key, i) => {
    const word = t().keywords[key];
    return [
      ...(i ? [sep("0px")] : []),
      hbox(
        [
          text(word, { size: "15px", weight: "bold", flex: 0, wrap: false }),
          text(help[key], { size: "13px", color: C.muted, align: "end", gravity: "center" }),
        ],
        { spacing: "md", paddingTop: "10px", paddingBottom: "10px", action: messageAction(word) },
      ),
    ];
  });
  return flex(
    format(s.alt, { keywords: keywords().join(", ") }),
    bubble("mega", {
      body: body([
        text(s.title, { size: "16px", weight: "bold" }),
        text(s.hint, { size: "13px", color: C.muted, margin: "2px" }),
        rule2("12px"),
        ...rows,
        rule2("4px"),
      ]),
      footer: foot(button(t().openApp, links.trips)),
    }),
  );
}
