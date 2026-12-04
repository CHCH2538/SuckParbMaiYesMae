"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Clock, Lock, Send, Wallet, X } from "lucide-react";
import { Avatar, Banner, Button, List, ListRow, RowIcon, Sheet, Toast } from "@/components/tp";
import type { ActionResult } from "@/lib/action-result";
import type { MemberView } from "@/server/data/members";
import { format, getStrings } from "@/strings";
import { cancelMoneyHolderRequestAction, proposeMoneyHolderAction, removeMemberAction } from "../actions";

export type SheetStep = "actions" | "remove" | "holder";

/** The Member rows' links on the Members screen, by Member id (not the sheet's own step links). */
function memberRowLinks(): Map<string, HTMLAnchorElement> {
  const rows = new Map<string, HTMLAnchorElement>();
  for (const link of document.querySelectorAll<HTMLAnchorElement>('main a[href*="?member="]')) {
    const query = new URL(link.href).searchParams;
    const id = query.get("member");
    if (id && !query.has("step")) rows.set(id, link);
  }
  return rows;
}

/** Runs `then` once no sheet is left on screen (vaul keeps it mounted while it slides away). */
function whenSheetGone(then: () => void): () => void {
  const started = Date.now();
  const timer = setInterval(() => {
    if (document.querySelector('[data-slot="drawer-content"]') && Date.now() - started < 1500) return;
    clearInterval(timer);
    then();
  }, 50);
  return () => clearInterval(timer);
}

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
  /** The open Member and the rows around theirs, so focus has somewhere to go if theirs is removed. */
  const opened = useRef<{ id: string; next?: string; previous?: string } | null>(null);
  /** A confirmation waiting for the sheet to go: under it, the toast is hidden and never read out. */
  const doneMessage = useRef("");
  const memberId = member?.id ?? null;

  // The sheet opens from the URL, so there is no trigger for it to give focus back to. On close,
  // focus the Member's row (or the next one, if they were removed), then show the confirmation.
  useEffect(() => {
    if (memberId) {
      const ids = [...memberRowLinks().keys()];
      const at = ids.indexOf(memberId);
      opened.current = { id: memberId, next: ids[at + 1], previous: at > 0 ? ids[at - 1] : undefined };
      return;
    }
    const was = opened.current;
    if (!was) return;
    opened.current = null;
    return whenSheetGone(() => {
      const rows = memberRowLinks();
      const fallback = [was.id, was.next, was.previous].find((id) => id !== undefined && rows.has(id));
      if (fallback) rows.get(fallback)?.focus();
      if (doneMessage.current) {
        setToast(doneMessage.current);
        doneMessage.current = "";
      }
    });
  }, [memberId]);

  const close = () => {
    setError(null);
    router.replace(basePath, { scroll: false });
  };
  const stepHref = (next: SheetStep) =>
    `${basePath}?member=${encodeURIComponent(member?.id ?? "")}${next === "actions" ? "" : `&step=${next}`}`;

  const canAsk = member !== null && !member.isMoneyHolder && !member.isPendingMoneyHolder && !member.isNameOnly && !isMoneyHolderLocked;
  const blocked = member ? removeBlock(member, t.sheet) : null;
  const current: SheetStep = step === "holder" && canAsk ? "holder" : step === "remove" && !blocked ? "remove" : "actions";

  // Opening the sheet puts focus in it (Sheet's autoFocus, #70). A step change inside the open sheet
  // swaps out the row that was pressed, so give focus to the new step: Cancel on remove (the safe
  // choice), the request button on holder, and back on the list, the row for the step just left.
  const cancelRemoveRef = useRef<HTMLButtonElement>(null);
  const holderSubmitRef = useRef<HTMLButtonElement>(null);
  const shownStep = useRef<{ id: string; step: SheetStep } | null>(null);
  useEffect(() => {
    const was = shownStep.current;
    shownStep.current = memberId ? { id: memberId, step: current } : null;
    if (!memberId || !was || was.id !== memberId || was.step === current) return;
    if (current === "remove") cancelRemoveRef.current?.focus();
    else if (current === "holder") holderSubmitRef.current?.focus();
    else {
      const href = `${basePath}?member=${encodeURIComponent(memberId)}&step=${was.step}`;
      [...document.querySelectorAll<HTMLAnchorElement>('[data-slot="drawer-content"] a')]
        .find((link) => link.getAttribute("href") === href)
        ?.focus();
    }
  }, [memberId, current, basePath]);

  // Every action ends by closing the sheet; its confirmation shows once the sheet has gone.
  const run = (action: () => Promise<ActionResult>, done: string) => {
    startTransition(async () => {
      const result = await action();
      if (result.ok) {
        setError(null);
        doneMessage.current = done;
        close();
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
              <Button ref={cancelRemoveRef} variant="secondary" onClick={() => router.replace(stepHref("actions"), { scroll: false })}>
                {t.remove.cancel}
              </Button>
              <Button
                variant="danger"
                icon={X}
                busy={pending}
                onClick={() => run(() => removeMemberAction({ tripId, memberId: member.id }), format(t.list.removed, { name }))}
              >
                {format(t.remove.confirm, { name })}
              </Button>
            </div>
          ) : current === "holder" && member ? (
            <Button
              ref={holderSubmitRef}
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
                onClick={() => run(() => cancelMoneyHolderRequestAction({ tripId }), t.list.requestCancelled)}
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
      <Toast message={toast} onDismiss={() => setToast("")} />
    </>
  );
}
