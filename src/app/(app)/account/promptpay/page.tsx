import { TopBar } from "@/components/tp";
import { requireActor } from "@/server/auth/session";
import { getDataContext } from "@/server/data";
import { getMyPromptPayFor } from "@/server/data/account-promptpay";
import { SavedToast } from "../../trips/[tripId]/collections/[collectionId]/_components/saved-toast";
import { MyPromptPay } from "./_components/my-promptpay";
import { removeMyPromptPayAction, setMyPromptPayAction } from "./actions";
import { backHrefOf, fromTripOf, toastOf } from "./hrefs";
import { getLocale, getRequestStrings } from "@/server/locale";

// SUC-38: the signed-in person's own PromptPay for the Settlement, on their account (used in every Trip).
// They see only their own, masked; the full ID never reaches the browser. Opened from a Trip's Members
// screen (?from=<tripId>) or directly. Remove is offered only when one is on file.
export default async function MyPromptPayPage({ searchParams }: PageProps<"/account/promptpay">) {
  await getLocale();
  const query = await searchParams;
  await requireActor("/account/promptpay");
  const current = await getMyPromptPayFor(await getDataContext());

  const from = fromTripOf(query.from);
  const back = backHrefOf(from);
  const t = getRequestStrings().myPromptPay;
  const toast = toastOf(query.promptPay);
  return (
    <main className="flex flex-1 flex-col">
      <TopBar title={t.title} backHref={back} />
      <MyPromptPay
        current={current}
        saveAction={setMyPromptPayAction.bind(null, from)}
        removeAction={current ? removeMyPromptPayAction.bind(null, from) : undefined}
        cancelHref={back}
      />
      {toast ? <SavedToast message={t.toast[toast]} clearHref="/account/promptpay" /> : null}
    </main>
  );
}
