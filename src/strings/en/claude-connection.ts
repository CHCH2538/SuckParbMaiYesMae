// Claude connection (SUC-29): the consent screen at /oauth/authorize and the settings list at
// /account/claude. The app asking is named by its host (claude.ai), which can't be faked; the name its
// own document gives is shown beside it, never alone. `{name}`, `{host}` and `{date}` are filled in.
import type { Strings } from "@/strings";

export const claudeConnection = {
  consent: {
    pageTitle: "Connect to Claude",
    title: "Let {name} see your Trips?",
    from: "From {host}",
    signedInAs: "Signed in as {name}",
    loopback: "This app runs on this computer. Allow only if you just connected from Claude Code on this computer.",
    returnsTo: "You'll go back to {host} after",

    readTitle: "See your Trips",
    readBody: "The Trips you're in, their Members, Collections, expenses and everyone's Balance",
    privacy: "Trip data you can see, including other Members' names and amounts, will be sent to Claude",
    writeLabel: "Let it make changes for you too",
    writeSub: "Record expenses, add Collections and manage Members. Leave it off and Claude can only look.",

    allow: "Allow",
    allowing: "Connecting…",
    deny: "Don't allow",
    manage: "Disconnect any time in Claude settings",

    notClaude: {
      title: "Only Claude can connect",
      body: "This link didn't come from Claude, so Trip Puan didn't send anything.",
    },
    invalid: {
      title: "Can't open this request",
      body: "The connect link is incomplete or wrong. Connect again from Claude.",
    },
    tooMany: "You already have 10 Claude connections. Disconnect one you don't use in settings first.",
    rateLimited: "Too many tries. Wait a bit and try again.",
    failed: "Couldn't connect. Try again.",
  },

  settings: {
    title: "Connect to Claude",
    lead: "A connected Claude can see your Trips. Disconnect it and it stops working right away.",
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
} as const satisfies Strings["claudeConnection"];
