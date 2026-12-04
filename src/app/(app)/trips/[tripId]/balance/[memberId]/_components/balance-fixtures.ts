// Sample Balance data for tests and /dev/preview only (ui-v1's Tokyo Trip). Never imported by a page.
import type { BalanceSummaryRow } from "../../../members/_components/balance-summary";
import type { BalanceBreakdownProps, BalanceItem } from "./types";

export function payment(
  n: number,
  at: string,
  satang: number,
  name = `เก็บเงินรอบที่ ${n}`,
): BalanceItem {
  return {
    kind: "collectionPayment",
    itemId: `p${n}-${at}`,
    at,
    satang,
    collection: { collectionNumber: n, name },
    href: `/trips/t1/collections/c${n}`,
  };
}

export function share(
  id: string,
  at: string,
  title: string,
  total: number,
  count: number,
  categoryName: string,
): BalanceItem {
  return {
    kind: "poolExpenseShare",
    itemId: id,
    at,
    satang: Math.ceil(total / count),
    expense: { title, satang: total, shareCount: count, categoryName },
    href: `/trips/t1/expenses/${id}`,
  };
}

/** A Slip sent in chat while no Collection was open. */
export function poolPayment(id: string, at: string, satang: number, receivedDate: string): BalanceItem {
  return { kind: "poolPayment", itemId: id, at, satang, receivedDate, via: "slip", href: `/api/trips/t1/slips/${id}/image` };
}

/** Day 4 of the Trip, newest first: three shares, a Slip sent in chat, then both Collections paid in January. */
export const ITEMS: BalanceItem[] = [
  share("e3", "2027-04-06T12:30:00Z", "อิซากายะคืนสุดท้าย", 1_380_000, 6, "อาหาร"),
  share("e2", "2027-04-06T03:10:00Z", "ของฝากที่ดองกิ", 216_000, 6, "ช้อปปิ้ง"),
  share("e1", "2027-04-04T05:00:00Z", "ราเมนอิจิรัน", 594_000, 6, "อาหาร"),
  poolPayment("sl1", "2027-01-10T06:00:00Z", 300_000, "2027-01-10"),
  payment(2, "2027-01-10T04:00:00Z", 500_000),
  payment(1, "2027-01-03T08:15:00Z", 1_000_000),
];

const sumOf = (kind: BalanceItem["kind"], items: BalanceItem[]) =>
  items.filter((i) => i.kind === kind).reduce((sum, i) => sum + i.satang, 0);

/** Props whose totals and Balance are worked out from `items`, as the server would. */
export function breakdownProps(
  extra: Partial<BalanceBreakdownProps> = {},
): BalanceBreakdownProps {
  const items = extra.items ?? ITEMS;
  const paidInSatang = sumOf("collectionPayment", items) + sumOf("poolPayment", items);
  const sharesSatang = sumOf("poolExpenseShare", items);
  return {
    member: { memberId: "m2", displayName: "นุ่น" },
    isViewer: true,
    balanceSatang: paidInSatang - sharesSatang,
    totals: { paidInSatang, sharesSatang },
    items,
    phase: "trip",
    moneyHolderName: "แพร",
    hrefs: { back: "/trips/t1", poolLog: "/trips/t1/pool-log" },
    ...extra,
  };
}

/** S16 list: ui-v1's six Balances (they add up to the Pool wallet, ฿0 after the Trip). */
export const SUMMARY_ROWS: BalanceSummaryRow[] = [
  {
    memberId: "m0",
    displayName: "ต้น",
    isViewer: false,
    isCreator: true,
    isNameOnly: false,
    hasShares: true,
    balanceSatang: 108_000,
    href: "/trips/t1/balance/m0",
  },
  {
    memberId: "m1",
    displayName: "กาย",
    isViewer: false,
    isNameOnly: false,
    hasShares: true,
    balanceSatang: -31_000,
    href: "/trips/t1/balance/m1",
  },
  {
    memberId: "m2",
    displayName: "นุ่น",
    isViewer: true,
    isNameOnly: false,
    hasShares: true,
    balanceSatang: -77_000,
    href: "/trips/t1/balance/m2",
  },
  {
    memberId: "m3",
    displayName: "มิ้นท์",
    isViewer: false,
    isNameOnly: false,
    hasShares: true,
    balanceSatang: -38_000,
    href: "/trips/t1/balance/m3",
  },
  {
    memberId: "m4",
    displayName: "บอม",
    isViewer: false,
    isNameOnly: false,
    hasShares: true,
    balanceSatang: -42_000,
    href: "/trips/t1/balance/m4",
  },
  {
    memberId: "m5",
    displayName: "แพร",
    isViewer: false,
    isMoneyHolder: true,
    isNameOnly: false,
    hasShares: true,
    balanceSatang: 80_000,
    href: "/trips/t1/balance/m5",
  },
];
