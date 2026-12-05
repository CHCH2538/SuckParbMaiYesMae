import "server-only";
import { isLeftMember } from "./collections";
import type { MemberRow } from "./pool-expenses";

/** The Trip's two roles, as `getTripRecord` and `poolWalletRoles` give them. */
export type ApproverRoles = { creatorUserId: string | null | undefined; holderId: string | null };

export type AdvanceApprovers = {
  /** Who may approve or reject it, by Member ID: Trip creator first, then Money holder, else in Trip order. */
  memberIds: string[];
  /** The payer is both Trip creator and Money holder, so any other Member decides it. */
  anyOtherMember: boolean;
};

/**
 * Who approves or rejects an Advance this payer records (SUC-22). The one rule: the mutations, the
 * Advance screens, S14, the Trip home count and the Receipt photo all read it.
 *
 * - The Trip creator and the Money holder, never the payer: nobody approves money owed to themselves.
 * - When that leaves nobody, because the payer is both (PM, 5 Dec 2026), any one other Member.
 * - Only a Member who can act: never a Left member (SUC-26), never a Name-only Member (no LINE account).
 *
 * Empty when nobody else can: a Trip of one Member never has an approved Advance.
 */
export function advanceApproversOf(payerId: string, members: readonly MemberRow[], roles: ApproverRoles): AdvanceApprovers {
  const canDecide = (m: MemberRow) => m.$id !== payerId && m.userId !== null && !isLeftMember(m);
  const creatorId = members.find((m) => m.userId === roles.creatorUserId)?.$id;
  const byRole = [...new Set([creatorId, roles.holderId])].filter((id) => members.some((m) => m.$id === id && canDecide(m))) as string[];
  if (byRole.length > 0) return { memberIds: byRole, anyOtherMember: false };
  return { memberIds: members.filter(canDecide).map((m) => m.$id), anyOtherMember: true };
}
