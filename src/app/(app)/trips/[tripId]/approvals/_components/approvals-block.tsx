// S06a approval: the Money holder's "รออนุมัติ" block at the top of the Trip home (ui-v1 S06a/approval).
// The Slips waiting, oldest first, and one way on: S14.
import Link from "next/link";
import { Clock } from "lucide-react";
import { Amount, Avatar, Icon, List, ListRow, Section, buttonVariants } from "@/components/tp";
import { formatThaiTime } from "@/domain/thai-date";
import type { SlipToReview } from "@/server/data/slip-review";
import { format, getStrings } from "@/strings";
import { collectionLabel } from "../../collections/[collectionId]/slip/_components/slip-status";

export type ApprovalsBlockProps = {
  slips: SlipToReview[];
  /** "YYYY-MM-DD", Bangkok. */
  today: string;
  /** S14. */
  href: string;
};

export function ApprovalsBlock({ slips, today, href }: ApprovalsBlockProps) {
  const t = getStrings().approvals;
  return (
    <Section
      title={
        <span className="inline-flex items-center gap-2">
          <Icon icon={Clock} />
          {format(t.tripLink, { count: slips.length })}
        </span>
      }
    >
      <List>
        {slips.map((slip) => (
          <ListRow
            key={slip.slipId}
            lead={<Avatar name={slip.memberName} />}
            title={format(t.homeRow, { name: slip.memberName })}
            sub={`${slip.collection ? collectionLabel(slip.collection.number, slip.collection.name ?? undefined) : t.noCollection} · ${formatThaiTime(slip.sentAt, today)}`}
            end={slip.collection ? <Amount satang={slip.owedSatang} size="inline" /> : undefined}
          />
        ))}
      </List>
      <div className="mt-3.5">
        <Link href={href} className={buttonVariants({ block: true })}>
          {t.homeReview}
        </Link>
      </div>
    </Section>
  );
}
