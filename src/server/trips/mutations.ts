import "server-only";
import { z } from "zod";
import { tablesDb } from "../data/db";
import { defineMutation } from "../data/mutation";
import { createTripInput, tripLookInput } from "./input";
import { createTripRecords, getTripRecord, updateTripLookRecord } from "./repo";

const rowId = z.string().regex(/^[A-Za-z0-9][A-Za-z0-9._-]{0,35}$/);

/** Any signed-in person can create a Trip; they become its Trip creator, first Member and Money holder. */
export const createTrip = defineMutation({
  name: "createTrip",
  input: createTripInput,
  authorize: (ctx) => ctx.actor !== null,
  run: (ctx, input) => createTripRecords(tablesDb(), ctx.actor!, input),
});

/** Only the Trip creator changes the look (code, colour, sticker), and never on a Closed Trip. */
export const updateTripLook = defineMutation({
  name: "updateTripLook",
  input: z.object({ tripId: rowId, look: tripLookInput }),
  authorize: async (ctx, input) => {
    if (!ctx.actor) return false;
    const trip = await getTripRecord(tablesDb(), input.tripId);
    return trip !== null && trip.creatorUserId === ctx.actor.userId && trip.closedAt === null;
  },
  run: (_ctx, input) => updateTripLookRecord(tablesDb(), input.tripId, input.look),
});
