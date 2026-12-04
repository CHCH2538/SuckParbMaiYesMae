"use client";

import { useState } from "react";
import { Avatar, Field, List, ListRow } from "@/components/tp";
import { maskPromptPayId, parsePromptPayId } from "@/domain/promptpay-id";
import { format, getStrings } from "@/strings";

type Props = {
  creatorName: string;
  promptPayId: string;
  onPromptPayIdChange: (value: string) => void;
  error?: string;
};

/**
 * S03 money step. The Money holder is the creator: nobody else has joined yet. The PromptPay ID shows
 * masked (last 4 digits) whenever the field isn't being edited. Collections come later (SUC-10).
 */
export function MoneyStep({ creatorName, promptPayId, onPromptPayIdChange, error }: Props) {
  const t = getStrings().createTrip.money;
  const [editing, setEditing] = useState(false);
  const parsed = parsePromptPayId(promptPayId);
  const shown = editing || !parsed ? promptPayId : maskPromptPayId(parsed);

  return (
    <>
      <div className="mt-4 grid gap-1.5">
        <span className="text-label">{t.holder}</span>
        <List>
          <ListRow lead={<Avatar name={creatorName} size="sm" />} title={format(t.holderName, { name: creatorName })} />
        </List>
        <p className="m-0 text-small text-ink-muted">{t.holderHelp}</p>
      </div>
      <Field
        label={t.promptPay}
        value={shown}
        onChange={(e) => onPromptPayIdChange(e.target.value)}
        onFocus={() => setEditing(true)}
        onBlur={() => setEditing(false)}
        inputMode="numeric"
        autoComplete="off"
        placeholder={t.promptPayPlaceholder}
        help={parsed?.kind === "national-id" ? t.promptPayNationalId : t.promptPayHelp}
        error={error}
      />
    </>
  );
}
