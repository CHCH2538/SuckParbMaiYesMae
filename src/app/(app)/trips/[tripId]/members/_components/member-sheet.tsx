"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Clock, Lock, Send, Wallet, X } from "lucide-react";
import { Avatar, Banner, Button, List, ListRow, RowIcon, Sheet, Toast } from "@/components/tp";
import type { ActionResult } from "@/lib/action-result";
import type { MemberView } from "@/server/data/members";
import { format, getStrings } from "@/strings";
import { cancelMoneyHolderRequestAction, proposeMoneyHolderAction, removeMemberAction } from "../actions";

export type SheetStep = "actions" | "remove" | "holder";

type Props = {
  tripId: string;
  /** The Members page, without a query: closing the sheet goes back here. */
  basePath: string;
  /** The open Member, or null when no sheet is open. */
  member: MemberView | null;
  step: SheetStep;
  holderName: string | null;
  isMoneyHolderLocked: boolean;
};

/** Why a Member can't be removed, or null when they can. The server checks the same rules. */
function removeBlock(member: MemberView, t: ReturnType<typeof getStrings>["members"]["sheet"]): string | null {
  if (member.isCreator) return t.cantRemoveCreator;
  if (member.isMoneyHolder) return t.cantRemoveHolder;
  if (member.hasMoneyRecorded) return format(t.cantRemoveMoney, { name: member.name });
  return null;
}

/**
 * S16 Member sheet for the Trip creator: ask them to be Money holder (until the first confirmed
 * payment; they accept with their own PromptPay ID) and remove (only with nothing recorded). Steps
 * live in the URL, so rows are plain links and Back works.
 */
export function MemberSheet({ tripId, basePath, member, step, holderName, isMoneyHolderLocked }: Props) {
  const t = getStrings().members;
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState("");
  const [pending, startTransition] = useTransition();

  const close = () => {
    setError(null);
    router.replace(basePath, { scroll: false });
  };
  const stepHref = (next: SheetStep) =>
    `${basePath}?member=${encodeURIComponent(member?.id ?? "")}${next === "actions" ? "" : `&step=${next}`}`;

  const canAsk = member !== null && !member.isMoneyHolder && !member.isPendingMoneyHolder && !member.isNameOnly && !isMoneyHolderLocked;
  const blocked = member ? removeBlock(member, t.sheet) : null;
  const current: SheetStep = step === "holder" && canAsk ? "holder" : step === "remove" && !blocked ? "remove" : "actions";

  const run = (action: () => Promise<ActionResult>, done: string, andClose = true) => {
    startTransition(async () => {
      const result = await action();
      if (result.ok) {
        setError(null);
        setToast(done);
        if (andClose) close();
        return;
      }
      setError(result.error === "forbidden" ? t.errors.forbidden : t.errors.failed);
    });
  };

  const name = member?.name ?? "";
  const title = current === "remove" ? format(t.remove.title, { name }) : current === "holder" ? format(t.holder.title, { name }) : name;

  return (
    <>
      <Sheet
        open={member !== null}
        onOpenChange={(open) => {
          if (!open) close();
        }}
        title={title}
        footer={
          current === "remove" && member ? (
            <div className="grid grid-cols-2 gap-3">
              <Button variant="secondary" onClick={() => router.replace(stepHref("actions"), { scroll: false })}>
                {t.remove.cancel}
              </Button>
              <Button
                icon={X}
                busy={pending}
                onClick={() => run(() => removeMemberAction({ tripId, memberId: member.id }), format(t.list.removed, { name }))}
              >
                {format(t.remove.confirm, { name })}
              </Button>
            </div>
          ) : current === "holder" && member ? (
            <Button
              block
              icon={Send}
              busy={pending}
              onClick={() => run(() => proposeMoneyHolderAction({ tripId, memberId: member.id }), format(t.list.requestSent, { name }))}
            >
              {format(t.holder.submit, { name })}
            </Button>
          ) : undefined
        }
      >
        {error ? <Banner live="alert" title={error} className="mt-3" /> : null}
        {member && current === "actions" ? (
          <>
            <div className="mt-2 flex items-center gap-3">
              <Avatar name={member.name} size="lg" still />
              <div>
                <p className="m-0 font-bold">{member.name}</p>
                {member.hasMoneyRecorded ? null : <p className="m-0 text-small text-ink-muted">{t.sheet.nothingRecorded}</p>}
              </div>
            </div>
            <List className="mt-3">
              {member.isMoneyHolder ? null : member.isPendingMoneyHolder ? (
                <ListRow
                  lead={<RowIcon icon={Clock} />}
                  title={format(t.sheet.pendingHolder, { name: member.name })}
                  sub={format(t.sheet.pendingHolderSub, { name: member.name })}
                />
              ) : isMoneyHolderLocked ? (
                <ListRow lead={<RowIcon icon={Lock} />} title={t.sheet.holderLocked} sub={t.sheet.holderLockedWhy} />
              ) : member.isNameOnly ? (
                <ListRow lead={<RowIcon icon={Lock} />} title={t.sheet.askHolder} sub={t.sheet.holderNeedsLine} />
              ) : (
                <ListRow
                  lead={<RowIcon icon={Wallet} />}
                  title={t.sheet.askHolder}
                  sub={holderName ? format(t.sheet.currentHolder, { name: holderName }) : undefined}
                  href={stepHref("holder")}
                  chevron
                />
              )}
              {blocked ? (
                <ListRow lead={<RowIcon icon={Lock} />} title={t.sheet.cantRemove} sub={blocked} />
              ) : (
                <ListRow
                  lead={<RowIcon icon={X} />}
                  title={format(t.sheet.remove, { name: member.name })}
                  sub={t.sheet.removeOk}
                  href={stepHref("remove")}
                  chevron
                />
              )}
            </List>
            {member.isPendingMoneyHolder ? (
              <Button
                variant="ghost"
                size="sm"
                busy={pending}
                className="mt-2"
                onClick={() => run(() => cancelMoneyHolderRequestAction({ tripId }), t.list.requestCancelled, false)}
              >
                {t.sheet.cancelRequest}
              </Button>
            ) : null}
          </>
        ) : null}
        {member && current === "remove" ? (
          <>
            <p className="m-0 mt-1">{format(t.remove.body, { name })}</p>
            <p className="m-0 mt-2 text-small text-ink-muted">{format(t.remove.undo, { name })}</p>
          </>
        ) : null}
        {member && current === "holder" ? (
          <>
            <p className="m-0 mt-1">{format(t.holder.help, { name })}</p>
            <p className="m-0 mt-2 text-small text-ink-muted">{t.holder.lockNote}</p>
          </>
        ) : null}
      </Sheet>
      <Toast message={toast} onDismiss={() => setToast("")} className="fixed inset-x-0 bottom-6 z-50" />
    </>
  );
}
