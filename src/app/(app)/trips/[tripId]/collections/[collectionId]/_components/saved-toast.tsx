"use client";

import { useCallback, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Toast } from "@/components/tp";

export type SavedToastProps = {
  /** The one line: "บันทึกแล้ว กายจ่าย ฿5,000", "ลบเก็บเงินรอบที่ 2 แล้ว". */
  message: string;
  /**
   * The same screen without the query that asked for the toast (`?recorded=`, `?deleted=`).
   * Defaults to the current path with no query.
   */
  clearHref?: string;
};

/**
 * A one-time confirmation that travels in the URL, because the Server Action redirects. Shows the
 * Toast, and when it leaves, replaces the URL with `clearHref` so a reload or Back doesn't show it
 * again. (Replacing straight away would re-render the page without the toast before anyone read it.)
 */
export function SavedToast({ message, clearHref }: SavedToastProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [shown, setShown] = useState(message);
  // A new message (another save on the same screen) shows again.
  const [seen, setSeen] = useState(message);
  if (message !== seen) {
    setSeen(message);
    setShown(message);
  }

  const href = clearHref ?? pathname;
  const dismiss = useCallback(() => {
    setShown("");
    router.replace(href, { scroll: false });
  }, [router, href]);

  return <Toast message={shown} onDismiss={dismiss} className="fixed inset-x-0 bottom-6 z-50" />;
}
