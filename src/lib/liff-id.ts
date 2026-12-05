/** A LIFF ID as the LINE console issues it: the channel ID, a dash, 8 characters. */
const LIFF_ID = /^\d{10}-[A-Za-z0-9]{8}$/;

/**
 * Whether `NEXT_PUBLIC_LIFF_ID` (passed in) is a well-formed LIFF ID. Blank or malformed means "no LIFF":
 * the SDK never loads (src/lib/liff.ts) and the proxy never serves the LIFF endpoint (SUC-42).
 */
export function isLiffId(id: string | undefined): id is string {
  return id !== undefined && LIFF_ID.test(id);
}
