import "server-only";
import type { TablesDB } from "node-appwrite";
import { celebrationFor, collectionTotals, isFullyPaid, standingOf } from "@/domain/collections";
import { groupMayShowAmounts, groupMayShowPerPersonAmount } from "@/domain/group-disclosure";
import {
  claimCelebration,
  markCelebration,
  type CelebrationResult,
  type CelebrationToShare,
} from "../data/celebrations-sent";
import { listAmountRows, listCollectionRows, listMemberRows } from "../data/collections";
import { tablesDb } from "../data/db";
import { listPaymentRowsOfTrip } from "../data/pool-log";
import { acceptsChanges, getTripRecord } from "../data/trips";
import { readAppOriginEnv, readLineBotEnv } from "../env";
import { allCollectionsPaidCard, collectionPaidCard } from "./cards/celebration";
import { createLineClient, type LineClient, type LineMessage } from "./client";
import { appLinks, type AppLinks } from "./links";
import { tripThemeKey } from "./messages";
import { sendPush } from "./push";

/**
 * The celebration cards (SUC-45, owner decision 5 Dec 2026): when a confirmation (a Slip the Money
 * holder confirms, or a payment recorded by hand) makes a Collection fully paid, card A goes to the
 * Trip's linked group; when it makes every Collection fully paid, only the bigger card C goes.
 *
 * Runs after the confirmation is saved and never throws: a failed push leaves the confirmation as it
 * is. A marker row is written before the push (celebrations_sent, one fixed row per card), so a card
 * goes out at most once, and never again after a later edit. Without a linked group, past the month's
 * quota, or when LINE refuses, the marker keeps why, and the confirmation screen offers the same card
 * to share with shareTargetPicker (celebrationCardFor).
 *
 * Logs reasons only: never a group ID, a name, an amount or a message.
 */

type CardDeps = { db: TablesDB; links: AppLinks; heroImageUrl: string };
export type CelebrationDeps = CardDeps & { line: LineClient };
export type CelebrationOutcome = "none" | "error" | CelebrationResult;

/** Every Collection of the Trip with its Members' standings, and the Pool total a group may see. */
async function readTrip(db: TablesDB, tripId: string) {
  const [trip, members, collections, payments] = await Promise.all([
    getTripRecord(db, tripId),
    listMemberRows(db, tripId),
    listCollectionRows(db, tripId),
    listPaymentRowsOfTrip(db, tripId),
  ]);
  const amounts = await Promise.all(collections.map((c) => listAmountRows(db, c.$id)));
  const standings = collections.map((collection, i) => {
    const own = new Map(amounts[i]!.map((a) => [a.memberId, a.amountSatang]));
    return {
      collection,
      members: members.map((member) => {
        const owedSatang = own.get(member.$id) ?? collection.amountSatang;
        const mine = payments.filter((p) => p.collectionId === collection.$id && p.memberId === member.$id);
        return { memberId: member.$id, owedSatang, paidSatang: standingOf(owedSatang, mine).paidSatang };
      }),
    };
  });
  // What the fully paid Collections asked for, not what came in (M6): an overpayment, a part payment on
  // an open Collection or a payment with no Collection would show in the real total, and the group
  // could work out that one Member's amount by difference. A Collection only one Member owes is left
  // out (SUC-55 H1): its total is theirs.
  const counted = standings.filter((s) => isFullyPaid(s.members) && groupMayShowPerPersonAmount(collectionTotals(s.members).memberCount));
  // Everyone who owes on those has paid them in full, so they are its payers. Fewer than 3: no total.
  const payers = new Set(counted.flatMap((s) => s.members.filter((m) => m.owedSatang > 0).map((m) => m.memberId)));
  const poolTotalSatang = groupMayShowAmounts(payers.size)
    ? counted.reduce((sum, s) => sum + collectionTotals(s.members).totalSatang, 0)
    : null;
  return { trip, payments, standings, poolTotalSatang };
}

type TripRead = Awaited<ReturnType<typeof readTrip>>;

