"use client";

import { useEffect, useRef } from "react";
import { Plus, X } from "lucide-react";
import { Amount, Avatar, Button, Field, IconButton, List, ListRow } from "@/components/tp";
import { parseBaht } from "@/domain/money";
import { parsePromptPayId } from "@/domain/promptpay-id";
import { dateLabel } from "@/domain/dates";
import { format } from "@/strings/format";
import type { PromptPayEntry, ReadQr } from "../../_components/promptpay-entry";
import { PromptPayField } from "../../_components/promptpay-field";
import type { CollectionDraft } from "./create-trip-steps";
import { useLocale, useStrings } from "@/strings/client";

/** Where focus goes once the Collections list has re-rendered after an add or a remove. */
type FocusAfter = { kind: "amount" | "remove"; key: number } | { kind: "add" };

type Props = {
  creatorName: string;
  promptPay: PromptPayEntry;
  onPromptPayChange: (value: PromptPayEntry) => void;
  /** Reads a picked QR picture in the browser (SUC-48). */
  readQr: ReadQr;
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
 * S03 money step. The Money holder is the creator: nobody else has joined yet. Their PromptPay is typed
 * (masked to the last 4 digits whenever the field isn't being edited) or read from their own bank QR
 * and confirmed (SUC-48). Collections (amount per person
 * and a due date) are optional; each becomes "เก็บเงินรอบที่ N" (SUC-10).
 */
export function MoneyStep({ creatorName, promptPay, onPromptPayChange, readQr, error, collections, onCollectionsChange, collectionError }: Props) {
  const locale = useLocale();
  const t = useStrings().createTrip.money;
  const typedId = promptPay.kind === "typed" ? parsePromptPayId(promptPay.text) : null;
  const total = collections.length > 0 ? perPersonTotal(collections) : null;

  const listRef = useRef<HTMLFieldSetElement>(null);
  const focusAfter = useRef<FocusAfter | null>(null);

  // The pressed X unmounts on remove, and a new Collection starts below the fold: move focus on purpose.
  useEffect(() => {
    const target = focusAfter.current;
    if (!target) return;
    focusAfter.current = null;
    const selector =
      target.kind === "add" ? "[data-add-collection]" : `[data-collection-key="${target.key}"] [data-focus="${target.kind}"]`;
    listRef.current?.querySelector<HTMLElement>(selector)?.focus();
  }, [collections]);

  const change = (key: number, patch: Partial<CollectionDraft>) =>
    onCollectionsChange(collections.map((collection) => (collection.key === key ? { ...collection, ...patch } : collection)));
  const add = () => {
    const key = Math.max(0, ...collections.map((c) => c.key)) + 1;
    focusAfter.current = { kind: "amount", key };
    onCollectionsChange([...collections, { key, amount: "", dueDate: "" }]);
  };
  // After a remove, focus the X of the Collection before it (or the new first one), else Add.
  const remove = (index: number) => {
    const rest = collections.filter((_, i) => i !== index);
    const next = rest[Math.max(0, index - 1)];
    focusAfter.current = next ? { kind: "remove", key: next.key } : { kind: "add" };
    onCollectionsChange(rest);
  };

  return (
    <>
      <div className="mt-4 grid gap-1.5">
        <span className="text-label">{t.holder}</span>
        <List>
          <ListRow lead={<Avatar name={creatorName} size="sm" />} title={format(t.holderName, { name: creatorName })} />
        </List>
        <p className="m-0 text-small text-ink-muted">{t.holderHelp}</p>
      </div>
      <PromptPayField
        value={promptPay}
        onChange={onPromptPayChange}
        readQr={readQr}
        label={t.promptPay}
        placeholder={t.promptPayPlaceholder}
        help={typedId?.kind === "national-id" ? t.promptPayNationalId : t.promptPayHelp}
        error={error}
      />

      <fieldset ref={listRef} className="m-0 mt-6 min-w-0 border-0 p-0">
        <legend className="p-0 text-label">{t.collections}</legend>
        {collections.map((collection, index) => {
          const title = format(t.collection, { number: index + 1 });
          return (
            <div
              key={collection.key}
              role="group"
              aria-label={title}
              data-collection-key={collection.key}
              className="@container mt-2.5 border-2 border-ink bg-surface-raised px-3 pt-1 pb-3.5"
            >
              <div className="-mr-2 flex items-center justify-between text-body leading-[1.3] font-bold">
                <span>{title}</span>
                <IconButton
                  icon={X}
                  label={format(t.removeCollection, { number: index + 1 })}
                  data-focus="remove"
                  onClick={() => remove(index)}
                />
              </div>
              {/* One column on phones: a native date input needs about 170px to show a whole date. Two
                  columns once the row is wide enough for both. */}
              <div className="grid grid-cols-1 gap-x-2.5 @min-[22rem]:grid-cols-2 [&>*]:mt-1.5 [&>*]:min-w-0 [&>*]:grid-cols-[minmax(0,1fr)] [&>*>span]:px-2.5">
                <Field
                  label={t.collectionAmount}
                  prefix="฿"
                  inputMode="decimal"
                  autoComplete="off"
                  value={collection.amount}
                  data-focus="amount"
                  onChange={(e) => change(collection.key, { amount: e.target.value })}
                  error={collectionError(index, "amount")}
                />
                <Field
                  label={t.collectionDue}
                  type="date"
                  value={collection.dueDate}
                  onChange={(e) => change(collection.key, { dueDate: e.target.value })}
                  help={dateLabel(collection.dueDate, locale)}
                  error={collectionError(index, "dueDate")}
                />
              </div>
            </div>
          );
        })}
        <div className="mt-3">
          <Button variant="secondary" size="sm" icon={Plus} onClick={add} data-add-collection="">
            {t.addCollection}
          </Button>
        </div>
        {/* Kept mounted so a changed total is read out. */}
        <div aria-live="polite" aria-atomic="true">
          {total !== null ? (
            <div className="mt-3.5 flex items-center justify-between gap-3 border-t-2 border-ink pt-2.5 text-[15px] leading-[1.4] font-semibold">
              <span>{t.total}</span>
              <Amount satang={total} />
            </div>
          ) : null}
        </div>
        <p className="m-0 mt-2 text-small text-ink-muted">{t.collectionsHelp}</p>
      </fieldset>
    </>
  );
}
