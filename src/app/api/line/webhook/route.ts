import { after } from "next/server";
import { receiveLineWebhook } from "@/server/line/bot";

export const dynamic = "force-dynamic";

/** LINE Messaging API webhook. Auth: X-Line-Signature, checked in receiveLineWebhook before anything else. */
export function POST(request: Request) {
  return receiveLineWebhook(request, { defer: after });
}
