// Claude connection (SUC-29): the consent screen at /oauth/authorize and the settings list at
// /account/claude. Same keys and placeholders as th/claude-connection.ts.
import type { Strings } from "@/strings";

export const claudeConnection = {
  consent: {
    pageTitle: "Connect to Claude",
    title: "Let {name} see your trips?",
    from: "From {host}",
    signedInAs: "Signed in as {name}",
    loopback: "This app runs on this computer. Allow it only if you just started the connection from Claude Code on this computer.",
    returnsTo: "When you're done, you'll go back to {host}",

    readTitle: "See your trips",
    readBody: "The trips you're in, their Members, collections, expenses and everyone's balances",
    privacy: "The trip data you can see, including other Members' names and amounts, will be sent to Claude.",
    writeLabel: "Also let it make changes for you",
    writeSub: "Record expenses, start collections and manage Members. Leave this off and Claude can only look.",

    allow: "Allow",
    allowing: "Connecting…",
    deny: "Don't allow",
    manage: "You can disconnect any time in Claude settings.",

    notClaude: {
      title: "Only Claude can connect",
      body: "This link didn't come from Claude, so Trip Puan sent nothing anywhere.",
    },
    invalid: {
      title: "Can't open this request",
      body: "The connect link is incomplete or wrong. Try connecting again from Claude.",
    },
    tooMany: "You already have 10 Claude connections. Disconnect one you don't use in settings first.",
    rateLimited: "Too many tries. Wait a moment and try again.",
    failed: "Couldn't connect. Try again.",
  },

  settings: {
    title: "Connect to Claude",
    lead: "A connected Claude can see your trips. Disconnect it and it stops working at once.",
    readOnly: "View only",
    readWrite: "View and edit",
    connectedOn: "Connected {date}",
    lastUsed: "Last used {date}",
    disconnect: "Disconnect",
    disconnecting: "Disconnecting…",
    disconnectFailed: "Couldn't disconnect. Try again.",
    empty: {
      title: "Not connected to Claude yet",
      body: "Add Trip Puan as a connector in Claude, then come back here to see or disconnect it.",
    },
  },

  /** On a Change history row made through Claude. A fact, not a warning. */
  viaClaude: "Via Claude",
} as const satisfies Strings["claudeConnection"];
