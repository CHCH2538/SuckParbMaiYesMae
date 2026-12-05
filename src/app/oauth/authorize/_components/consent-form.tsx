"use client";

import { useActionState, useState } from "react";
import { Banner, Button, CheckChoices } from "@/components/tp";
import type { ActionResult } from "@/lib/action-result";
import { getStrings } from "@/strings";

type FormAction = (state: ActionResult | null, formData: FormData) => Promise<ActionResult>;

export type ConsentFormProps = {
  /** Allow and Deny, with the request's parameters bound on the server. */
  allowAction: FormAction;
  denyAction: FormAction;
  /** The client asked for trips:write: show the tick box (off until the person ticks it). */
  asksWrite: boolean;
};

function errorOf(state: ActionResult | null): string | null {
  const t = getStrings().claudeConnection.consent;
  if (!state || state.ok) return null;
  if (state.error !== "invalid") return t.failed;
  const issue = state.issues[0];
  if (issue?.code === "too_many_connections") return t.tooMany;
  if (issue?.code === "rate_limited") return t.rateLimited;
  return t.invalid.body;
}

/** SUC-29 consent: the write box (if asked), then Allow and Deny. Asked every time, never skipped. */
export function ConsentForm({ allowAction, denyAction, asksWrite }: ConsentFormProps) {
  const t = getStrings().claudeConnection.consent;
  const [write, setWrite] = useState<string[]>([]);
  const [allowState, allow, allowing] = useActionState(allowAction, null);
  const [denyState, deny, denying] = useActionState(denyAction, null);
  const error = errorOf(allowState) ?? errorOf(denyState);
  return (
    <div className="mt-auto grid gap-3 pt-space-6">
      {error ? <Banner live="alert" title={error} /> : null}
      <form action={allow} className="grid gap-3">
        {asksWrite ? (
          <>
            <CheckChoices
              label={t.writeLabel}
              layout="list"
              options={[{ value: "write", label: t.writeLabel, sub: t.writeSub }]}
              value={write}
              onValueChange={setWrite}
            />
            {write.includes("write") ? <input type="hidden" name="write" value="on" /> : null}
          </>
        ) : null}
        <Button type="submit" block busy={allowing} busyLabel={t.allowing} disabled={denying}>
          {t.allow}
        </Button>
      </form>
      <form action={deny} className="grid">
        <Button type="submit" variant="secondary" block busy={denying} disabled={allowing}>
          {t.deny}
        </Button>
      </form>
    </div>
  );
}
