// "/stickers/": the public Fluent emoji files in public/stickers (the sign-in screen shows one).
const PUBLIC_PREFIXES = ["/sign-in", "/auth/", "/api/health", "/stickers/"];

/** Pages anyone can open without signing in. Everything else needs a session. */
export function isPublicPath(pathname: string): boolean {
  return PUBLIC_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(prefix.endsWith("/") ? prefix : `${prefix}/`));
}
