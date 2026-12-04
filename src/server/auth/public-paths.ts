const PUBLIC_PREFIXES = ["/sign-in", "/auth/", "/api/health"];

/** Pages anyone can open without signing in. Everything else needs a session. */
export function isPublicPath(pathname: string): boolean {
  return PUBLIC_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(prefix.endsWith("/") ? prefix : `${prefix}/`));
}
