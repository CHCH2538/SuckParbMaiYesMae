"use client";

import { useActionState } from "react";
import { ArchiveRestore } from "lucide-react";
import { Button } from "@/components/tp";
import { cn } from "@/lib/utils";
import { getStrings } from "@/strings";
import type { FormAction } from "../[tripId]/collections/_components/types";

export type UnarchiveButtonProps = {
  /**
   * Bound to the Trip, sends no fields. Trip creator only. On success it redirects to the Trip home
   * with the "เอาทริปกลับมาแล้ว" toast.
   */
  action: FormAction;
  block?: boolean;
  className?: string;
};

/** "เอาทริปกลับมา": one press, no confirm. Bringing a Trip back loses nothing. */
export function UnarchiveButton({ action, block, className }: UnarchiveButtonProps) {
  const t = getStrings().tripLifecycle;
  const [state, formAction, isPending] = useActionState(action, null);
  const error = state?.ok === false ? (state.error === "forbidden" ? t.forbidden : t.settings.unarchiveFailed) : null;
  return (
    <form action={formAction} className={cn("grid justify-items-start gap-2", block && "justify-items-stretch", className)}>
      <Button type="submit" variant="secondary" size={block ? "md" : "sm"} block={block} icon={ArchiveRestore} busy={isPending} busyLabel={t.settings.unarchivePending}>
        {t.settings.unarchive}
      </Button>
      {error ? (
        <p role="alert" className="m-0 text-small font-semibold">
          {error}
        </p>
      ) : null}
    </form>
  );
}
