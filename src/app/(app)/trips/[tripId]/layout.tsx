import type { Metadata } from "next";
import type { ReactNode } from "react";
import { getDataContext } from "@/server/data";
import { tripNameFor } from "@/server/data/trips";

// Every Trip screen's browser tab reads "<Trip name> · ทริปป่วน" (the root layout's template). Only a
// Member gets the name; anyone else keeps the app name, so a shared link never leaks it.
export async function generateMetadata({ params }: LayoutProps<"/trips/[tripId]">): Promise<Metadata> {
  const { tripId } = await params;
  const name = await tripNameFor(await getDataContext(), tripId);
  return name ? { title: name } : {};
}

export default function TripLayout({ children }: { children: ReactNode }) {
  return children;
}
