// SUC-25 spending charts for the design system preview (dev only): every state of ui-v1 S06b cats, days,
// numbers and long. Frames marked 320 are 288px wide: a 320px phone less the 16px screen padding.
import type { ReactNode } from "react";
import { SpendingSection, type SpendingSectionProps } from "@/app/(app)/trips/[tripId]/_components/spending/spending-section";
import {
  CATEGORIES_D3,
  CATEGORIES_LONG,
  CATEGORIES_ONE,
  CATEGORIES_SIX,
  DAYS_D3,
  DAYS_FOURTEEN,
  DAYS_TWO,
  SPENDING_POOL_LOG_HREF,
  TODAY_D3,
  TODAY_FOURTEEN,
  TODAY_TWO,
  tripDays,
} from "@/app/(app)/trips/[tripId]/_components/spending/spending-fixtures";

function State({ id, label, narrow, children }: { id: string; label: string; narrow?: boolean; children: ReactNode }) {
  return (
    <div id={`spending-${id}`} className="mt-6 scroll-mt-4">
      <p className="m-0 mb-2 text-small text-ink-muted" lang="en">
        {label}
      </p>
      <div className={narrow ? "w-[288px] max-w-full outline-1 outline-offset-0 outline-line outline-dashed" : undefined}>{children}</div>
    </div>
  );
}

const D3: SpendingSectionProps = { categories: CATEGORIES_D3, days: DAYS_D3, today: TODAY_D3, poolLogHref: SPENDING_POOL_LOG_HREF };
// remember off: each demo keeps the state it was set to; the app remembers the choice on the device.
const S = (extra: Partial<SpendingSectionProps>) => <SpendingSection {...D3} remember={false} {...extra} />;

export function SpendingDemos() {
  return (
    <>
      <p className="m-0 mt-2 text-small text-ink-muted" lang="en">
        Approved Pool expenses only (the hero&apos;s &quot;ใช้ไป&quot;). In the app the view and the numbers toggle are
        remembered on the device; here each demo keeps its own state.
      </p>
      <State id="empty" label="empty: nothing spent yet (no toggles, no ghost bars)">
        {S({ categories: [], days: tripDays(3, 5, []), today: "2027-04-03" })}
      </State>
      <State id="one" label="one expense, by category (one row at 100%)">
        {S({ categories: CATEGORIES_ONE, days: tripDays(3, 5, [2_400_000]), today: "2027-04-03" })}
      </State>
      <State id="one-day" label="one expense, by day (day 1: no average line yet)">
        {S({ categories: CATEGORIES_ONE, days: tripDays(3, 5, [2_400_000]), today: "2027-04-03", initialView: "day" })}
      </State>
      <State id="cats" label="by category, day 3 of 5 (S06b cats)">
        {S({})}
      </State>
      <State id="six" label="6 categories: all show, nothing folds">
        {S({ categories: CATEGORIES_SIX })}
      </State>
      <State id="long" label="7 categories, a 47-character name: top 5 + 'อีก 2 หมวด' (opens the table)">
        {S({ categories: CATEGORIES_LONG })}
      </State>
      <State id="long-320" label="the same at 320" narrow>
        {S({ categories: CATEGORIES_LONG })}
      </State>
      <State id="days" label="by day, day 3 of 5 (S06b days)">
        {S({ initialView: "day" })}
      </State>
      <State id="days-320" label="by day, 5 days at 320" narrow>
        {S({ initialView: "day" })}
      </State>
      <State id="two" label="a 2-day Trip on day 2, at 320" narrow>
        {S({ days: DAYS_TWO, today: TODAY_TWO, categories: CATEGORIES_D3.slice(0, 2).map((c, i) => ({ ...c, satang: [1_200_000, 450_000][i]! })), initialView: "day" })}
      </State>
      <State id="fourteen" label="a 14-day Trip on day 9, ฿0 days included, at 320 (compact)" narrow>
        {S({ days: DAYS_FOURTEEN, today: TODAY_FOURTEEN, initialView: "day" })}
      </State>
      <State id="before" label="by day with a Pool expense dated before the Trip">
        {S({ beforeTripSatang: 800_000, initialView: "day" })}
      </State>
      <State id="numbers" label="plain numbers, by category (every category, none folded)">
        {S({ categories: CATEGORIES_LONG, initialTable: true })}
      </State>
      <State id="numbers-day" label="plain numbers, by day">
        {S({ initialView: "day", initialTable: true })}
      </State>
      <State id="numbers-fourteen" label="plain numbers, 14 days, with an expense before the Trip, at 320" narrow>
        {S({ days: DAYS_FOURTEEN, today: TODAY_FOURTEEN, beforeTripSatang: 800_000, initialView: "day", initialTable: true })}
      </State>
    </>
  );
}
