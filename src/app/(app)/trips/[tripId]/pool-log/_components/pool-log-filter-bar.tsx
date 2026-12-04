"use client";

import Link from "next/link";
import { useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import { Icon, Sheet } from "@/components/tp";
import { formatThaiDate } from "@/domain/thai-date";
import { cn } from "@/lib/utils";
import { format, getStrings } from "@/strings";
import { poolLogHref } from "./pool-log-href";
import type { PoolLogFilterOptions, PoolLogFilters } from "./types";

export type PoolLogFilterBarProps = {
  /** "/trips/<tripId>/pool-log". */
  basePath: string;
  /** The filters the server applied. */
  filters: PoolLogFilters;
  options: PoolLogFilterOptions;
  className?: string;
};

type Key = "member" | "collection" | "date";
type Option = { value: string; label: string };

const chipClass =
  "inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full border-2 border-ink px-4 text-[14px] leading-[1.2] font-semibold whitespace-nowrap";

function FilterChip({
  name,
  current,
  options,
  allLabel,
  title,
  hrefFor,
}: {
  name: string;
  current?: string;
  options: Option[];
  allLabel: string;
  title: string;
  hrefFor: (value: string | undefined) => string;
}) {
  const [open, setOpen] = useState(false);
  const chosen = options.find((o) => o.value === current);
  const t = getStrings().poolLog.filters;
  const rows: Array<Option & { href: string; on: boolean }> = [
    { value: "", label: allLabel, href: hrefFor(undefined), on: !chosen },
    ...options.map((o) => ({ ...o, href: hrefFor(o.value), on: o.value === chosen?.value })),
  ];

  return (
    <Sheet
      open={open}
      onOpenChange={setOpen}
      title={title}
      trigger={
        <button
          type="button"
          aria-label={chosen ? format(t.chosen, { filter: name, value: chosen.label }) : undefined}
          className={cn(chipClass, chosen ? "bg-ink text-surface" : "bg-transparent text-ink")}
        >
          {chosen ? <Icon icon={Check} size={16} strokeWidth={3} /> : null}
          <span className="max-w-[12ch] truncate">{chosen ? chosen.label : name}</span>
          <Icon icon={ChevronDown} size={16} strokeWidth={3} />
        </button>
      }
    >
      <ul className="m-0 list-none p-0">
        {rows.map((row) => (
          <li key={row.value || "all"}>
            <Link
              href={row.href}
              aria-current={row.on ? "true" : undefined}
              onClick={() => setOpen(false)}
              className="flex min-h-[60px] items-center gap-3 border-b border-line text-[16px] leading-[1.35] font-semibold text-inherit no-underline hover:underline hover:underline-offset-3"
            >
              <span className="min-w-0 flex-1">{row.label}</span>
              {row.on ? <Icon icon={Check} strokeWidth={3} /> : null}
            </Link>
          </li>
        ))}
      </ul>
    </Sheet>
  );
}

/**
 * The S12 filter row: สมาชิก, รอบเก็บเงิน, วันที่. A chip that is on is filled ink with a tick and
 * names its value. Each opens a sheet of links; the server filters and the browser never does.
 * A filter with fewer than two choices is left out.
 */
export function PoolLogFilterBar({ basePath, filters, options, className }: PoolLogFilterBarProps) {
  const t = getStrings().poolLog;
  const href = (key: Key) => (value: string | undefined) => poolLogHref(basePath, filters, { [key]: value, limit: undefined });

  const chips: Array<{ key: Key; options: Option[]; strings: { chip: string; title: string; all: string } }> = [
    {
      key: "member",
      strings: t.filters.member,
      options: options.members.map((m) => ({
        value: m.memberId,
        label: m.isViewer ? format(t.viewer, { name: m.displayName }) : m.displayName,
      })),
    },
    {
      key: "collection",
      strings: t.filters.collection,
      options: options.collections.map((c) => ({ value: c.collectionId, label: c.name })),
    },
    {
      key: "date",
      strings: t.filters.date,
      options: options.days.map((day) => ({ value: day, label: formatThaiDate(day) })),
    },
  ];
  const shown = chips.filter((c) => c.options.length >= 2 || filters[c.key]);
  if (shown.length === 0) return null;

  return (
    <div role="group" aria-label={t.filters.label} className={cn("flex flex-wrap gap-2", className)}>
      {shown.map((c) => (
        <FilterChip
          key={c.key}
          name={c.strings.chip}
          title={c.strings.title}
          allLabel={c.strings.all}
          current={filters[c.key]}
          options={c.options}
          hrefFor={href(c.key)}
        />
      ))}
    </div>
  );
}
