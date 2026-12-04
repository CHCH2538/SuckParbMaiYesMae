// LIFF, browser only, for one job: sending share cards with shareTargetPicker (SUC-42). Sign-in stays
// our server's LINE Login (ADR 0002), so this never calls liff.login() and never reads or sends a
// LIFF token. The SDK is imported on first use, so it stays out of the server bundle and first load.
// Any LIFF failure means "unavailable": the caller falls back to LINE's share URL.
import type { Liff } from "@line/liff";
import type { ShareMessage } from "@/domain/share-cards";

/** A LIFF ID as the LINE console issues it: the channel ID, a dash, 8 characters. */
const LIFF_ID = /^\d{10}-[A-Za-z0-9]{8}$/;

export type ShareResult = "sent" | "cancelled" | "unavailable";

let ready: Promise<Liff | null> | undefined;

/** The initialised SDK, once per page load; null without a well-formed LIFF ID or when init fails. */
function loadLiff(): Promise<Liff | null> {
  ready ??= (async () => {
    // Read here, not at module load, so it is inlined at build time and tests can set it.
    const liffId = process.env.NEXT_PUBLIC_LIFF_ID;
    if (typeof window === "undefined" || !liffId || !LIFF_ID.test(liffId)) return null;
    try {
      const { default: liff } = await import("@line/liff");
      await liff.init({ liffId });
      return liff;
    } catch {
      return null;
    }
  })();
  return ready;
}

function canShare(liff: Liff): boolean {
  try {
    // Logged in only when the page was opened through the liff.line.me URL (or the person logged in
    // to LIFF before); the endpoint URL opened directly in LINE's browser is not, even in the client.
    return liff.isLoggedIn() && liff.isApiAvailable("shareTargetPicker");
  } catch {
    return false;
  }
}

/** True when LINE's share picker can open here: inside LINE, or already logged in to LIFF. */
export async function canShareToLine(): Promise<boolean> {
  const liff = await loadLiff();
  return liff !== null && canShare(liff);
}

/** Opens LINE's share picker with the messages. The person picks a chat; LINE sends them as theirs. */
export async function shareToLine(messages: ShareMessage[]): Promise<ShareResult> {
  const liff = await loadLiff();
  if (!liff || !canShare(liff)) return "unavailable";
  try {
    // Our Flex builder's loose objects; LINE validates the JSON and fails the call if it is wrong.
    const result = await liff.shareTargetPicker(messages as Parameters<Liff["shareTargetPicker"]>[0]);
    return result ? "sent" : "cancelled";
  } catch {
    return "unavailable";
  }
}
