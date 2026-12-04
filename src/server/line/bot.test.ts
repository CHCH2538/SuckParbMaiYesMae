import { createHmac } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { receiveLineWebhook } from "./bot";

const SECRET = "fake-channel-secret";
const BODY = JSON.stringify({
  destination: "Ufake",
  events: [{ type: "join", replyToken: "fake-reply", source: { type: "group", groupId: "C00000000000000000000000000000000" } }],
});
const sign = (body: string, secret = SECRET) => createHmac("sha256", secret).update(body).digest("base64");

const post = (body: string, signature?: string) =>
  new Request("https://trippuan.example/api/line/webhook", {
    method: "POST",
    body,
    headers: signature === undefined ? {} : { "x-line-signature": signature },
  });

let deferred: Array<() => Promise<void>> = [];
const options = { origin: "https://trippuan.example", defer: (task: () => Promise<void>) => void deferred.push(task) };

beforeEach(() => {
  deferred = [];
  vi.stubEnv("LINE_CHANNEL_SECRET", SECRET);
  vi.stubEnv("LINE_CHANNEL_ACCESS_TOKEN", "fake-access-token");
  vi.spyOn(console, "info").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("receiveLineWebhook", () => {
  it("answers 200 at once and handles the events after the response", async () => {
    const response = await receiveLineWebhook(post(BODY, sign(BODY)), options);
    expect(response.status).toBe(200);
    expect(deferred).toHaveLength(1);
  });

  it("answers LINE's empty verify call with 200", async () => {
    const body = JSON.stringify({ destination: "Ufake", events: [] });
    expect((await receiveLineWebhook(post(body, sign(body)), options)).status).toBe(200);
  });

  it("refuses a missing or wrong signature with 401 and does nothing", async () => {
    expect((await receiveLineWebhook(post(BODY), options)).status).toBe(401);
    expect((await receiveLineWebhook(post(BODY, ""), options)).status).toBe(401);
    expect((await receiveLineWebhook(post(BODY, sign(BODY, "other-secret")), options)).status).toBe(401);
    expect((await receiveLineWebhook(post(`${BODY} `, sign(BODY)), options)).status).toBe(401);
    expect(deferred).toHaveLength(0);
  });

  it("refuses a signed body that isn't a webhook payload with 400", async () => {
    const body = "not json";
    expect((await receiveLineWebhook(post(body, sign(body)), options)).status).toBe(400);
    expect(deferred).toHaveLength(0);
  });

  it("fails closed with 500 when the channel secret isn't set", async () => {
    vi.stubEnv("LINE_CHANNEL_SECRET", "");
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect((await receiveLineWebhook(post(BODY, sign(BODY)), options)).status).toBe(500);
    expect(deferred).toHaveLength(0);
  });

  it("logs event types and counts only, never IDs or tokens", async () => {
    const info = vi.spyOn(console, "info").mockImplementation(() => {});
    await receiveLineWebhook(post(BODY, sign(BODY)), options);
    const logged = info.mock.calls.flat().join(" ");
    expect(logged).toContain("join");
    expect(logged).not.toMatch(/C0000|fake-reply|Ufake/);
  });
});
