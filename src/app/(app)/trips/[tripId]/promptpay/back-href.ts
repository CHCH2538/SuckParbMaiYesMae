/** Where the change screen goes back to: Trip settings when opened from there, else Members. */
export function backHrefOf(tripId: string, from: string | string[] | undefined): string {
  const trip = `/trips/${encodeURIComponent(tripId)}`;
  return from === "settings" ? `${trip}/settings` : `${trip}/members`;
}
