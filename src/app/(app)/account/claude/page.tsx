import { Unplug } from "lucide-react";
import { List, ListRow, ResultState, TopBar } from "@/components/tp";
import { bangkokDay, formatThaiDate } from "@/domain/thai-date";
import { requireActor } from "@/server/auth/session";
import { getDataContext } from "@/server/data";
import { listClaudeConnectionsFor } from "@/server/data/claude-grants";
import { format, getStrings } from "@/strings";
import { disconnectClaudeAction } from "./actions";
import { DisconnectButton } from "./_components/disconnect-button";

const dateOf = (iso: string) => formatThaiDate(bangkokDay(iso));

// SUC-29: the signed-in person's Claude connections (name and host, read or read-and-write, when
// connected, when last used), each with Disconnect. Only their own; nobody else's is ever listed.
export default async function ClaudeConnectionsPage() {
  await requireActor("/account/claude");
  const connections = await listClaudeConnectionsFor(await getDataContext());
  const t = getStrings().claudeConnection.settings;
  return (
    <main className="flex flex-1 flex-col pb-8">
      <TopBar title={t.title} backHref="/" />
      <p className="m-0 mt-1 text-body text-ink-muted">{t.lead}</p>
      {connections.length === 0 ? (
        <ResultState icon={Unplug} title={t.empty.title} body={t.empty.body} />
      ) : (
        <List className="mt-space-4">
          {connections.map((c) => {
            const name = c.name ? `${c.name} · ${c.host}` : c.host;
            return (
              <ListRow
                key={c.id}
                title={name}
                sub={
                  <>
                    {c.canWrite ? t.readWrite : t.readOnly}
                    <br />
                    {format(t.connectedOn, { date: dateOf(c.connectedAt) })} · {format(t.lastUsed, { date: dateOf(c.lastUsedAt) })}
                  </>
                }
                end={<DisconnectButton grantId={c.id} label={name} action={disconnectClaudeAction} />}
              />
            );
          })}
        </List>
      )}
    </main>
  );
}
