import { notFound } from "next/navigation";
import { TopBar } from "@/components/tp";
import { tripInviteCard } from "@/domain/share-cards";
import { formatThaiDateRange } from "@/domain/thai-date";
import { requireActor } from "@/server/auth/session";
import { getDataContext } from "@/server/data";
import { inviteLinkUrl } from "@/server/data/invite-token";
import { getInviteFor } from "@/server/data/invites";
import { getTripFor } from "@/server/data/trips";
import { format, getStrings } from "@/strings";
import { TripLookCover } from "../../../_components/trip-look-cover";
import { themeKey } from "../../_components/look-draft";
import { InvitePanel } from "./_components/invite-panel";

// S04 Invite: the Trip creator copies or shares the link, turns it off, or makes a new one.
// Anyone else gets "not found": the link is a bearer secret. `?created=1` is the first view after S03.
export default async function InvitePage({ params, searchParams }: PageProps<"/trips/[tripId]/invite">) {
  const { tripId } = await params;
  const justCreated = (await searchParams).created === "1";
  const tripPath = `/trips/${encodeURIComponent(tripId)}`;
  const actor = await requireActor(`${tripPath}/invite`);
  const ctx = await getDataContext();
  const [trip, invite] = await Promise.all([getTripFor(ctx, tripId), getInviteFor(ctx, tripId)]);
  if (!trip || !invite) notFound();

  const t = getStrings().members.invite;
  let link = null;
  if (invite.state === "on") {
    const url = inviteLinkUrl(invite.token);
    const text = `${format(t.shareText, { name: trip.name })}\n${url}`;
    const card = tripInviteCard({
      tripName: trip.name,
      themeKey: themeKey(trip.look.theme),
      inviterName: actor.name,
      destination: trip.destination,
      startDate: trip.startDate,
      endDate: trip.endDate,
      joinUrl: url,
    });
    link = { url, shareHref: `https://line.me/R/share?text=${encodeURIComponent(text)}`, messages: [card] };
  }

  return (
    <main className="flex flex-1 flex-col pb-8">
      <TopBar title={t.title} backHref={justCreated ? tripPath : `${tripPath}/members`} />
      <TripLookCover look={trip.look} height={112} codeSize={84} className="mt-2" />
      <p className="m-0 mt-3 text-heading">{trip.name}</p>
      <p className="m-0 text-small text-ink-muted">
        {trip.destination} · {formatThaiDateRange(trip.startDate, trip.endDate)}
      </p>
      <InvitePanel
        tripId={trip.id}
        state={invite.state}
        link={link}
        created={justCreated ? { tripName: trip.name, tripHref: tripPath } : undefined}
      />
    </main>
  );
}
