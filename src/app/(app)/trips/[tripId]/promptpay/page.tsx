import { notFound } from "next/navigation";
import { TopBar } from "@/components/tp";
import { requireActor } from "@/server/auth/session";
import { getDataContext } from "@/server/data";
import { getReceivingAccountFor } from "@/server/data/pool-wallets";
import { getStrings } from "@/strings";
import { ChangePromptPay } from "./_components/change-promptpay";
import { changeReceivingAccountAction } from "./actions";
import { backHrefOf } from "./back-href";

// SUC-48: the current Money holder changes the receiving account, typed or from their own bank QR.
// Anyone else, or a Closed Trip, gets "not found", the same as a Trip they can't see.
export default async function ChangePromptPayPage({ params, searchParams }: PageProps<"/trips/[tripId]/promptpay">) {
  const { tripId } = await params;
  const { from } = await searchParams;
  await requireActor(`/trips/${encodeURIComponent(tripId)}/promptpay`);
  const account = await getReceivingAccountFor(await getDataContext(), tripId);
  if (!account) notFound();

  const back = backHrefOf(tripId, from);
  const source = from === "settings" ? "settings" : undefined;
  return (
    <main className="flex flex-1 flex-col">
      <TopBar title={getStrings().receivingAccount.change.title} backHref={back} />
      <ChangePromptPay
        tripId={tripId}
        current={account.masked}
        currentLast4={account.last4}
        action={changeReceivingAccountAction.bind(null, tripId, source)}
        cancelHref={back}
      />
    </main>
  );
}
