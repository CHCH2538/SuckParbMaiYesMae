import { Plug } from "lucide-react";
import { cn } from "@/lib/utils";
import { getStrings } from "@/strings/thai";
import { Pill } from "./pill";

export type ViaClaudeLabelProps = {
  className?: string;
};

/**
 * "ผ่าน Claude" on a Change history row (S08) whose change came through a Claude connection
 * (SUC-29, `change_history.via === "claude"`). A round outline pill in ink on surface, with the
 * plug of the consent screen: a fact about how the change was made, not a warning, so it carries no
 * colour meaning. The Member who connected Claude is still the row's actor.
 *
 * Dev's contract: render it after the row's time when the entry's `via` is `"claude"`, nothing
 * otherwise.
 */
export function ViaClaudeLabel({ className }: ViaClaudeLabelProps) {
  return (
    <Pill variant="line" icon={Plug} className={cn("h-6 border-ink bg-surface px-2 text-ink", className)}>
      {getStrings().claudeConnection.viaClaude}
    </Pill>
  );
}
