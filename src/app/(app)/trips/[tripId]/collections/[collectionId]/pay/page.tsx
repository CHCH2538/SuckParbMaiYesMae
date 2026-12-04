import { notFound, redirect } from "next/navigation";
import { requireActor } from "@/server/auth/session";
import { getDataContext } from "@/server/data";
import { getPayFor } from "@/server/data/payments";
import { qrSvg } from "@/server/qr-svg";
import { PaySheet } from "./_components/pay-sheet";

// S09 Pay: the viewer's own amount still owed for this Collection, as a PromptPay QR to the Money
// holder. Members only ("not found" otherwise). The amount and the QR come from the server's records;
// nothing in the URL sets them. Nothing left to pay (paid or exempt) goes back to the Collection.
export default async function PayPage({ params }: PageProps<"/trips/[tripId]/collections/[collectionId]/pay">) {
  const { tripId, collectionId } = await params;
  const collectionPath = `/trips/${encodeURIComponent(tripId)}/collections/${encodeURIComponent(collectionId)}`;
  await requireActor(`${collectionPath}/pay`);
  const view = await getPayFor(await getDataContext(), tripId, collectionId);
  if (!view) notFound();
  if (view.state === "nothing") redirect(collectionPath);

  return (
    <main className="flex flex-1 flex-col">
      <PaySheet
        qrSvg={qrSvg(view.payload)}
        satang={view.satang}
        collectionNumber={view.collection.number}
        collectionName={view.collection.name ?? undefined}
        dueDate={view.collection.dueDate}
        isEarly={view.isEarly}
        holder={view.holder}
        // TODO(SUC-12): the Slip upload. Until then "โอนแล้ว ส่งสลิป" goes back to the Collection.
        slipHref={collectionPath}
        closeHref={collectionPath}
      />
    </main>
  );
}
