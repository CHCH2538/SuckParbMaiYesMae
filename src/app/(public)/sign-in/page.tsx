import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { Banner, Sticker, buttonVariants, tripStyle } from "@/components/tp";
import { getActor } from "@/server/auth/session";
import { safeReturnTo } from "@/server/auth/return-to";
import { getStrings } from "@/strings";

export const metadata: Metadata = { title: getStrings().signIn.heading };

/** LINE's in-app browser (incl. LIFF) logs in to LINE Login without a login screen. */
function isInsideLine(userAgent: string | null): boolean {
  return userAgent !== null && / Line\//i.test(userAgent);
}

/**
 * The departure board from ui-v1 S01, resting on HND (its reduced-motion state; the split-flap
 * animation can come later). Decorative: the heading, button and privacy line carry the meaning.
 */
function DepartureBoard() {
  const s = getStrings().signIn;
  return (
    <div
      aria-hidden="true"
      className="relative isolate -mx-4 overflow-hidden bg-trip px-5 pt-5 pb-6 text-on-trip"
      style={tripStyle("tomato")}
    >
      <span className="absolute -right-[70px] -bottom-[110px] -z-10 size-[240px] rounded-full bg-trip-accent" />
      <span className="absolute top-[22px] left-[58%] -z-10 size-[30px] border-2 border-current opacity-50" />
      <Sticker id="airplane" size={62} priority className="absolute top-4 right-5" />
      <p className="text-[13px] leading-[1.2] font-bold">{s.boardLabel}</p>
      <p className="mt-3.5 flex items-center gap-2 font-display text-[20px] leading-none font-extrabold tracking-[-0.02em]">
        {s.boardFrom}
        <ArrowRight className="size-5" strokeWidth={2.5} />
      </p>
      <div className="mt-2.5 flex gap-1.5">
        {[...s.boardCode].map((letter, index) => (
          <span
            key={`${index}-${letter}`}
            className="relative grid h-[76px] w-[62px] place-items-center bg-navy font-display text-[52px] leading-none font-extrabold text-cream after:absolute after:inset-x-0 after:top-1/2 after:h-0.5 after:bg-trip"
          >
            {letter}
          </span>
        ))}
      </div>
      <p className="mt-3 text-[17px] leading-[1.2] font-bold">{s.boardTo}</p>
    </div>
  );
}

export default async function SignInPage({ searchParams }: PageProps<"/sign-in">) {
  const params = await searchParams;
  const returnTo = safeReturnTo(params.returnTo);
  const error = params.error === "cancelled" || params.error === "failed" ? params.error : null;
  const startUrl = `/auth/line/start?${new URLSearchParams({ returnTo })}`;

  if (await getActor()) redirect(returnTo);
  // Inside LINE, skip this screen. After a failed or cancelled attempt, show it instead of looping.
  if (!error && isInsideLine((await headers()).get("user-agent"))) redirect(startUrl);

  const strings = getStrings();
  const s = strings.signIn;
  return (
    <main className="flex flex-1 flex-col gap-6 pb-8">
      <DepartureBoard />
      <header className="flex flex-col items-center gap-2 text-center">
        <h1 className="font-display text-[30px] leading-[1.1] font-extrabold tracking-[-0.02em]">
          {strings.app.name}
          <span className="sr-only"> · {s.heading}</span>
        </h1>
        <p className="text-base">{s.tagline}</p>
      </header>
      {error ? (
        <Banner
          live="alert"
          title={error === "cancelled" ? s.cancelled : s.failed}
          body={error === "cancelled" ? s.cancelledHelp : s.failedHelp}
        />
      ) : null}
      <div className="flex flex-col gap-3">
        {/* A plain link: the start route sets the login cookie and redirects to LINE. */}
        <a href={startUrl} className={buttonVariants({ variant: "line", block: true })}>
          {error ? s.retryButton : s.lineButton}
        </a>
        <p className="text-center text-[13px] text-muted-foreground">{s.privacy}</p>
      </div>
    </main>
  );
}
