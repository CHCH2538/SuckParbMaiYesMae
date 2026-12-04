"use client";

import { useRouter } from "next/navigation";
import { ErrorScreen } from "@/app/_components/error-screen";

/** S20 online, with a retry that refetches this page the way Next's retry() does. Dev only. */
export function ErrorDemo() {
  const router = useRouter();
  return <ErrorScreen retry={() => router.refresh()} />;
}
