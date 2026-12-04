import "server-only";

/**
 * The two Messaging API calls the bot makes, with fetch and the channel access token.
 * https://developers.line.biz/en/reference/messaging-api/#send-reply-message
 */

const API = "https://api.line.me/v2/bot/message";

/** A Messaging API message object (text or flex), as plain JSON. */
export type LineMessage = { type: string } & Record<string, unknown>;

type Fetch = (input: string, init: RequestInit) => Promise<Response>;

/** LINE refused the call. Carries the HTTP status only, never LINE's response text or the token. */
export class LineApiError extends Error {
  constructor(readonly status: number) {
    super(`LINE API refused the call: ${status}`);
    this.name = "LineApiError";
  }
}

export type LineClient = {
  /** Answers an event with its reply token. Free: replies never count toward the push quota. */
  reply(replyToken: string, messages: LineMessage[]): Promise<void>;
  /** Sends to a user or group. Counts toward the monthly quota: only sendPush calls this. */
  push(to: string, messages: LineMessage[]): Promise<void>;
};

export function createLineClient(options: { channelAccessToken: string; fetch?: Fetch }): LineClient {
  const call = async (path: string, body: object) => {
    const response = await (options.fetch ?? fetch)(`${API}/${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${options.channelAccessToken}` },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) throw new LineApiError(response.status);
  };
  return {
    reply: (replyToken, messages) => call("reply", { replyToken, messages }),
    push: (to, messages) => call("push", { to, messages }),
  };
}
