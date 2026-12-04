"use client";

import { useState, useTransition } from "react";
import { Check, Copy, Link as LinkIcon, Lock } from "lucide-react";
import { Banner, Button, buttonVariants, Field, ResultState, Toast } from "@/components/tp";
import type { ShareMessage } from "@/domain/share-cards";
import type { ActionResult } from "@/lib/action-result";
import { format, getStrings } from "@/strings";
import { ShareToGroupButton } from "../../_components/share-to-group-button";
import { createInviteLinkAction, turnOffInviteLinkAction } from "../actions";

type Props = {
  tripId: string;
  /**
   * The link to share while it is on; null while it is off or was never made. `messages` is the C1
   * card for LINE's share picker; `shareHref` is LINE's share URL, used where the picker can't open.
   */
  link: { url: string; shareHref: string; messages: ShareMessage[] } | null;
  /** off: it was turned off. none: no link was ever made. */
  state: "on" | "off" | "none";
  /** S04 "just created": the first view after S03 saved the Trip, with its first link. */
  created?: { tripName: string; tripHref: string };
};

/** S04 for the Trip creator: copy or share the link, turn it off, make a new one. */
export function InvitePanel({ tripId, link, state, created }: Props) {
  const t = getStrings().members;
  const [toast, setToast] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const run = (action: () => Promise<ActionResult>, done?: string) => {
    startTransition(async () => {
      const result = await action();
      if (result.ok) {
        setError(null);
        if (done) setToast(done);
        return;
      }
      setError(result.error === "forbidden" ? t.errors.forbidden : t.errors.failed);
    });
  };

  const copy = async () => {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link.url);
      setToast(t.invite.copied);
    } catch {
      // Clipboard blocked (old browser or no permission): the field is read-only text, select it by hand.
    }
  };

  return (
    <>
      {error ? <Banner live="alert" title={error} className="mt-4" /> : null}
      {created && state === "on" && link ? (
        <>
          <ResultState
            icon={Check}
            glyph="solid"
            title={t.invite.createdTitle}
            body={format(t.invite.createdBody, { name: created.tripName })}
            className="pt-[22px]"
          />
          <p className="m-0 mt-1.5 text-center text-small text-ink-muted">{t.invite.seesMembers}</p>
          <div className="mt-auto grid gap-3 pt-6">
            <ShareToGroupButton messages={link.messages} fallbackUrl={link.shareHref} label={t.invite.share} />
            <Button variant="secondary" icon={Copy} onClick={copy}>
              {t.invite.copy}
            </Button>
            <a href={created.tripHref} className={buttonVariants({ variant: "ghost" })}>
              {t.invite.goToTrip}
            </a>
          </div>
        </>
      ) : state === "on" && link ? (
        <>
          <Field
            label={t.invite.link}
            value={link.url}
            readOnly
            leadIcon={LinkIcon}
            help={t.invite.help}
            onFocus={(event) => event.target.select()}
          />
          <p className="m-0 mt-1.5 text-small text-ink-muted">{t.invite.seesMembers}</p>
          <div className="mt-1.5">
            <Button
              variant="ghost"
              size="sm"
              icon={Lock}
              busy={pending}
              onClick={() => run(() => turnOffInviteLinkAction({ tripId }))}
            >
              {t.invite.turnOff}
            </Button>
          </div>
          <div className="mt-auto grid grid-cols-2 gap-3 pt-6">
            <Button variant="secondary" icon={Copy} onClick={copy}>
              {t.invite.copy}
            </Button>
            <ShareToGroupButton messages={link.messages} fallbackUrl={link.shareHref} label={t.invite.share} />
          </div>
        </>
      ) : (
        <>
          {state === "off" ? (
            <Banner variant="info" icon={Lock} title={t.invite.offTitle} body={t.invite.offBody} className="mt-4" />
          ) : (
            <p className="m-0 mt-4">{t.invite.noneBody}</p>
          )}
          <div className="mt-auto pt-6">
            <Button
              block
              icon={LinkIcon}
              busy={pending}
              onClick={() => run(() => createInviteLinkAction({ tripId }), state === "off" ? t.invite.renewed : undefined)}
            >
              {state === "off" ? t.invite.renew : t.invite.create}
            </Button>
          </div>
        </>
      )}
      <Toast message={toast} onDismiss={() => setToast("")} className="fixed inset-x-0 bottom-6 z-50" />
    </>
  );
}
