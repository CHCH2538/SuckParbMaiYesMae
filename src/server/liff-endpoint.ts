import { NextResponse, type NextRequest } from "next/server";
import { isInsideLine } from "@/lib/inside-line";
import { isLiffId } from "@/lib/liff-id";
import { liffStateTarget } from "@/lib/liff-state";

/** The route that holds the client entry. Served in place of `/`, so the address bar keeps `liff.state`. */
export const LIFF_ENTRY_PATH = "/liff-endpoint";

/**
 * The proxy's answer to a liff.line.me link, which lands on the site root with `?liff.state=<path>`
 * (SUC-42, ADR 0003). Null for any other request, which the proxy handles as usual.
 *
 * Inside LINE, with a LIFF ID: `/` serves only the client entry (src/app/liff-endpoint), which shows no
 * data, reads no session and sets no cookie, and starts LIFF there so the SDK keeps its session.
 * Elsewhere: straight to the target in one hop, as before. Referrer-Policy for every response to `/`
 * with `liff.state` is set in next.config.ts.
 *
 * `requestHeaders` go on to the entry page, as the proxy's NextResponse.next() passes them (SUC-58's
 * CSP nonce rides on them, so Next can stamp the entry's scripts).
 */
export function liffEndpointResponse(request: NextRequest, requestHeaders: Headers = request.headers): NextResponse | null {
  const { pathname, searchParams } = request.nextUrl;
  if (pathname !== "/" || !searchParams.has("liff.state")) return null;
  if (isInsideLine(request.headers.get("user-agent")) && isLiffId(process.env.NEXT_PUBLIC_LIFF_ID)) {
    return NextResponse.rewrite(new URL(LIFF_ENTRY_PATH, request.url), { request: { headers: requestHeaders } });
  }
  const target = liffStateTarget(searchParams);
  return target ? NextResponse.redirect(new URL(target, request.url)) : null;
}
