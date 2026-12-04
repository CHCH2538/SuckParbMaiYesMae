import type { ActionResult } from "@/lib/action-result";

/** A Server Action passed to a Collections form. Field issues come back by `path` (docs/architecture.md). */
export type FormAction = (state: ActionResult | null, formData: FormData) => Promise<ActionResult>;
