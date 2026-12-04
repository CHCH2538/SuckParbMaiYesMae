import { receiveReminderCron } from "@/server/line/reminders";

export const dynamic = "force-dynamic";

/** SUC-37 Collection reminders, daily from Vercel Cron (vercel.json). Auth: Bearer CRON_SECRET, checked first. */
export function GET(request: Request) {
  return receiveReminderCron(request);
}
