import { Share2 } from "lucide-react";
import { buttonVariants, Icon } from "@/components/tp";
import { getStrings } from "@/strings";

/**
 * S08 created: "แชร์ในกลุ่ม". Opens LINE's share screen with the message filled in, so the person picks
 * the Trip's group and LINE sends it as their own message (no bot quota). LINE's share URL, as on
 * the Invite page; LIFF shareTargetPicker replaces it once LIFF is set up. No state, so no "use client".
 */
export function ShareToGroupButton({ text }: { text: string }) {
  return (
    <a
      href={`https://line.me/R/share?text=${encodeURIComponent(text)}`}
      target="_blank"
      rel="noopener noreferrer"
      className={buttonVariants({ variant: "line", block: true })}
    >
      <Icon icon={Share2} />
      <span>{getStrings().collections.share.button}</span>
    </a>
  );
}
