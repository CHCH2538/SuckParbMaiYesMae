import { PaySkeleton } from "@/app/(app)/_components/screen-skeletons";

// S09 Pay, while the PromptPay QR loads.
export default function PayLoading() {
  return (
    <main className="flex flex-1 flex-col">
      <PaySkeleton />
    </main>
  );
}
