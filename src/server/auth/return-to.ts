const SIGN_IN_PATH = "/sign-in";
const MAX_LENGTH = 1024;

/**
 * Where to send someone after sign-in. Only same-origin paths pass;
 * anything else (absolute URLs, `//host`, `/\host`, control characters) becomes "/".
 */
export function safeReturnTo(value: unknown): string {
  if (typeof value !== "string" || value.length === 0 || value.length > MAX_LENGTH) return "/";
  if (!value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return "/";
  // Control characters and backslashes can be normalised by browsers into a new host.
  if (/[\u0000-\u001f\u007f\\]/.test(value)) return "/";
  const url = new URL(value, "https://trip-puan.invalid");
  if (url.origin !== "https://trip-puan.invalid") return "/";
  if (url.pathname === SIGN_IN_PATH || url.pathname.startsWith(`${SIGN_IN_PATH}/`)) return "/";
  return `${url.pathname}${url.search}${url.hash}`;
}
