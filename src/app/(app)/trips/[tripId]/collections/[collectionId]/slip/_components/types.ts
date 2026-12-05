import type { ActionResult } from "@/lib/action-result";
import type { Satang } from "@/domain/money";

/** The viewer's latest Slip for this Collection, as the server knows it. */
export type SlipState =
  /** Nothing sent, or more is still owed after a part payment. */
  | { status: "none" }
  | {
      status: "waiting";
      /** ISO timestamp. */
      sentAt: string;
      /** Sent with an unreadable QR, so reuse was not checked. */
      isUnchecked: boolean;
      /** `/api/trips/{tripId}/slips/{slipId}/image` (authed, no-store). A slip glyph shows without it. */
      imageSrc?: string;
    }
  | {
      status: "confirmed";
      /** Keys the celebration, which plays once per phone. */
      slipId: string;
      /** ISO timestamp. */
      confirmedAt: string;
      /** What the Money holder confirmed. */
      satang: Satang;
      /** 0 when this Collection is paid; more than 0 after a part confirmation. */
      remainingSatang: Satang;
    }
  | {
      status: "rejected";
      /** ISO timestamp. */
      rejectedAt: string;
      /** The Money holder's words, shown as written. */
      reason: string;
      /**
       * Who rejected it (the Slip's decidedByMemberId). Leave out to name the current Money holder,
       * which is wrong after a holder change: dev to pass it from getSlipPageFor.
       */
      byName?: string;
    };

/** What the action reports when the Slip went through intake. Unreadable and used are results, not input errors. */
export type SlipOutcome =
  | { outcome: "sent"; sentAt: string }
  /** Stored privately and not sent yet; "send anyway" posts this id. It expires after 24 hours. */
  | { outcome: "unreadable"; slipId: string }
  /** `usedOn` ("YYYY-MM-DD") only when the earlier use was in this Trip. */
  | { outcome: "used"; usedOn?: string };

/**
 * The Server Action, with tripId and collectionId bound by the page. FormData:
 * - `intent`: "send" | "send_unreadable"
 * - `slip`: the image File (intent send), after prepareSlipImage
 * - `slipId`: from the unreadable outcome (intent send_unreadable)
 * Issues: `slip` required | not_image | too_big | already_waiting | settling; `slipId` invalid.
 * `forbidden` is for non-Members only.
 */
export type SlipAction = (
  state: ActionResult<SlipOutcome> | null,
  formData: FormData,
) => Promise<ActionResult<SlipOutcome>>;

/** Shared by SlipSender and SlipStatus. Mirrors PaySheet. */
export type SlipContext = {
  collectionNumber: number;
  /** A custom S07 name; leave out for "เก็บเงินรอบที่ {n}". */
  collectionName?: string;
  /** What the viewer is paying now: their remaining amount for this Collection. */
  satang: Satang;
  /** The Money holder. Their blobatar comes from headFor(displayName). */
  holder: { displayName: string };
  /** "YYYY-MM-DD" from the server: times today read "14:32 น.", other days "3 ม.ค. 14:32 น.". */
  today: string;
  /** "กลับหน้าทริป". */
  tripHref: string;
  /** Back to the Pay sheet (QR) for this Collection. */
  payHref: string;
};

/** Which design state is on screen (ui-v1 S09 upload and S10). */
export type SlipView = "pick" | "sending" | "waiting" | "unreadable" | "used" | "confirmed" | "rejected";
