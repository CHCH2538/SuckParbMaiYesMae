import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TopBar } from "@/components/tp";
import { tripStyle } from "@/components/tp/trip-style";
import { PoolLogScreen } from "@/app/(app)/trips/[tripId]/pool-log/_components/pool-log-screen";
import { poolLogMoreHref, readPoolLogFilters } from "@/app/(app)/trips/[tripId]/pool-log/_components/pool-log-href";
import { isPreviewEnabled } from "../enabled";
import { POOL_OPTIONS, POOL_TOTALS, filterPoolLog } from "../pool-log-fixtures";

export const metadata: Metadata = { title: "Pool log preview", robots: { index: false, follow: false } };

const enabled = isPreviewEnabled({
  NODE_ENV: process.env.NODE_ENV,
  VERCEL_ENV: process.env.VERCEL_ENV,
  NEXT_PUBLIC_SHOW_PREVIEW: process.env.NEXT_PUBLIC_SHOW_PREVIEW,
});

const BASE = "/dev/preview/pool-log";

/** SUC-14 S12 with working filters and paging on sample data, wired the way the real page will be. Dev only. */
export default async function PoolLogPreview({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  if (!enabled) notFound();
  const filters = readPoolLogFilters(await searchParams);
  const { entries, match, total } = filterPoolLog(filters);
  return (
    <main className="pb-24" style={tripStyle("tomato")}>
      <TopBar title="บันทึกกองกลาง" backHref="/dev/preview#poollog" />
      <PoolLogScreen
        totals={POOL_TOTALS}
        entries={entries}
        filters={filters}
        filterOptions={POOL_OPTIONS}
        match={match}
        basePath={BASE}
        historyHref={`${BASE}/history`}
        moreHref={total > entries.length ? poolLogMoreHref(BASE, filters) : undefined}
      />
    </main>
  );
}
