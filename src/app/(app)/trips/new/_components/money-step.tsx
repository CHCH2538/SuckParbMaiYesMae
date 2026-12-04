"use client";

import { useState } from "react";
import { Plus, X } from "lucide-react";
import { Amount, Avatar, Button, Field, IconButton, List, ListRow } from "@/components/tp";
import { parseBaht } from "@/domain/money";
import { maskPromptPayId, parsePromptPayId } from "@/domain/promptpay-id";
import { format, getStrings } from "@/strings";
import type { RoundDraft } from "./create-trip-steps";

type Props = {
  creatorName: string;
  promptPayId: string;
  onPromptPayIdChange: (value: string) => void;
  error?: string;
  rounds: RoundDraft[];
  onRoundsChange: (rounds: RoundDraft[]) => void;
  /** The message under a round's field, by its position. */
  roundError: (index: number, field: "amount" | "dueDate") => string | undefined;
};

/** What every Member pays across the planned rounds, while every amount reads as baht. */
function perPersonTotal(rounds: RoundDraft[]) {
  let total = 0;
  for (const round of rounds) {
    const satang = parseBaht(round.amount);
    if (satang === null) return null;
    total += satang;
  }
  return total;
}

/**
 * S03 money step. The Money holder is the creator: nobody else has joined yet. The PromptPay ID shows
 * masked (last 4 digits) whenever the field isn't being edited. Collection rounds (amount per person
 * and a due date) are optional; each becomes "เก็บเงินรอบที่ N" (SUC-10).
 */
export function MoneyStep({ creatorName, promptPayId, onPromptPayIdChange, error, rounds, onRoundsChange, roundError }: Props) {
  const t = getStrings().createTrip.money;
  const [editing, setEditing] = useState(false);
  const parsed = parsePromptPayId(promptPayId);
  const shown = editing || !parsed ? promptPayId : maskPromptPayId(parsed);
  const total = rounds.length > 0 ? perPersonTotal(rounds) : null;

  const change = (key: number, patch: Partial<RoundDraft>) =>
    onRoundsChange(rounds.map((round) => (round.key === key ? { ...round, ...patch } : round)));
  const add = () => onRoundsChange([...rounds, { key: Math.max(0, ...rounds.map((r) => r.key)) + 1, amount: "", dueDate: "" }]);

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

      <fieldset className="m-0 mt-6 min-w-0 border-0 p-0">
        <legend className="p-0 text-label">{t.rounds}</legend>
        {rounds.map((round, index) => {
          const title = format(t.round, { number: index + 1 });
          return (
            <div key={round.key} role="group" aria-label={title} className="mt-2.5 border-2 border-ink bg-surface-raised px-3 pt-1 pb-3.5">
              <div className="-mr-2 flex items-center justify-between text-[16px] leading-[1.3] font-bold">
                <span>{title}</span>
                <IconButton
                  icon={X}
                  label={format(t.removeRound, { number: index + 1 })}
                  onClick={() => onRoundsChange(rounds.filter((r) => r.key !== round.key))}
                />
              </div>
              <div className="grid grid-cols-2 gap-x-2.5 [&>*]:mt-1.5 [&>*]:min-w-0">
                <Field
                  label={t.roundAmount}
                  prefix="฿"
                  inputMode="decimal"
                  autoComplete="off"
                  value={round.amount}
                  onChange={(e) => change(round.key, { amount: e.target.value })}
                  error={roundError(index, "amount")}
                />
                <Field
                  label={t.roundDue}
                  type="date"
                  value={round.dueDate}
                  onChange={(e) => change(round.key, { dueDate: e.target.value })}
                  error={roundError(index, "dueDate")}
                />
              </div>
            </div>
          );
        })}
        <div className="mt-3">
          <Button variant="secondary" size="sm" icon={Plus} onClick={add}>
            {t.addRound}
          </Button>
        </div>
        {total !== null ? (
          <div className="mt-3.5 flex items-center justify-between gap-3 border-t-2 border-ink pt-2.5 text-[15px] leading-[1.4] font-semibold">
            <span>{t.total}</span>
            <Amount satang={total} />
          </div>
        ) : null}
        <p className="m-0 mt-2 text-small text-ink-muted">{t.roundsHelp}</p>
      </fieldset>
    </>
  );
}
