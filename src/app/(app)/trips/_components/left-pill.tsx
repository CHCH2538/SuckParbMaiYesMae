import { LogOut } from "lucide-react";
import { Pill, type PillProps } from "@/components/tp";
import { format, getStrings } from "@/strings";

/**
 * "ออกจากทริปแล้ว" (SUC-26), on every row that names a Left member: the Members list, pickers,
 * Balance rows and Collection rows. An outline pill with the door icon: a state in words, never
 * colour alone, and never the dashed "owes" or the tomato alert look (leaving is not a problem).
 */
export function LeftPill(props: Omit<PillProps, "variant" | "icon" | "children">) {
  return (
    <Pill icon={LogOut} {...props}>
      {getStrings().leftMember.pill}
    </Pill>
  );
}

/**
 * A Left member who still owes on a Collection: pay the Money holder directly, who records it. Null
 * without a Money holder name, so "{name}" never shows.
 */
export function leftPayNote(moneyHolderName: string): string | null {
  const name = moneyHolderName.trim();
  return name ? format(getStrings().leftMember.payNote, { name }) : null;
}

/** Left members' names in one line ("บอม, นุ่น"), for the picker and new Collection notes. */
export function joinNames(names: string[]): string {
  return names.join(getStrings().leftMember.nameJoin);
}
