"use client";

import { format, type Strings } from ".";
import { useStrings } from "./client";

type Paths<T> = {
  [K in keyof T & string]: T[K] extends string ? K : T[K] extends readonly unknown[] ? never : `${K}.${Paths<T[K]>}`;
}[keyof T & string];

/** A dotted key of one UI text: "tp.busy", "leftMember.picker.groupHelp". */
export type MessageId = Paths<Strings>;

function lookup(strings: Strings, id: MessageId): string {
  let node: unknown = strings;
  for (const key of id.split(".")) node = (node as Record<string, unknown>)[key];
  return node as string;
}

/**
 * One UI text in the person's language, for components that render on both sides (no "use client"
 * of their own, so they can't call useStrings(), and they may sit inside a client component, so they
 * can't call getRequestStrings()). Text only: an attribute needs its owner to pass the words.
 */
export function Msg({ id, values }: { id: MessageId; values?: Record<string, string | number> }) {
  const text = lookup(useStrings(), id);
  return <>{values ? format(text, values) : text}</>;
}
