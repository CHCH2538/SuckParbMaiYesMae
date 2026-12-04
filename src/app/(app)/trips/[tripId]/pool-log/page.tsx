import { notFound } from "next/navigation";
import { TopBar } from "@/components/tp";
import { requireActor } from "@/server/auth/session";
import { getDataContext } from "@/server/data";
import { getPoolLogFor } from "@/server/data/pool-log";
import { getStrings } from "@/strings";
import { POOL_LOG_LIMIT, poolLogMoreHref, readPoolLogFilters } from "./_components/pool-log-href";
import { PoolLogScreen } from "./_components/pool-log-screen";

// S12 Pool log: every Member of the Trip sees the same list; anyone else gets "not found". Search,
// filters and paging come in the URL; the data layer drops a Member or Collection not in the Trip.
export default async function PoolLogPage({ params, searchParams }: PageProps<"/trips/[tripId]/pool-log">) {
  const { tripId } = await params;
  const tripPath = `/trips/${encodeURIComponent(tripId)}`;
  const basePath = `${tripPath}/pool-log`;
  await requireActor(basePath);
  const view = await getPoolLogFor(await getDataContext(), tripId, readPoolLogFilters(await searchParams));
  if (!view) notFound();

  const entries = view.entries.map((entry) => ({
    ...entry,
    href: `${tripPath}/collections/${encodeURIComponent(entry.collection.collectionId)}`,
  }));
  const canShowMore = view.hasMore && (view.filters.limit ?? POOL_LOG_LIMIT.start) < POOL_LOG_LIMIT.max;

  return (
    <main className="flex flex-1 flex-col pb-8">
      <TopBar title={getStrings().poolLog.title} backHref={tripPath} />
      <PoolLogScreen
        totals={view.totals}
        entries={entries}
        filters={view.filters}
        filterOptions={view.filterOptions}
        match={view.match}
        basePath={basePath}
        historyHref={`${basePath}/history`}
        moreHref={canShowMore ? poolLogMoreHref(basePath, view.filters) : undefined}
      />
    </main>
  );
}
