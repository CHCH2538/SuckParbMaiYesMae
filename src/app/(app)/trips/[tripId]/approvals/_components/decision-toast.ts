import { formatBaht } from "@/domain/money";
import type { SlipDecision } from "@/server/data/slip-review";
import { format, getStrings } from "@/strings";

/**
 * The one line after S14 confirm or reject (ui-v1 S14 partialDone, overDone, rejected). A confirm names
 * the Member and the amount; a reject names the Member only, because the reason is the sender's alone.
 */
export function decisionToastText(decision: SlipDecision): string {
  const t = getStrings().approvals.toast;
  // A rejected Slip can be from someone who has left the Trip: no name is on record then.
  const name = decision.memberName || getStrings().approvals.removedSender;
  if (decision.status === "rejected") return decision.memberName ? format(t.rejected, { name }) : t.rejectedRemoved;
  const amount = formatBaht(decision.amountSatang);
  if (!decision.hasCollection) return format(t.confirmedBalance, { name, amount });
  if (decision.leftSatang > 0) return format(t.confirmedLeft, { name, amount, left: formatBaht(decision.leftSatang) });
  if (decision.extraSatang > 0) return format(t.confirmedOver, { name, amount, extra: formatBaht(decision.extraSatang) });
  return format(t.confirmed, { name, amount });
}
