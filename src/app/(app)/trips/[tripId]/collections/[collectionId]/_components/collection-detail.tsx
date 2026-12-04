// A server component (client leaves only: Avatar). The record link takes a function prop, so keep
// it out of "use client" files; a client parent would need a plain href base instead.
import Link from "next/link";
import type { ReactNode } from "react";
import { Check } from "lucide-react";
import { Avatar, Banner, List, ListRow, Pill, PoolHero, Section, buttonVariants } from "@/components/tp";
import { formatBaht } from "@/domain/money";
import { cn } from "@/lib/utils";
import { format, getStrings } from "@/strings";
import { formatThaiDate } from "@/domain/thai-date";
import { bangkokDay } from "./bangkok-day";
import type { CollectionMemberRow, CollectionSummary, PaymentStatus } from "./types";

export type CollectionDetailProps = {
  summary: CollectionSummary;
  /** In Trip order. Shown grouped: unpaid, partial, waiting, paid, then exempt. */
  members: CollectionMemberRow[];
  /** Trip creator or Money holder: shows "บันทึกเอง" on unpaid and partial rows. */
  canRecord: boolean;
  /** S08 created: shows the share prompt around `shareSlot`. */
  justCreated?: boolean;
  /** Dev's client share button (LIFF shareTargetPicker). Without it there is no share UI. */
  shareSlot?: ReactNode;
  /** Opens the record sheet for a Member (a route or a query). */
  recordHref?: (memberId: string) => string;
};

/** Unpaid Members first: that is what people open this screen to check. */
const GROUP_ORDER: readonly PaymentStatus[] = ["unpaid", "partial", "waiting", "paid", "exempt"];

type Strings = ReturnType<typeof getStrings>["collections"]["detail"];

/** How a payment was confirmed: "ยืนยันสลิปแล้ว 3 ม.ค." or "แพรบันทึกเอง 16 ม.ค. · เงินสด". */
function confirmedLine(member: CollectionMemberRow, t: Strings): string | null {
  const date = member.confirmedAt ? formatThaiDate(bangkokDay(member.confirmedAt)) : "";
  if (member.paidVia === "slip") return format(t.sub.slip, { date }).trim();
  if (member.paidVia === "manual") {
    const who = format(t.sub.manual, { name: member.recordedByName ?? "", date }).trim();
    return member.method ? `${who} · ${t.method[member.method]}` : who;
  }
  return null;
}

/** "นุ่น (ฉัน)", "แพร · คนถือเงิน", as in ui-v1 S08. */
function rowTitle(member: CollectionMemberRow, t: Strings): string {
  let title = member.displayName;
  if (member.isViewer) title = format(t.viewer, { name: title });
  if (member.isMoneyHolder) title = format(t.moneyHolder, { name: title });
  return title;
}

const join = (...parts: Array<string | null | false>) => parts.filter(Boolean).join(" · ");

function MemberRow({
  member,
  isOverdue,
  recordHref,
  t,
}: {
  member: CollectionMemberRow;
  isOverdue: boolean;
  recordHref?: (memberId: string) => string;
  t: Strings;
}) {
  const owes = formatBaht(member.remainingSatang);
  let sub: string | null = null;
  let end: ReactNode = null;
  // "บันทึกเอง": only on rows that still owe and have no Slip waiting (unpaid, partial).
  const record = recordHref ? (
    <Link
      href={recordHref(member.memberId)}
      aria-label={format(t.recordFor, { name: member.displayName })}
      className={cn(buttonVariants({ variant: "secondary", size: "sm" }))}
    >
      {t.record}
    </Link>
  ) : null;

  switch (member.status) {
    case "unpaid":
      if (record) {
        sub = format(isOverdue ? t.sub.overdueOwes : t.sub.unpaidOwes, { amount: owes });
        end = record;
      } else {
        sub = isOverdue ? t.sub.overdue : t.sub.unpaid;
        end = <Pill variant={isOverdue ? "alert" : "unpaid"}>{format(t.pill.owes, { amount: owes })}</Pill>;
      }
      break;
    case "partial":
      sub = join(format(t.sub.received, { amount: formatBaht(member.paidSatang) }), confirmedLine(member, t));
      // The pill stays, with the button under it: the Money holder records the rest.
      end = (
        <>
          <Pill variant="unpaid">{format(t.pill.left, { amount: owes })}</Pill>
          {record}
        </>
      );
      break;
    case "waiting":
      sub = join(member.paidSatang > 0 && format(t.sub.received, { amount: formatBaht(member.paidSatang) }), t.sub.waiting);
      end = <Pill variant="wait">{t.pill.waiting}</Pill>;
      break;
    case "paid": {
      const over = member.paidSatang - member.owedSatang;
      sub = join(confirmedLine(member, t), over > 0 && format(t.sub.over, { amount: formatBaht(over) }));
      end = <Pill variant="paid">{t.pill.paid}</Pill>;
      break;
    }
    case "exempt":
      // The section heading says it: "ไม่ต้องจ่ายรอบนี้".
      break;
  }

  return (
    <ListRow
      lead={
        <Avatar
          name={member.displayName}
          status={member.status === "paid" ? "paid" : member.status === "exempt" ? undefined : "unpaid"}
        />
      }
      title={rowTitle(member, t)}
      sub={sub || undefined}
      end={end}
    />
  );
}

/** S08: one Collection. Who has paid, who has not, and (for the Trip creator or Money holder) recording by hand. */
export function CollectionDetail({ summary, members, canRecord, justCreated, shareSlot, recordHref }: CollectionDetailProps) {
  const t = getStrings().collections.detail;
  const due = formatThaiDate(summary.dueDate);
  const unpaidCount = summary.memberCount - summary.paidCount;

  // "฿10,000 ต่อคน" only when everyone who pays owes the same.
  const owing = members.filter((m) => m.status !== "exempt").map((m) => m.owedSatang);
  const same = owing.length > 0 && owing.every((satang) => satang === owing[0]) ? owing[0] : undefined;
  const label = join(same !== undefined && format(t.perMember, { amount: formatBaht(same) }), format(t.due, { date: due }));
  const progressText = format(t.progress, { paid: summary.paidCount, count: summary.memberCount });

  return (
    <div>
      {summary.isOverdue && unpaidCount > 0 ? (
        <Banner
          title={t.overdueTitle}
          body={format(t.overdueBody, { date: due, count: unpaidCount })}
          className="mb-4"
        />
      ) : null}

      <PoolHero
        label={label}
        satang={summary.collectedSatang}
        progress={{
          value: summary.totalSatang > 0 ? (summary.collectedSatang / summary.totalSatang) * 100 : 0,
          label: progressText,
        }}
        sub={format(t.collected, {
          total: formatBaht(summary.totalSatang),
          paid: summary.paidCount,
          count: summary.memberCount,
        })}
      />

      {justCreated && shareSlot ? (
        <div className="mt-4 grid gap-3">
          <Banner
            variant="info"
            icon={Check}
            title={format(t.createdTitle, { number: summary.collectionNumber })}
            body={t.createdBody}
          />
          {shareSlot}
        </div>
      ) : null}

      {GROUP_ORDER.map((status) => {
        const rows = members.filter((m) => m.status === status);
        if (rows.length === 0) return null;
        return (
          <Section key={status} title={format(t.sections[status], { count: rows.length })}>
            <List>
              {rows.map((member) => (
                <MemberRow
                  key={member.memberId}
                  member={member}
                  isOverdue={summary.isOverdue}
                  recordHref={canRecord ? recordHref : undefined}
                  t={t}
                />
              ))}
            </List>
          </Section>
        );
      })}
    </div>
  );
}
