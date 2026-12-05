import { groupMayShowPerPersonAmount } from "@/domain/group-disclosure";
import { formatBaht, type Satang } from "@/domain/money";
import { formatThaiDate } from "@/domain/thai-date";
import { format } from "@/strings";
import { getRequestStrings } from "@/server/locale";

/**
 * The Collection notice for the LINE group (C2): name, due date, the pay link, and the amount per
 * person only when everyone who pays owes the same. Never a Member's own amount, payments or Balance.
 */
export function collectionShareText({
  name,
  dueDate,
  owedSatang,
  payUrl,
}: {
  name: string;
  dueDate: string;
  /** Every Member's amount in this Collection (0 = exempt). */
  owedSatang: readonly Satang[];
  payUrl: string;
}): string {
  const t = getRequestStrings().collections.share;
  const same = samePerMember(owedSatang);
  const values = { name, date: formatThaiDate(dueDate), url: payUrl };
  return same === undefined ? format(t.textNoAmount, values) : format(t.text, { ...values, amount: formatBaht(same) });
}

/**
 * The one amount every paying Member owes, or undefined when amounts differ, or when fewer than 2
 * Members pay: one Member's amount never goes to the group (SUC-55).
 */
export function samePerMember(owedSatang: readonly Satang[]): Satang | undefined {
  const paying = owedSatang.filter((satang) => satang > 0);
  return groupMayShowPerPersonAmount(paying.length) && paying.every((satang) => satang === paying[0]) ? paying[0] : undefined;
}
