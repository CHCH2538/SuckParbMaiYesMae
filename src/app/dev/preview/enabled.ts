export type PreviewEnv = {
  NODE_ENV?: string;
  VERCEL_ENV?: string;
  NEXT_PUBLIC_SHOW_PREVIEW?: string;
};

/**
 * Whether /dev/preview renders. Never on the production deployment (VERCEL_ENV=production), even
 * with the flag set. Always in development. Other production builds (e.g. Vercel previews) opt in
 * with NEXT_PUBLIC_SHOW_PREVIEW=1 at build time.
 */
export function isPreviewEnabled(env: PreviewEnv): boolean {
  if (env.VERCEL_ENV === "production") return false;
  if (env.NODE_ENV !== "production") return true;
  return env.NEXT_PUBLIC_SHOW_PREVIEW === "1";
}
