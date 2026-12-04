import "server-only";
import { z } from "zod";
import { parsePromptPayId } from "@/lib/promptpay-id";
import { isTripCode } from "@/lib/trip-code";
import { isCalendarDate } from "@/lib/trip-phase";

// Theme and sticker ids are checked by shape here; SUC-34 (#18) adds the lists to check them against.
const themeId = z.string().regex(/^[a-z]{2,24}$/);
const stickerId = z.string().regex(/^[a-z0-9_-]{1,48}$/);

/** A Trip's look: its 3-letter code, one theme or a mixed colour, and one sticker. */
export const tripLookInput = z.object({
  code: z.string().refine(isTripCode),
  theme: z.discriminatedUnion("kind", [
    z.object({ kind: z.literal("preset"), id: themeId }),
    z.object({ kind: z.literal("mix"), hue: z.number().int().min(0).max(359), tone: z.enum(["sod", "pastel", "khem"]) }),
  ]),
  sticker: stickerId,
});

export type TripLook = z.output<typeof tripLookInput>;

const text = (max: number) => z.string().trim().min(1).max(max);
const calendarDate = z.string().refine(isCalendarDate);

export const tripDetailsInput = z
  .object({
    name: text(60),
    destination: text(60),
    startDate: calendarDate,
    endDate: calendarDate,
  })
  .refine((d) => d.endDate >= d.startDate, { path: ["endDate"], message: "ends before it starts" });

/** Everything the Create trip steps collect. The Money holder is the creator: they are the only Member yet. */
export const createTripInput = z.object({
  details: tripDetailsInput,
  look: tripLookInput,
  promptPayId: z.string().transform((value, ctx) => {
    const parsed = parsePromptPayId(value);
    if (!parsed) {
      ctx.addIssue({ code: "custom", message: "not a PromptPay ID" });
      return z.NEVER;
    }
    return parsed.value;
  }),
});

export type CreateTripInput = z.output<typeof createTripInput>;
