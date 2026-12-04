import { describe, expect, it } from "vitest";
import { createLineClient, LineApiError } from "./client";

const TOKEN = "fake-access-token";

/** A body LINE streams in chunks, with no Content-Length, as a large download may come. */
const streamed = (chunks: number[]) =>
  new Response(
    new ReadableStream({
      start(controller) {
        for (const size of chunks) controller.enqueue(new Uint8Array(size).fill(7));
        controller.close();
      },
    }),
  );

describe("content: a user's image, from LINE's data host (SUC-17)", () => {
  it("gets the message's bytes with the channel token", async () => {
    const calls: Array<{ url: string; init: RequestInit }> = [];
    const line = createLineClient({
      channelAccessToken: TOKEN,
      fetch: async (url, init) => {
        calls.push({ url, init });
        return new Response(new Uint8Array([1, 2, 3]));
      },
    });
    expect(await line.content("100001", 10)).toEqual(new Uint8Array([1, 2, 3]));
    expect(calls[0]!.url).toBe("https://api-data.line.me/v2/bot/message/100001/content");
    expect(calls[0]!.init).toMatchObject({ method: "GET", headers: { Authorization: `Bearer ${TOKEN}` } });
  });

  it("stops reading past the cap, whether or not LINE says the size first", async () => {
    const declared = createLineClient({
      channelAccessToken: TOKEN,
      fetch: async () => new Response(new Uint8Array(11), { headers: { "content-length": "11" } }),
    });
    expect(await declared.content("100001", 10)).toBe("too_big");
    const undeclared = createLineClient({ channelAccessToken: TOKEN, fetch: async () => streamed([6, 6]) });
    expect(await undeclared.content("100001", 10)).toBe("too_big");
    const fits = createLineClient({ channelAccessToken: TOKEN, fetch: async () => streamed([5, 5]) });
    expect((await fits.content("100001", 10)) as Uint8Array).toHaveLength(10);
  });

  it("throws LINE's status only when it refuses (e.g. content already deleted)", async () => {
    const line = createLineClient({ channelAccessToken: TOKEN, fetch: async () => new Response("gone", { status: 404 }) });
    const error = await line.content("100001", 10).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(LineApiError);
    expect((error as LineApiError).message).not.toContain("gone");
  });
});
