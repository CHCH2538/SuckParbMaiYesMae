import { NextResponse, type NextRequest } from "next/server";
import { LOGIN_REQUEST_COOKIE } from "@/server/auth/login-request";
import { completeWebLogin } from "@/server/auth/web-login";

export const dynamic = "force-dynamic";

/** LINE Login redirects here. Success goes to the page the person wanted; anything else back to sign-in. */
export async function GET(request: NextRequest) {
  const result = await completeWebLogin({
    origin: request.nextUrl.origin,
    searchParams: request.nextUrl.searchParams,
    cookieValue: request.cookies.get(LOGIN_REQUEST_COOKIE)?.value,
    userAgent: request.headers.get("user-agent"),
  });

  const target =
    result.outcome === "signed-in"
      ? new URL(result.returnTo, request.nextUrl.origin)
      : new URL(`/sign-in?${new URLSearchParams({ error: result.outcome, returnTo: result.returnTo })}`, request.nextUrl.origin);

  const response = NextResponse.redirect(target, 303);
  response.cookies.delete({ name: LOGIN_REQUEST_COOKIE, path: "/auth/line" });
  return response;
}
