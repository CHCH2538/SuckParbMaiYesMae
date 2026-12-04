/**
 * A liff.line.me link (`https://liff.line.me/<LIFF ID>/trips/x`) opens the LIFF endpoint, the site
 * root, with the rest of the path in `?liff.state=`. Nothing on `/` starts the LIFF SDK, so the proxy
 * sends the person straight on. Only a path on this site is followed: anything else is dropped.
 */
const BASE = "https://same-site.invalid";

export function liffStateTarget(search: URLSearchParams): string | null {
  const state = search.get("liff.state");
  if (!state || !state.startsWith("/") || state.startsWith("//") || state.includes("\\")) return null;
  let url: URL;
  try {
    url = new URL(state, BASE);
  } catch {
    return null;
  }
  if (url.origin !== BASE) return null;
  const target = `${url.pathname}${url.search}${url.hash}`;
  return target === "/" ? null : target;
}
