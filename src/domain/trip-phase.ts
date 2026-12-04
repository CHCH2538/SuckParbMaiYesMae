/**
 * A Trip's phase follows its dates (GLOSSARY: Pre-trip phase, Trip phase, Settling phase).
 * Phases are labels and block nothing. Closed is a separate state, set in Stage 3.
 * Dates are calendar dates ("YYYY-MM-DD") with no time zone; "today" is the Bangkok calendar day.
 */

export type TripPhase = "pre-trip" | "trip" | "settling";

/** How "my Trips" groups a Trip: happening now (Trip or Settling phase), upcoming, or closed. */
export type TripGroup = "current" | "upcoming" | "closed";

type TripDates = { startDate: string; endDate: string };

/** True for a real calendar date written as YYYY-MM-DD. */
export function isCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

/** Today's date in Bangkok (UTC+7, no daylight saving) as YYYY-MM-DD. */
export function bangkokToday(now: Date = new Date()): string {
  return new Date(now.getTime() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

export function tripPhase(trip: TripDates, today: string): TripPhase {
  if (today < trip.startDate) return "pre-trip";
  if (today <= trip.endDate) return "trip";
  return "settling";
}

export function tripGroup(trip: TripDates & { closedAt: string | null }, today: string): TripGroup {
  if (trip.closedAt) return "closed";
  return tripPhase(trip, today) === "pre-trip" ? "upcoming" : "current";
}
