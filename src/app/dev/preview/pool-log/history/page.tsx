import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TopBar } from "@/components/tp";
import { ChangeHistory } from "@/app/(app)/trips/[tripId]/pool-log/history/_components/change-history";
import { isPreviewEnabled } from "../../enabled";
import { CHANGES } from "../../pool-log-fixtures";

export const metadata: Metadata = { title: "Change history preview", robots: { index: false, follow: false } };

const enabled = isPreviewEnabled({
  NODE_ENV: process.env.NODE_ENV,
  VERCEL_ENV: process.env.VERCEL_ENV,
  NEXT_PUBLIC_SHOW_PREVIEW: process.env.NEXT_PUBLIC_SHOW_PREVIEW,
});

const HERE = "/dev/preview/pool-log/history";

/** SUC-14 change history on sample data; `?record=c2` shows one record. Dev only. */
export default async function ChangeHistoryPreview({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  if (!enabled) notFound();
  const { record } = await searchParams;
  const changes = typeof record === "string" ? CHANGES.filter((c) => c.subject.recordId === record) : CHANGES;
  const subject = changes[0]?.subject;
  return (
    <main className="pb-24">
      <TopBar title="ประวัติการแก้ไข" backHref="/dev/preview/pool-log" />
      <ChangeHistory changes={changes} recordFilter={typeof record === "string" && subject ? { subject, clearHref: HERE } : undefined} />
    </main>
  );
}
