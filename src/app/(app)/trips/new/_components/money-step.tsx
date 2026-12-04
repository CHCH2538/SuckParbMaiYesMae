"use client";

import { useState } from "react";
import { Plus, X } from "lucide-react";
import { Amount, Avatar, Button, Field, IconButton, List, ListRow } from "@/components/tp";
import { parseBaht } from "@/domain/money";
import { maskPromptPayId, parsePromptPayId } from "@/domain/promptpay-id";
import { format, getStrings } from "@/strings";
import type { CollectionDraft } from "./create-trip-steps";

type Props = {
  creatorName: string;
  promptPayId: string;
  onPromptPayIdChange: (value: string) => void;
  error?: string;
  collections: CollectionDraft[];
  onCollectionsChange: (collections: CollectionDraft[]) => void;
  /** The message under a collection's field, by its position. */
  collectionError: (index: number, field: "amount" | "dueDate") => string | undefined;
};

/**
 * What every Member pays across the planned Collections: a preview only, the server parses again.
 * A Collection still blank (just added) doesn't hide the line; one that doesn't read as baht does.
 */
function perPersonTotal(collections: CollectionDraft[]) {
  let total = 0;
  let counted = 0;
  for (const collection of collections) {
    if (!collection.amount.trim()) continue;
    const satang = parseBaht(collection.amount);
    if (satang === null) return null;
    total += satang;
    counted += 1;
  }
  return counted > 0 ? total : null;
}

/**
 * S03 money step. The Money holder is the creator: nobody else has joined yet. The PromptPay ID shows
 * masked (last 4 digits) whenever the field isn't being edited. Collections (amount per person
 * and a due date) are optional; each becomes "เก็บเงินรอบที่ N" (SUC-10).
 */
export function MoneyStep({ creatorName, promptPayId, onPromptPayIdChange, error, collections, onCollectionsChange, collectionError }: Props) {
  const t = getStrings().createTrip.money;
  const [editing, setEditing] = useState(false);
  const parsed = parsePromptPayId(promptPayId);
  const shown = editing || !parsed ? promptPayId : maskPromptPayId(parsed);
  const total = collections.length > 0 ? perPersonTotal(collections) : null;

  const change = (key: number, patch: Partial<CollectionDraft>) =>
    onCollectionsChange(collections.map((collection) => (collection.key === key ? { ...collection, ...patch } : collection)));
  const add = () => onCollectionsChange([...collections, { key: Math.max(0, ...collections.map((c) => c.key)) + 1, amount: "", dueDate: "" }]);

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
        <legend className="p-0 text-label">{t.collections}</legend>
        {collections.map((collection, index) => {
          const title = format(t.collection, { number: index + 1 });
          return (
            <div key={collection.key} role="group" aria-label={title} className="mt-2.5 border-2 border-ink bg-surface-raised px-3 pt-1 pb-3.5">
              <div className="-mr-2 flex items-center justify-between text-[16px] leading-[1.3] font-bold">
                <span>{title}</span>
                <IconButton
                  icon={X}
                  label={format(t.removeCollection, { number: index + 1 })}
                  onClick={() => onCollectionsChange(collections.filter((c) => c.key !== collection.key))}
                />
              </div>
              <div className="grid grid-cols-2 gap-x-2.5 [&>*]:mt-1.5 [&>*]:min-w-0 [&>*]:grid-cols-[minmax(0,1fr)] [&>*>span]:px-2.5">
                <Field
                  label={t.collectionAmount}
                  prefix="฿"
                  inputMode="decimal"
                  autoComplete="off"
                  value={collection.amount}
                  onChange={(e) => change(collection.key, { amount: e.target.value })}
                  error={collectionError(index, "amount")}
                />
                <Field
                  label={t.collectionDue}
                  type="date"
                  value={collection.dueDate}
                  onChange={(e) => change(collection.key, { dueDate: e.target.value })}
                  error={collectionError(index, "dueDate")}
                />
              </div>
            </div>
          );
        })}
        <div className="mt-3">
          <Button variant="secondary" size="sm" icon={Plus} onClick={add}>
            {t.addCollection}
          </Button>
        </div>
        {total !== null ? (
          <div className="mt-3.5 flex items-center justify-between gap-3 border-t-2 border-ink pt-2.5 text-[15px] leading-[1.4] font-semibold">
            <span>{t.total}</span>
            <Amount satang={total} />
          </div>
        ) : null}
        <p className="m-0 mt-2 text-small text-ink-muted">{t.collectionsHelp}</p>
      </fieldset>
    </>
  );
}
