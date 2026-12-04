"use client";

import { useState, useTransition } from "react";
import { Banner, Button, List, ListRow, RowIcon, Section, Toast } from "@/components/tp";
import { Clock } from "lucide-react";
import type { ActionResult } from "@/lib/action-result";
import type { MembersPage } from "@/server/data/members";
import { format, getStrings } from "@/strings";
import { approveClaimAction, rejectClaimAction } from "../actions";

type Props = { tripId: string; claims: MembersPage["pendingClaims"] };

/**
 * S16, Trip creator only: people who picked a Name-only Member that already has money recorded.
 * They get in only when the Trip creator says OK. Names only; the claimant's LINE user stays on the server.
 */
export function PendingClaims({ tripId, claims }: Props) {
  const t = getStrings().members;
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState("");
  const [pending, startTransition] = useTransition();

  const run = (action: () => Promise<ActionResult>, done: string) => {
    startTransition(async () => {
      const result = await action();
      if (result.ok) {
        setError(null);
        setToast(done);
        return;
      }
      setError(result.error === "forbidden" ? t.errors.forbidden : t.errors.failed);
    });
  };

  return (
    <>
      {claims.length > 0 ? (
        <Section title={t.claims.heading} className="mb-4">
          {error ? <Banner live="alert" title={error} className="mt-3" /> : null}
          <List className="mt-2">
            {claims.map((claim) => {
              const names = { claimant: claim.claimantName, member: claim.memberName };
              return (
                <ListRow
                  key={claim.id}
                  lead={<RowIcon icon={Clock} />}
                  title={format(t.claims.row, names)}
                  sub={
                    <>
                      <span className="block">{format(t.claims.sub, names)}</span>
                      <span className="mt-2 flex gap-2">
                        <Button
                          size="sm"
                          variant="secondary"
                          busy={pending}
                          onClick={() => run(() => rejectClaimAction({ tripId, claimId: claim.id }), t.claims.rejected)}
                        >
                          {t.claims.reject}
                        </Button>
                        <Button
                          size="sm"
                          busy={pending}
                          onClick={() => run(() => approveClaimAction({ tripId, claimId: claim.id }), format(t.claims.approved, names))}
                        >
                          {t.claims.approve}
                        </Button>
                      </span>
                    </>
                  }
                />
              );
            })}
          </List>
        </Section>
      ) : null}
      <Toast message={toast} onDismiss={() => setToast("")} className="fixed inset-x-0 bottom-6 z-50" />
    </>
  );
}
