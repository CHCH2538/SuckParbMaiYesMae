// /api/ is public because its callers are machines (LINE webhook, health checks), not people with a
// session cookie. Every route handler under /api checks its own auth (signature or session), and
// api-routes.test.ts makes each new route name that check before it can ship.
// /stickers/ holds the public Fluent emoji files in public/stickers (the sign-in screen shows one).
// /cards/ holds static LINE card art in public/cards (SUC-45): LINE's servers fetch it with no cookie.
// It holds no Trip data, only the same picture for every Trip.
const PUBLIC_PREFIXES = ["/sign-in", "/auth/", "/api/", "/stickers/", "/cards/"];

/** Paths the proxy lets through without a session cookie. Everything else redirects to sign-in. */
export function isPublicPath(pathname: string): boolean {
  return PUBLIC_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(prefix.endsWith("/") ? prefix : `${prefix}/`));
}
