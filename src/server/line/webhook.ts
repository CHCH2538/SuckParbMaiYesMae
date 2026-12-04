import "server-only";
import type { TablesDB } from "node-appwrite";
import { z } from "zod";
import { formatThaiDateRange } from "@/domain/thai-date";
import { getStrings } from "@/strings";
import { findLinkedTrip, findTripByLinkCode, lineGroupId, linkGroup } from "../data/group-links";
import { countMembers } from "../data/members";
import { ForbiddenError, type Actor } from "../data/mutation";
import { getMoneyHolderName } from "../data/pool-wallets";
import { isMember, listTripsFor, type TripRecord } from "../data/trips";
import type { LineClient, LineMessage } from "./client";
import type { AppLinks } from "./links";
import {
  appMessage,
  badCodeMessage,
  joinedMessage,
  linkedMessage,
  notCreatorMessage,
  signInMessage,
  takenMessage,
  tripsMessage,
  unknownMessage,
} from "./messages";

/**
 * What the bot does with each webhook event (SUC-16). Every answer is a reply (free), never a push.
 * Group rule (SUC-36): in a group the bot answers only an exact keyword or the link command and stays
 * silent on everything else; in a 1:1 chat it answers everything. Group replies carry no money.
 *
 * The events come from a signature-checked request, so their user and group IDs are LINE's own.
 * Never log them, nor message text or reply tokens: errors are logged by name only.
 */

export type BotDeps = {
  db: TablesDB;
  line: Pick<LineClient, "reply">;
  /** The account behind a LINE user ID, or null for someone who never signed in. */
  findActor(lineUserId: string): Promise<Actor | null>;
  links: AppLinks;
};

const lineUserId = z.string().regex(/^U[0-9a-f]{32}$/);
const source = z.discriminatedUnion("type", [
  z.object({ type: z.literal("user"), userId: lineUserId }),
  z.object({ type: z.literal("group"), groupId: lineGroupId, userId: lineUserId.optional() }),
]);
const event = z.discriminatedUnion("type", [
  z.object({ type: z.literal("join"), replyToken: z.string().min(1), source }),
  z.object({
    type: z.literal("message"),
    replyToken: z.string().min(1),
    source,
    message: z.object({ type: z.literal("text"), text: z.string().max(5000) }),
  }),
]);
type BotEvent = z.output<typeof event>;
type Source = z.output<typeof source>;

/** "ผูกทริป 123456" or "link 123456", the whole message. */
const LINK_COMMAND = /^(?:ผูกทริป|link)\s*(\d{6})$/i;

function isAppKeyword(text: string): boolean {
  const word = text.toLowerCase();
  return word === "app" || word === getStrings().bot.keywords.app;
}

/** Handles each event on its own: one that fails is logged and the rest still run. */
export async function handleLineEvents(deps: BotDeps, events: unknown[]): Promise<void> {
  for (const raw of events) {
    const parsed = event.safeParse(raw);
    if (!parsed.success) continue;
    try {
      const reply = await answer(deps, parsed.data);
      if (reply) await deps.line.reply(parsed.data.replyToken, [reply]);
    } catch (error) {
      console.error(`LINE ${parsed.data.type} event failed:`, error instanceof Error ? error.name : "unknown error");
    }
  }
}

async function answer(deps: BotDeps, e: BotEvent): Promise<LineMessage | null> {
  if (e.type === "join") return e.source.type === "group" ? joinedMessage({ trips: deps.links.trips() }) : null;
  const text = e.message.text.trim();
  if (e.source.type === "group") {
    const link = LINK_COMMAND.exec(text);
    if (link) return linkThisGroup(deps, e.source, link[1]!);
    if (isAppKeyword(text)) return groupApp(deps, e.source);
    return null;
  }
  const actor = await deps.findActor(e.source.userId);
  if (!actor) return signInMessage(deps.links.signIn("/"));
  return isAppKeyword(text) ? myTrips(deps, actor) : unknownMessage({ trips: deps.links.trips() });
}

const senderOf = (deps: BotDeps, s: Source) => (s.userId ? deps.findActor(s.userId) : Promise.resolve(null));

async function linkThisGroup(deps: BotDeps, s: Extract<Source, { type: "group" }>, code: string): Promise<LineMessage> {
  const actor = await senderOf(deps, s);
  if (!actor) return signInMessage(deps.links.signIn("/"));
  const found = await findTripByLinkCode(deps.db, code);
  if (!found) return badCodeMessage();
  if (found.trip.creatorUserId !== actor.userId) {
    // Only a Member of that Trip may learn its name; anyone else gets the plain "code doesn't work".
    if (!(await isMember(deps.db, found.trip.id, actor.userId))) return badCodeMessage();
    const minutesLeft = Math.max(1, Math.ceil((found.expiresAt.getTime() - Date.now()) / 60_000));
    return notCreatorMessage(found.trip.name, minutesLeft);
  }
  try {
    const result = await linkGroup.execute({ actor, db: deps.db }, { code, groupId: s.groupId });
    if (result.status === "taken") return takenMessage(result.tripName);
    // Reply with what is stored, not what this request wrote: a link made at the same moment may have won.
    const stored = await findLinkedTrip(deps.db, s.groupId);
    if (stored?.id !== result.trip.id) return stored ? takenMessage(stored.name) : badCodeMessage();
    return linkedMessage(result.trip, { trip: deps.links.trip(result.trip.id) });
  } catch (error) {
    // The code was used or expired between the lookup and the link.
    if (error instanceof ForbiddenError) return badCodeMessage();
    throw error;
  }
}

async function groupApp(deps: BotDeps, s: Extract<Source, { type: "group" }>): Promise<LineMessage> {
  const [actor, trip] = await Promise.all([senderOf(deps, s), findLinkedTrip(deps.db, s.groupId)]);
  if (!actor) return signInMessage(deps.links.signIn(trip ? `/trips/${trip.id}` : "/"));
  if (!trip) return joinedMessage({ trips: deps.links.trips() });
  return tripApp(deps, trip);
}

async function tripApp(deps: BotDeps, trip: Pick<TripRecord, "id" | "name" | "look" | "startDate" | "endDate">) {
  const [memberCount, moneyHolderName] = await Promise.all([countMembers(deps.db, trip.id), getMoneyHolderName(deps.db, trip.id)]);
  return appMessage(
    { ...trip, dates: formatThaiDateRange(trip.startDate, trip.endDate), memberCount, moneyHolderName },
    { trip: deps.links.trip(trip.id) },
  );
}

async function myTrips(deps: BotDeps, actor: Actor): Promise<LineMessage> {
  const trips = await listTripsFor({ actor, db: deps.db });
  if (trips.length === 1) return tripApp(deps, trips[0]!);
  const phase = getStrings().trip.phase;
  return tripsMessage(
    trips.slice(0, 10).map((trip) => ({
      name: trip.name,
      look: trip.look,
      sub: `${formatThaiDateRange(trip.startDate, trip.endDate)} · ${phase[trip.closed ? "closed" : trip.phase]}`,
      url: deps.links.trip(trip.id),
    })),
    { trips: deps.links.trips() },
  );
}
