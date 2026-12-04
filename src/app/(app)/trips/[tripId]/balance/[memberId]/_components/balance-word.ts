import type { Satang } from "@/domain/money";

export type BalanceWord = "owed" | "owes" | "even";

/** The word that goes with a Balance's sign (GLOSSARY Balance: + is owed money, − owes). */
export function balanceWord(satang: Satang): BalanceWord {
  return satang > 0 ? "owed" : satang < 0 ? "owes" : "even";
}
