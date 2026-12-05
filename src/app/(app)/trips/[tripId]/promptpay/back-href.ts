/** The change screen itself, keeping only a known `from`: where a fresh sign-in comes back to (SUC-48). */
export function changeHrefOf(tripId: string, from: string | string[] | undefined): string {
  const page = `/trips/${encodeURIComponent(tripId)}/promptpay`;
  return from === "settings" ? `${page}?from=settings` : page;
}

/** Where the change screen goes back to: Trip settings when opened from there, else Members. */
export function backHrefOf(tripId: string, from: string | string[] | undefined): string {
  const trip = `/trips/${encodeURIComponent(tripId)}`;
  return from === "settings" ? `${trip}/settings` : `${trip}/members`;
}
