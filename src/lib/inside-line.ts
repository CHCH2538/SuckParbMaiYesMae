/**
 * LINE's in-app browser (incl. LIFF) puts " Line/<version>" in its user agent. Read on the server
 * from the request headers only: sign-in skips its screen there, and My Trips hides sign-out.
 */
export function isInsideLine(userAgent: string | null): boolean {
  return userAgent !== null && / Line\//i.test(userAgent);
}
