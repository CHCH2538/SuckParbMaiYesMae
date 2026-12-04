// Shared, pure helpers for the expense screens (no "use client": the form and the detail both use them).
import { BedDouble, CupSoda, Shapes, Tag, Ticket, TrainFront, Utensils, type LucideIcon } from "lucide-react";
import { formatBaht, type Satang } from "@/domain/money";
import { shareRange, type Share } from "@/domain/split";
import { format, getStrings } from "@/strings";
import type { DefaultCategoryKey, ExpenseCategory, ExpenseMember } from "./types";

const CATEGORY_ICONS: Record<DefaultCategoryKey, LucideIcon> = {
  food: Utensils,
  drinks: CupSoda,
  stay: BedDouble,
  transport: TrainFront,
  activities: Ticket,
  other: Shapes,
};

/** The six defaults have their own icon; a category the Trip creator added gets a tag. */
export function categoryIcon(category: Pick<ExpenseCategory, "defaultKey">): LucideIcon {
  return category.defaultKey ? CATEGORY_ICONS[category.defaultKey] : Tag;
}

/** "นุ่น" or "นุ่น (ฉัน)". */
export function memberLabel(member: ExpenseMember): string {
  return member.isViewer ? format(getStrings().expenses.viewer, { name: member.displayName }) : member.displayName;
}

/** "฿990", or "฿14.85–฿14.86" when the leftover satang make the shares 1 satang apart. */
export function perPersonText(shares: readonly Share[]): string {
  const { min, max } = shareRange(shares);
  return min === max ? formatBaht(min) : `${formatBaht(min)}–${formatBaht(max)}`;
}

/** "หาร 6 คน · คนละ ฿990" or "หาร 4 คน · คนละ ฿14.85–฿14.86". */
export function splitLine(shares: readonly Share[]): string {
  const t = getStrings().expenses.split;
  const { min, max } = shareRange(shares);
  return min === max
    ? format(t.even, { count: shares.length, amount: formatBaht(min) })
    : format(t.uneven, { count: shares.length, min: formatBaht(min), max: formatBaht(max) });
}

/** The baht text for a Satang amount, as a person would type it: 150000 → "1,500", 1485 → "14.85". */
export function bahtText(satang: Satang): string {
  return formatBaht(satang).replace("฿", "");
}

/** Category names match after trim and NFC, ignoring case (the server's rule for duplicates). */
export function categoryKey(name: string): string {
  return name.normalize("NFC").trim().toLocaleLowerCase();
}
