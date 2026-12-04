import "server-only";

/**
 * Where the bot's buttons go. With a LIFF ID the app opens inside LINE (https://liff.line.me/<id>/...,
 * which LIFF maps onto its endpoint URL, the site root); without one, the website itself. `origin` is
 * the site's origin: today the one LINE called the webhook on. Point it at APP_ORIGIN once that exists.
 */
export type AppLinks = {
  trip(tripId: string): string;
  /** My Trips. */
  trips(): string;
  signIn(returnTo: string): string;
};

export function appLinks(options: { liffId: string | undefined; origin: string }): AppLinks {
  const base = options.liffId ? `https://liff.line.me/${options.liffId}` : options.origin.replace(/\/$/, "");
  return {
    trip: (tripId) => `${base}/trips/${encodeURIComponent(tripId)}`,
    trips: () => `${base}/`,
    signIn: (returnTo) => `${base}/sign-in?${new URLSearchParams({ returnTo })}`,
  };
}
