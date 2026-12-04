"use client";

import { useActionState } from "react";
import Link from "next/link";
import { Check, TriangleAlert } from "lucide-react";
import { Button, Icon, buttonVariants } from "@/components/tp";
import { cn } from "@/lib/utils";
import { getStrings } from "@/strings";
import type { AdvanceFormAction } from "./types";

export type AdvanceDecisionProps = {
  tripId: string;
  advanceId: string;
  /**
   * The approve Server Action. FormData: `tripId`, `advanceId`. On success it redirects with the
   * toast (`?approved=<advanceId>`). `forbidden` when it is no longer pending or the viewer can't
   * approve, `closed` when the Trip was Closed.
   */
  approveAction: AdvanceFormAction;
  /** Opens the reject sheet (`?reject=<advanceId>`). */
  rejectHref: string;
  /** The reject link's ID, so the closed sheet hands focus back to it. */
  rejectId?: string;
  size?: "sm" | "md";
};

/**
 * Approve in one tap, reject through the reason sheet: the same pair as the S14 Slip card, reject
 * (outline) first and the counted choice (solid) last. Approving can't hurt anyone that an edit
 * can't undo, so it has no confirm step; rejecting needs words for the payer.
 */
export function AdvanceDecision({ tripId, advanceId, approveAction, rejectHref, rejectId, size = "sm" }: AdvanceDecisionProps) {
  const t = getStrings().advances;
  const [state, formAction, isPending] = useActionState(approveAction, null);
  const error =
    state && !state.ok ? (state.error === "closed" ? t.closed : state.error === "forbidden" ? t.forbidden : t.failed) : null;

  return (
    <div className="mt-3.5">
      <form action={formAction} className="grid grid-cols-2 gap-3">
        <input type="hidden" name="tripId" value={tripId} />
        <input type="hidden" name="advanceId" value={advanceId} />
        <Link id={rejectId} href={rejectHref} scroll={false} className={cn(buttonVariants({ variant: "secondary", size }))}>
          {t.detail.decide.reject}
        </Link>
        <Button type="submit" size={size} icon={Check} busy={isPending} busyLabel={t.approve.saving}>
          {t.approve.submit}
        </Button>
      </form>
      {/* role=alert: the button the person pressed is still there, and they need to hear why nothing happened. */}
      {error ? (
        <p role="alert" className="m-0 mt-2 flex items-start gap-1.5 bg-tomato px-2.5 py-1.5 text-[13px] leading-[1.4] font-semibold text-on-tomato">
          <Icon icon={TriangleAlert} size={16} className="mt-px" />
          {error}
        </p>
      ) : null}
    </div>
  );
}
