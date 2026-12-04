"use client";

// SUC-8 screens for the design system preview (dev only): S02 loading and the S03 Create trip steps.
import { useEffect, useRef, type ReactNode } from "react";
import { MyTripsSkeleton } from "@/app/(app)/(my-trips)/_components/my-trips-skeleton";
import { CreateTripForm } from "@/app/(app)/trips/new/_components/create-trip-form";
import { getStrings } from "@/strings";

/** Types into a controlled input the way a person would, so React sees the change. */
function fill(input: HTMLInputElement | null | undefined, value: string) {
  if (!input) return;
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(input, value);
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

function State({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="mt-6">
      <p className="m-0 mb-2 text-small text-ink-muted" lang="en">
        {label}
      </p>
      {children}
    </div>
  );
}

/**
 * The real form, walked to a step by filling the details and pressing ต่อไป. The last step is never
 * submitted here: saving needs Appwrite.
 */
function CreateTripDemo({ step }: { step: 0 | 1 | 2 }) {
  const ref = useRef<HTMLDivElement>(null);
  const done = useRef(false);
  useEffect(() => {
    const root = ref.current;
    if (!root || done.current || step === 0) return;
    done.current = true;
    const t = getStrings().createTrip;
    const inputs = root.querySelectorAll<HTMLInputElement>("input");
    fill(inputs[0], "โตเกียว 5 วัน");
    fill(inputs[1], "Tokyo");
    fill(inputs[2], "2027-04-03");
    fill(inputs[3], "2027-04-07");
    const next = () =>
      Array.from(root.querySelectorAll<HTMLButtonElement>("button[type=submit]"))
        .find((b) => b.textContent === t.next)
        ?.click();
    setTimeout(() => {
      next();
      if (step === 2) setTimeout(next, 50);
    }, 50);
  }, [step]);
  return (
    <div ref={ref} className="border-2 border-dashed border-line px-3">
      <CreateTripForm creatorName="ต้น" maxOpenTrips={20} />
    </div>
  );
}

export function CreateTripDemos() {
  return (
    <>
      <State label="S02 loading (loading.tsx)">
        <div className="border-2 border-dashed border-line px-3 pb-3">
          <MyTripsSkeleton />
        </div>
      </State>
      <State label="S03 step 1, details (back goes to My Trips)">
        <CreateTripDemo step={0} />
      </State>
      <State label="S03 step 2, look: big code field, tone pills, back in the top bar">
        <CreateTripDemo step={1} />
      </State>
      <State label="S03 step 3, money (the top-bar back and the browser back both return to the look step)">
        <CreateTripDemo step={2} />
      </State>
    </>
  );
}
