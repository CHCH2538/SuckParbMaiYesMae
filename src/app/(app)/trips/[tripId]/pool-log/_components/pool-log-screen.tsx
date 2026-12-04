import Link from "next/link";
import { History, List as ListIcon, SearchX } from "lucide-react";
import { Icon, buttonVariants } from "@/components/tp";
import { formatBaht } from "@/domain/money";
import { cn } from "@/lib/utils";
import { format, getStrings } from "@/strings";
import { ResultBlock } from "./day-group";
import { PoolLogFilterBar } from "./pool-log-filter-bar";
import { isFiltered } from "./pool-log-href";
import { PoolLogList } from "./pool-log-list";
import { PoolLogSearch } from "./pool-log-search";
import { PoolLogTotals } from "./pool-log-totals";
import type { PoolLogEntry, PoolLogFilterOptions, PoolLogFilters, PoolLogMatch, PoolLogTotals as Totals } from "./types";

export type PoolLogScreenProps = {
  /** The whole Trip, never filtered. */
  totals: Totals;
  /** This page of matching entries, newest first. */
  entries: PoolLogEntry[];
  /** What the server applied, after dropping ids that are not in the Trip. */
  filters: PoolLogFilters;
  filterOptions: PoolLogFilterOptions;
  /** Every match (not just this page). Needed when a filter or search is on. */
  match?: PoolLogMatch;
  /** "/trips/<tripId>/pool-log". */
  basePath: string;
  /** "/trips/<tripId>/pool-log/history". */
  historyHref: string;
  /** "ดูเพิ่ม": the same filters with 30 more (poolLogMoreHref). Leave out on the last page. */
  moreHref?: string;
};

const linkClass =
  "inline-flex min-h-11 items-center gap-1.5 text-[14px] leading-[1.2] font-semibold whitespace-nowrap underline decoration-2 underline-offset-4";

/**
 * S12: the Pool log under the page's TopBar ("บันทึกกองกลาง"). Totals (or, when filtered, what
 * matched), search, filters, then the entries by day. Read-only for every Member.
 */
export function PoolLogScreen({ totals, entries, filters, filterOptions, match, basePath, historyHref, moreHref }: PoolLogScreenProps) {
  const t = getStrings().poolLog;
  const filtered = isFiltered(filters);
  const nothingYet = !filtered && entries.length === 0;

  const summary = match
    ? [
        format(t.match.count, { count: match.count }),
        match.inSatang > 0 && format(t.match.in, { amount: formatBaht(match.inSatang) }),
        match.outSatang > 0 && format(t.match.out, { amount: formatBaht(match.outSatang) }),
      ]
        .filter(Boolean)
        .join(" · ")
    : null;
  const found = (match?.count ?? entries.length) > 0;

  return (
    <div>
      {filtered ? (
        <div className="flex items-center justify-between gap-3">
          <p role="status" className="m-0 text-[14px] leading-[1.4] font-semibold">
            {found && summary ? summary : t.match.none}
          </p>
          <Link href={basePath} className={linkClass}>
            {t.match.clear}
          </Link>
        </div>
      ) : (
        <>
          <PoolLogTotals totals={totals} />
          <p className="m-0 mt-1 flex justify-end">
            <Link href={historyHref} className={linkClass}>
              <Icon icon={History} size={18} />
              {t.historyLink}
            </Link>
          </p>
        </>
      )}

      {nothingYet ? (
        <ResultBlock icon={ListIcon} title={t.empty.title} body={t.empty.body} />
      ) : (
        <>
          <PoolLogSearch basePath={basePath} filters={filters} className="mt-3" />
          <PoolLogFilterBar basePath={basePath} filters={filters} options={filterOptions} className="mt-3" />
          {entries.length === 0 ? (
            <ResultBlock
              icon={SearchX}
              title={
                filters.q && !filters.member && !filters.collection && !filters.date
                  ? format(t.noMatch.titleSearch, { q: filters.q })
                  : t.noMatch.title
              }
              body={t.noMatch.body}
              action={
                <Link href={basePath} className={cn(buttonVariants({ variant: "secondary" }))}>
                  {t.noMatch.clear}
                </Link>
              }
            />
          ) : (
            <PoolLogList entries={entries} />
          )}
          {moreHref && entries.length > 0 ? (
            <Link href={moreHref} scroll={false} className={cn(buttonVariants({ variant: "secondary", block: true }), "mt-space-5")}>
              {t.more}
            </Link>
          ) : null}
        </>
      )}
    </div>
  );
}
