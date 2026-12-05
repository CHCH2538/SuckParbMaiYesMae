import { NextResponse, type NextRequest } from "next/server";
import { LOGIN_REQUEST_COOKIE, LOGIN_REQUEST_MAX_AGE_SECONDS } from "@/server/auth/login-request";
import { safeReturnTo } from "@/server/auth/return-to";
import { beginWebLogin } from "@/server/auth/web-login";

export const dynamic = "force-dynamic";

/** Sends the browser to LINE Login. `fresh=1`: a fresh sign-in (fresh-sign-in.ts), LINE's screen always shows. */
export async function GET(request: NextRequest) {
  const returnTo = safeReturnTo(request.nextUrl.searchParams.get("returnTo"));
  const forceLogin = request.nextUrl.searchParams.get("fresh") === "1";
  let login;
  try {
    login = await beginWebLogin(request.nextUrl.origin, returnTo, undefined, { forceLogin });
  } catch (error) {
    console.error("Sign-in start failed:", error instanceof Error ? error.message : "unknown error");
    const signIn = new URL(`/sign-in?${new URLSearchParams({ error: "failed", returnTo })}`, request.nextUrl.origin);
    return NextResponse.redirect(signIn, 303);
  }

  const response = NextResponse.redirect(login.authorizeUrl);
  response.cookies.set(LOGIN_REQUEST_COOKIE, login.cookieValue, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/auth/line",
    maxAge: LOGIN_REQUEST_MAX_AGE_SECONDS,
  });
  return response;
}
