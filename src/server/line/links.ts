import "server-only";

/**
 * Where the bot's buttons go. With a LIFF ID the app opens inside LINE (https://liff.line.me/<id>/...,
 * which LIFF maps onto its endpoint URL, the site root); without one, the website itself. `origin` is
 * the site's origin: APP_ORIGIN, fixed config, never a request header.
 */
export type AppLinks = {
  trip(tripId: string): string;
  /** My Trips. */
  trips(): string;
  signIn(returnTo: string): string;
  /** S09 Pay. */
  pay(tripId: string, collectionId: string): string;
};

export function appLinks(options: { liffId: string | undefined; origin: string }): AppLinks {
  const base = options.liffId ? `https://liff.line.me/${options.liffId}` : options.origin.replace(/\/$/, "");
  const trip = (tripId: string) => `${base}/trips/${encodeURIComponent(tripId)}`;
  return {
    trip,
    trips: () => `${base}/`,
    signIn: (returnTo) => `${base}/sign-in?${new URLSearchParams({ returnTo })}`,
    pay: (tripId, collectionId) => `${trip(tripId)}/collections/${encodeURIComponent(collectionId)}/pay`,
  };
}
