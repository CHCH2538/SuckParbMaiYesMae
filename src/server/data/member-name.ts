import { format, type Strings } from "@/strings";
import { getRequestStrings } from "@/strings/use-strings";

/**
 * Stored in place of a Member's name once their account is deleted (SUC-54): in `members.name` and in
 * every record that kept their name (`change_history.memberName`, `slips.decidedByName`,
 * `pool_expenses.decidedByName` and `receiptWaivedByName`). Never shown as it is: `shownName` reads it
 * as `account.formerMember` in the reader's language.
 *
 * Someone could type it as their own name; they would then read as a former member, no more than typing
 * the label itself would do.
 */
export const FORMER_MEMBER = "⟨former member⟩";

/**
 * THE way a stored Member name is shown: as it is, or the former-member label for a deleted account.
 * The reader's language during a page render; Thai elsewhere (LINE groups, the bot, jobs).
 */
export function shownName(stored: string, t: Strings = getRequestStrings()): string {
  return stored === FORMER_MEMBER ? t.account.formerMember : stored;
}

/** The name a record kept for a Member no longer in the Trip: "{name} (left the Trip)", or just the label. */
export function keptName(stored: string, t: Strings = getRequestStrings()): string {
  return stored === FORMER_MEMBER ? shownName(stored, t) : format(t.poolLog.history.removedMember, { name: stored });
}
