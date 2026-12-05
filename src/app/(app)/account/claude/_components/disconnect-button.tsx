"use client";

import { useActionState } from "react";
import { Unplug } from "lucide-react";
import { Button } from "@/components/tp";
import type { ActionResult } from "@/lib/action-result";
import { getStrings } from "@/strings";

export type DisconnectButtonProps = {
  /** Sent as the form's hidden `grantId`. */
  grantId: string;
  /** The connection's name, so a screen reader hears which one the button ends. */
  label: string;
  action: (state: ActionResult | null, formData: FormData) => Promise<ActionResult>;
};

/** "ยกเลิกการเชื่อม": one press, no confirm. Connecting again from Claude loses nothing. */
export function DisconnectButton({ grantId, label, action }: DisconnectButtonProps) {
  const t = getStrings().claudeConnection.settings;
  const [state, formAction, isPending] = useActionState(action, null);
  return (
    <form action={formAction} className="grid justify-items-end gap-1">
      <input type="hidden" name="grantId" value={grantId} />
      <Button type="submit" variant="secondary" size="sm" icon={Unplug} busy={isPending} busyLabel={t.disconnecting} aria-label={`${t.disconnect} ${label}`}>
        {t.disconnect}
      </Button>
      {state?.ok === false ? (
        <p role="alert" className="m-0 text-small font-semibold">
          {t.disconnectFailed}
        </p>
      ) : null}
    </form>
  );
}