/** The card, from the records as they are now. Null when it has fewer than 2 Members who owe. */
function buildCard(read: TripRead, deps: CardDeps, share: CelebrationToShare): LineMessage | null {
  const { trip, standings, poolTotalSatang } = read;
  if (!trip) return null;
  if (share.kind === "all") {
    const owing = new Set(standings.flatMap((s) => s.members.filter((m) => m.owedSatang > 0).map((m) => m.memberId)));
    if (standings.length === 0 || !groupMayShowPerPersonAmount(owing.size)) return null;
    return allCollectionsPaidCard({
      collectionCount: standings.length,
      memberCount: owing.size,
      poolTotalSatang,
      heroImageUrl: deps.heroImageUrl,
      appUrl: deps.links.trip(trip.id),
    });
  }
  const paid = standings.find((s) => s.collection.$id === share.collectionId);
  if (!paid) return null;
  const { memberCount } = collectionTotals(paid.members);
  if (!groupMayShowPerPersonAmount(memberCount)) return null;
  return collectionPaidCard({
    themeKey: tripThemeKey(trip.look),
    collectionNumber: paid.collection.number,
    ...(paid.collection.name ? { collectionName: paid.collection.name } : {}),
    memberCount,
    poolTotalSatang,
    appUrl: deps.links.collection(trip.id, paid.collection.$id),
  });
}

/** After a payment is confirmed: pushes the celebration it earned, if any. Never throws. */
export async function celebrateConfirmation(deps: CelebrationDeps, input: { tripId: string; paymentId: string }): Promise<CelebrationOutcome> {
  const { db } = deps;
  try {
    const read = await readTrip(db, input.tripId);
    const payment = read.payments.find((p) => p.$id === input.paymentId);
    // An archived Trip gets no card (SUC-46), though its confirmation went through before archiving.
    if (!read.trip || !acceptsChanges(read.trip) || !payment || payment.status !== "confirmed" || !payment.collectionId) return "none";
    const paid = read.standings.find((s) => s.collection.$id === payment.collectionId);
    if (!paid) return "none";

    const earned = celebrationFor({
      collection: paid.members,
      confirmed: { memberId: payment.memberId, satang: payment.amountSatang },
      others: read.standings.filter((s) => s !== paid).map((s) => s.members),
    });
    if (!earned || (!earned.all && !earned.collection)) return "none";

    // Markers first. The all-paid card replaces this Collection's own, which is then never sent.
    const marker = { tripId: input.tripId, collectionId: paid.collection.$id, paymentId: payment.$id };
    const allId = earned.all ? await claimCelebration(db, { ...marker, kind: "all" }) : null;
    const collectionId = await claimCelebration(db, { ...marker, kind: "collection" });
    const share: CelebrationToShare | null = allId
      ? { kind: "all" }
      : collectionId && earned.collection
        ? { kind: "collection", collectionId: paid.collection.$id }
        : null;
    if (!share) return "none";

    // celebrationFor already wants 2+ Members who owe; this only guards a Trip that vanished meanwhile.
    const card = buildCard(read, deps, share);
    if (!card) return "none";
    const pushed = await sendPush({ db, line: deps.line }, { tripId: input.tripId, type: "celebration", messages: [card] });
    const result: CelebrationResult = pushed.sent ? "sent" : pushed.reason;
    for (const id of [allId, collectionId]) if (id) await markCelebration(db, id, result);
    return result;
  } catch (error) {
    console.error("Celebration failed:", error instanceof Error ? error.name : "unknown error");
    return "error";
  }
}

/** The card a confirmation earned and couldn't push, for the confirmation screen's share button. */
export async function celebrationCardFor(deps: CardDeps, tripId: string, share: CelebrationToShare): Promise<LineMessage | null> {
  return buildCard(await readTrip(deps.db, tripId), deps, share);
}

/** Links and the hero image from config: APP_ORIGIN and the LIFF ID, never a request header. */
export function defaultCardDeps(db: TablesDB = tablesDb()): CardDeps {
  const origin = readAppOriginEnv().APP_ORIGIN;
  return {
    db,
    links: appLinks({ liffId: readLineBotEnv().liffId, origin }),
    heroImageUrl: new URL("/cards/all-paid-v1.png", origin).toString(),
  };
}

/** For the server actions, after the confirmation is saved. Never throws, even when the bot isn't configured. */
export async function celebrateAfterConfirm(tripId: string, paymentId: string): Promise<void> {
  let deps: CelebrationDeps;
  try {
    deps = { ...defaultCardDeps(), line: createLineClient({ channelAccessToken: readLineBotEnv().channelAccessToken }) };
  } catch (error) {
    console.error("Celebration not configured:", error instanceof Error ? error.name : "unknown error");
    return;
  }
  await celebrateConfirmation(deps, { tripId, paymentId });
}
