import { Section } from "@/components/tp";
import { getStrings } from "@/strings";
import { PoolLogList } from "./pool-log-list";
import type { PoolLogEntry } from "./types";

export type RecentPoolLogProps = {
  /** The most recent entries, newest first. Send `limit` or fewer. */
  entries: PoolLogEntry[];
  /** "/trips/<tripId>/pool-log". */
  allHref: string;
  /** Rows shown at most. Default 3. */
  limit?: number;
  /** The section heading level on the Trip home. Default h2. */
  as?: "h2" | "h3";
  className?: string;
};

/**
 * The Trip home's slot (SUC-15): the latest Pool log rows with "ดูทั้งหมด". No totals, search or
 * filters; the home's hero already shows the Pool wallet. Each row carries its day.
 */
export function RecentPoolLog({ entries, allHref, limit = 3, as, className }: RecentPoolLogProps) {
  const t = getStrings().poolLog.recent;
  const shown = entries.slice(0, limit);
  if (shown.length === 0) {
    return (
      <Section title={t.title} as={as} className={className}>
        <p className="m-0 mt-2 text-body text-ink-muted">{t.empty}</p>
      </Section>
    );
  }
  return (
    <Section title={t.title} as={as} link={{ href: allHref, label: t.all }} className={className}>
      <PoolLogList entries={shown} grouping="none" />
    </Section>
  );
}
