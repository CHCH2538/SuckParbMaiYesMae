import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE } from "@/server/auth/cookies";
import { isPublicPath } from "@/server/auth/public-paths";
import { liffEndpointResponse } from "@/server/liff-endpoint";

/**
 * Fast check only: no session cookie on a private page → sign-in, then back to the same URL
 * (path + query, so invite links survive). Pages still verify the session with Appwrite.
 */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  // A liff.line.me link lands on the site root with ?liff.state=<path> (SUC-42).
  const liffEndpoint = liffEndpointResponse(request);
  if (liffEndpoint) return liffEndpoint;
  if (isPublicPath(pathname) || request.cookies.has(SESSION_COOKIE)) return NextResponse.next();
  const signIn = new URL("/sign-in", request.url);
  signIn.searchParams.set("returnTo", `${pathname}${search}`);
  return NextResponse.redirect(signIn);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|robots.txt).*)"],
};
