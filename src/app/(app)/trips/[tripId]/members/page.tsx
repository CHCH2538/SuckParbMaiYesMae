import Link from "next/link";
import { notFound } from "next/navigation";
import { Link as LinkIcon } from "lucide-react";
import { Amount, Avatar, buttonVariants, Icon, List, ListRow, Pill, TopBar } from "@/components/tp";
import { requireActor } from "@/server/auth/session";
import { getDataContext } from "@/server/data";
import { listMembersFor, type MemberView } from "@/server/data/members";
import { getMoneyHolderRequestFor } from "@/server/data/pool-wallets";
import { format, getStrings } from "@/strings";
import { AddMemberSheet } from "./_components/add-member-sheet";
import { HolderRequest } from "./_components/holder-request";
import { MemberSheet, type SheetStep } from "./_components/member-sheet";
import { PendingClaims } from "./_components/pending-claims";

// S16 Members. Everyone sees the list; the Trip creator also adds name-only Members, manages the
// invite link, approves waiting claims, and opens each Member's sheet (?member=<id>, with
// &step=remove or &step=holder). A Member the Trip creator asked to be Money holder answers here.
export default async function MembersPage({ params, searchParams }: PageProps<"/trips/[tripId]/members">) {
  const { tripId } = await params;
  const query = await searchParams;
  const base = `/trips/${encodeURIComponent(tripId)}/members`;
  await requireActor(base);
  const ctx = await getDataContext();
  const [page, holderRequest] = await Promise.all([listMembersFor(ctx, tripId), getMoneyHolderRequestFor(ctx, tripId)]);
  if (!page) notFound();

  const t = getStrings().members;
  const canManage = page.isViewerCreator && !page.closed;
  const selected = canManage ? page.members.find((m) => m.id === query.member) : undefined;
  const step: SheetStep = query.step === "remove" || query.step === "holder" ? query.step : "actions";
  const holder = page.members.find((m) => m.isMoneyHolder);

  return (
    <main className="flex flex-1 flex-col pb-8">
      <TopBar title={format(t.list.title, { count: page.members.length })} backHref={`/trips/${encodeURIComponent(tripId)}`} />
      <p className="m-0 mb-1.5 text-small text-ink-muted">{t.list.help}</p>
      <HolderRequest tripId={tripId} request={holderRequest} />
      {canManage ? <PendingClaims tripId={tripId} claims={page.pendingClaims} /> : null}
      {canManage ? (
        <div className="mb-1.5 grid grid-cols-2 gap-3">
          <AddMemberSheet tripId={tripId} />
          <Link href={`/trips/${encodeURIComponent(tripId)}/invite`} className={buttonVariants({ variant: "secondary", size: "sm" })}>
            <Icon icon={LinkIcon} />
            <span>{t.list.inviteLink}</span>
          </Link>
        </div>
      ) : null}
      <List>
        {page.members.map((member) => (
          <MemberRow key={member.id} member={member} href={canManage ? `${base}?member=${encodeURIComponent(member.id)}` : undefined} />
        ))}
      </List>
      {canManage ? (
        <MemberSheet
          tripId={tripId}
          basePath={base}
          member={selected ?? null}
          step={step}
          holderName={holder?.name ?? null}
          isMoneyHolderLocked={page.isMoneyHolderLocked}
        />
      ) : null}
    </main>
  );
}

function MemberRow({ member, href }: { member: MemberView; href?: string }) {
  const t = getStrings().members.list;
  const roles = (
    <span className="mt-1 flex flex-wrap gap-1.5 text-ink">
      {member.isMoneyHolder ? (
        <Pill variant="paid" icon={null}>
          {t.moneyHolder}
        </Pill>
      ) : null}
      {member.isPendingMoneyHolder ? <Pill variant="wait">{t.pendingHolder}</Pill> : null}
      {member.isCreator ? <Pill icon={null}>{t.creator}</Pill> : null}
      {member.isNameOnly ? (
        <Pill variant="unpaid" icon={null}>
          {t.nameOnly}
        </Pill>
      ) : null}
    </span>
  );
  const hasRole = member.isMoneyHolder || member.isPendingMoneyHolder || member.isCreator || member.isNameOnly;
  return (
    <ListRow
      lead={<Avatar name={member.name} still />}
      title={member.isMe ? format(t.me, { name: member.name }) : member.name}
      sub={hasRole ? roles : undefined}
      // Balances arrive with Collections and expenses (they replace this end); until then nothing is recorded.
      // TODO(dev, SUC-24): render <BalanceSummary> (./_components/balance-summary) in place of this List,
      // with every Member's balanceSatang, poolSatang and shortfallSatang; keep rowAction for the Trip
      // creator's member sheet. Its own help line replaces t.list.help.
      end={
        member.hasMoneyRecorded ? undefined : (
          <>
            <Amount satang={0} size="sm" />
            <span className="text-small text-ink-muted">{t.nothingRecorded}</span>
          </>
        )
      }
      href={href}
      chevron={Boolean(href)}
    />
  );
}
