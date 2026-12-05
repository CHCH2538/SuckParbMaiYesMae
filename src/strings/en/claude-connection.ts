// Claude connection (SUC-29): the consent screen at /oauth/authorize, the settings list at
// /account/claude, and the "via Claude" label on Change history rows. The app asking is named by its
// host (claude.ai), which can't be faked; the name its own document gives is shown beside it, never
// alone. `{name}`, `{host}` and `{date}` are filled in.
import type { Strings } from "@/strings";

export const claudeConnection = {
  consent: {
    pageTitle: "Connect to Claude",
    title: "Let {name} access your Trips?",
    /** Under the title: where the request comes from (the trust signal, always shown in full). */
    from: "From {host}",
    signedInAs: "Signed in as {name}",
    /** Claude Code: the browser goes back to this computer, not to a website. */
    loopback: "This app runs on this computer. Only allow it if you just connected from Claude Code on this computer.",
    returnsTo: "When you're done, you'll go back to {host}",

    /** What read access sees, one row each. */
    readTitle: "Can see",
    read: {
      trips: "Trips you're in",
      members: "Members",
      collections: "Collections",
      balances: "Everyone's Balance",
      poolLog: "Pool log",
      changeHistory: "Change history",
      sideExpenses: "Side expenses",
      settlement: "Settlement",
    },
    /** What read access never gets, even though the screens show it. */
    hiddenTitle: "Can't see",
    hidden: "Full PromptPay and e-Wallet numbers, and Slip images",

    /** PDPA minimum (security review): other Members' data leaves the app. */
    privacy: "Trip data you can see, including other Members' names and amounts, will be sent to Claude.",

    /** The write tick box, only when write is asked for. Off until the person ticks it. */
    writeLabel: "Let it make changes for you too",
    writeSub:
      "Add, edit and delete Collections, Pool expenses and Side expenses, add or remove Members and mark who left, turn invite links on or off, start the Settlement, mark transfers sent, and reject Slips. Leave it unticked and Claude can only look.",

    /** What Claude can't do even with write, one row each. */
    cannotTitle: "Can't do through Claude",
    cannotReadOnly: "Add, change or delete anything in a Trip",
    cannot: {
      payments: "Record payments or mark money received",
      confirmSlip: "Confirm a Slip the check can't prove (who got the money and how much)",
      money: "Change where money goes (PromptPay, Money holder)",
      endTrip: "Delete, close or archive a Trip",
      group: "Link a LINE group",
      join: "Join a Trip",
      slip: "Send Slips",
    },

    allow: "Allow",
    allowing: "Connecting…",
    deny: "Don't allow",
    denying: "Going back…",
    manage: "Disconnect any time in Claude settings",

    /** The request isn't from Claude: nothing is sent anywhere. */
    notClaude: {
      title: "Only Claude can connect",
      body: "This link didn't come from Claude, so Trip Puan didn't send anything.",
    },
    /** A broken, changed or expired request. */
    invalid: {
      title: "Can't open this request",
      body: "The link is incomplete, wrong or expired. Connect again from Claude.",
    },
    /** Allow refused: the 10 live connections are used up. (Rate limits use `limits.tryLater`.) */
    tooMany: "You have 10 Claude connections already. Disconnect one you don't use in settings first.",
    failed: "Couldn't connect. Try again.",
  },

  settings: {
    title: "Connect to Claude",
    lead: "A connected Claude can see your Trips. Disconnect it and it stops at once.",
    /** The scope pill on each row. */
    readOnly: "View only",
    readWrite: "View and edit",
    connectedOn: "Connected {date}",
    lastUsed: "Last used {date}",
    neverUsed: "Not used yet",
    disconnect: "Disconnect",
    disconnecting: "Disconnecting…",
    disconnectFailed: "Couldn't disconnect. Try again.",
    /** The confirm sheet. */
    confirm: {
      title: "Disconnect {name}?",
      body: "Claude stops working with your Trips at once. You can connect again from Claude any time.",
      submit: "Disconnect",
      cancel: "Keep it",
    },
    /** After a Disconnect: the row is already gone. */
    disconnected: "Disconnected",
    empty: {
      title: "Not connected to Claude",
      body: "Add Trip Puan as a connector in Claude, then come back here to see or disconnect it.",
    },
  },

  /** On a Change history row made through Claude. A fact, not a warning. */
  viaClaude: "Via Claude",
} as const satisfies Strings["claudeConnection"];
