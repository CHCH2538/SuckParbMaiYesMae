import { TopBar } from "@/components/tp";
import { cn } from "@/lib/utils";
import { getStrings } from "@/strings";

/** One grey block. Pulses only when motion is allowed. */
function Bone({ className }: { className?: string }) {
  return <span className={cn("block bg-[color-mix(in_srgb,var(--ink)_10%,transparent)] motion-safe:animate-pulse", className)} />;
}

/**
 * S02 loading: the screen's real title, then a group label and three tile shapes (a wide one for the
 * Trip in progress, two half tiles), so nothing jumps when the Trips arrive. No spinner over the screen.
 */
export function MyTripsSkeleton() {
  const t = getStrings().home;
  return (
    <>
      <TopBar title={t.heading} />
      {/* A live region reads its content, not its label: the loading line is in it as text. */}
      <div role="status">
        <span className="sr-only">{t.loading}</span>
        <div aria-hidden="true">
          <Bone className="mt-6 mb-2.5 h-3 w-[70px]" />
          <ul className="m-0 grid list-none grid-cols-2 gap-3 p-0">
            {[true, false, false].map((wide, i) => (
              <li key={i} className={cn(wide && "col-span-2")}>
                <div className="border-2 border-line pb-3">
                  <Bone className={wide ? "h-[136px]" : "h-[92px]"} />
                  <Bone className="mx-3 mt-2.5 h-3 w-[70%]" />
                  <Bone className="mx-3 mt-2.5 h-3 w-[45%]" />
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </>
  );
}
