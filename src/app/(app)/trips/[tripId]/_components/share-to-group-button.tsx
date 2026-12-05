"use client";

import { useEffect, useState } from "react";
import { Check, Share2, X } from "lucide-react";
import { Button, buttonVariants, Icon, Toast } from "@/components/tp";
import type { ShareMessage } from "@/domain/share-cards";
import { canShareToLine, shareToLine } from "@/lib/liff";
import { cn } from "@/lib/utils";
import { useStrings } from "@/strings/client";

type Props = {
  /** What LINE sends with shareTargetPicker: a share card (C1, C2...) or text. */
  messages: ShareMessage[];
  /** LINE's share URL (https://line.me/R/share?text=...), for anywhere the picker can't open. */
  fallbackUrl: string;
  label: string;
  className?: string;
  /**
   * Hands the result line to the screen's own toast instead of showing one here, so a screen with
   * its own toast (S04) never stacks two at the same spot (A-30). `isSent` false: nothing went out.
   */
  onResult?: (result: { message: string; isSent: boolean }) => void;
};

/**
 * "แชร์ในกลุ่ม": LIFF shareTargetPicker inside LINE, so the card goes out as the person's own
 * message; everywhere else (and until LIFF answers) a plain link to LINE's share URL.
 */
export function ShareToGroupButton({ messages, fallbackUrl, label, className, onResult }: Props) {
  const t = useStrings().share;
  const [canShare, setCanShare] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ message: string; isSent: boolean } | null>(null);

  useEffect(() => {
    let isLive = true;
    canShareToLine().then((ok) => {
      if (isLive) setCanShare(ok);
    });
    return () => {
      isLive = false;
    };
  }, []);

  const share = async () => {
    setBusy(true);
    const result = await shareToLine(messages);
    setBusy(false);
    // A picker that failed now won't work on a second try either: offer the share link instead.
    if (result === "unavailable") setCanShare(false);
    const next = result === "sent" ? { message: t.sent, isSent: true } : { message: t.cancelled, isSent: false };
    if (onResult) onResult(next);
    else setFeedback(next);
  };

  return (
    <>
      {canShare ? (
        <Button variant="line" icon={Share2} busy={busy} busyLabel={t.opening} onClick={share} className={className}>
          {label}
        </Button>
      ) : (
        <a href={fallbackUrl} target="_blank" rel="noopener noreferrer" className={cn(buttonVariants({ variant: "line" }), className)}>
          <Icon icon={Share2} />
          <span>{label}</span>
        </a>
      )}
      {onResult ? null : (
        <Toast message={feedback?.message} icon={feedback?.isSent === false ? X : Check} onDismiss={() => setFeedback(null)} />
      )}
    </>
  );
}
