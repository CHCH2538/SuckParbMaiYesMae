// /api/ is public because its callers are machines (LINE webhook, health checks), not people with a
// session cookie. Every route handler under /api checks its own auth (signature or session).
const PUBLIC_PREFIXES = ["/sign-in", "/auth/", "/api/"];

/** Paths the proxy lets through without a session cookie. Everything else redirects to sign-in. */
export function isPublicPath(pathname: string): boolean {
  return PUBLIC_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(prefix.endsWith("/") ? prefix : `${prefix}/`));
}
