// A server component (client leaves only: Avatar). Presentational only: the Members page passes the rows.
import { LogOut, TriangleAlert } from "lucide-react";
import { Amount, Avatar, Icon, List, ListRow, Pill } from "@/components/tp";
import type { Satang } from "@/domain/money";
import { format, getStrings } from "@/strings";
import { balanceWord } from "../../balance/[memberId]/_components/balance-word";

export type BalanceSummaryRow = {
  memberId: string;
  displayName: string;
  isViewer: boolean;
  /**
   * Roles as MemberView has them. One Member can be both (GLOSSARY Money holder: "may be the same
   * person as the Trip creator"), so these are flags rather than one `role`.
   */
  isCreator?: boolean;
  /** The filled "คนถือเงิน" pill. */
  isMoneyHolder?: boolean;
  /** The Trip creator asked this Member to become Money holder: "รอตอบรับเป็นคนถือเงิน". */
  isPendingMoneyHolder?: boolean;
  /** The dashed "ยังไม่มี LINE" pill. */
  isNameOnly: boolean;
  /** "ออกจากทริปแล้ว"; the Balance still shows (GLOSSARY Left member). */
  isLeft?: boolean;
  /** null: nothing recorded for this Member yet ("ยังไม่มีรายการเงิน" instead of a figure). */
  balanceSatang: Satang | null;
  /** Their Balance breakdown: /trips/[tripId]/balance/[memberId]. */
  href: string;
};

export type BalanceSummaryProps = {
  /** Trip order. */
  rows: BalanceSummaryRow[];
  /** "เงินในกองกลาง ฿X". With the rows, it explains the zero sum. */
  poolSatang: Satang;
  /** More than 0: the Pool line reads "เงินกองกลางขาด ฿X" instead. */
  shortfallSatang: Satang;
  /** Trip creator view: rows open the member sheet instead of the breakdown. */
  rowAction?: (memberId: string) => string;
};

const hasRole = (row: BalanceSummaryRow) =>
  Boolean(row.isMoneyHolder || row.isPendingMoneyHolder || row.isCreator || row.isNameOnly || row.isLeft);

function Roles({ row }: { row: BalanceSummaryRow }) {
  const t = getStrings().members.list;
  const b = getStrings().balance.summary;
  const pills = [
    row.isMoneyHolder ? (
      <Pill key="holder" variant="paid" icon={null}>
        {t.moneyHolder}
      </Pill>
    ) : null,
    row.isPendingMoneyHolder ? (
      <Pill key="pending" variant="wait">
        {t.pendingHolder}
      </Pill>
    ) : null,
    row.isCreator ? (
      <Pill key="creator" icon={null}>
        {t.creator}
      </Pill>
    ) : null,
    row.isNameOnly ? (
      <Pill key="name-only" variant="unpaid" icon={null}>
        {t.nameOnly}
      </Pill>
    ) : null,
    row.isLeft ? (
      <Pill key="left" icon={LogOut}>
        {b.left}
      </Pill>
    ) : null,
  ];
  return <span className="mt-1 flex flex-wrap gap-1.5 text-ink">{pills}</span>;
}

/** The end of a row: the signed Balance and its word, or "ยังไม่มีรายการเงิน" when nothing is recorded. */
function BalanceEnd({ satang }: { satang: Satang | null }) {
  const t = getStrings().balance;
  if (satang === null) return <span className="max-w-[9em] text-small text-ink-muted">{t.summary.nothingRecorded}</span>;
  return (
    <>
      <Amount satang={satang} size="sm" plus />
      <span className="text-[13px] leading-[1.2] font-semibold">{t.word[balanceWord(satang)]}</span>
    </>
  );
}

/**
 * S16 with Balances: every Member sees every Member's Balance, in Trip order. A sign plus a word on
 * each row (never colour alone); roles are pills, the Money holder's filled. The Pool line under the
 * list closes the sum: every Balance added up equals what the Pool wallet holds (or minus what it is
 * short). Balances stay in the app: no share button here.
 */
export function BalanceSummary({ rows, poolSatang, shortfallSatang, rowAction }: BalanceSummaryProps) {
  const t = getStrings();
  const s = t.balance.summary;
  const short = shortfallSatang > 0;
  return (
    <div>
      <p className="m-0 mb-1.5 text-small text-ink-muted">{s.help}</p>
      <List>
        {rows.map((row) => (
          <ListRow
            key={row.memberId}
            href={rowAction ? rowAction(row.memberId) : row.href}
            chevron
            lead={<Avatar name={row.displayName} still />}
            title={row.isViewer ? format(t.members.list.me, { name: row.displayName }) : row.displayName}
            sub={hasRole(row) ? <Roles row={row} /> : undefined}
            end={<BalanceEnd satang={row.balanceSatang} />}
          />
        ))}
      </List>
      <div className="mt-4 flex items-center gap-3 border-t-2 border-ink pt-3">
        <p className="m-0 min-w-0 flex-1">
          <span className="flex items-center gap-1.5 text-[15px] leading-[1.35] font-bold">
            {short ? <Icon icon={TriangleAlert} size={16} strokeWidth={2.5} /> : null}
            {short ? s.shortfall : s.pool}
          </span>
          <span className="block text-small text-ink-muted">{short ? s.shortfallSub : s.poolSub}</span>
        </p>
        <Amount satang={short ? shortfallSatang : poolSatang} size="sm" className="shrink-0" />
      </div>
    </div>
  );
}
