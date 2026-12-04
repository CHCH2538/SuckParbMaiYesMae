import { describe, expect, it } from "vitest";
import { z } from "zod";
import { parseEnv, readAppwriteEnv, readLineBotEnv, readLineLoginEnv } from "./env";

describe("parseEnv", () => {
  it("names missing variables without echoing any values", () => {
    const schema = z.object({ A_URL: z.url(), B_KEY: z.string().min(1) });
    expect(() => parseEnv(schema, { A_URL: "not-a-url-secret" })).toThrow(/A_URL, B_KEY/);
    expect(() => parseEnv(schema, { A_URL: "not-a-url-secret" })).not.toThrow(/not-a-url-secret/);
  });
});

describe("readAppwriteEnv", () => {
  it("defaults the endpoint to the Singapore region", () => {
    const env = readAppwriteEnv({ APPWRITE_PROJECT_ID: "p", APPWRITE_API_KEY: "k" });
    expect(env.APPWRITE_ENDPOINT).toBe("https://sgp.cloud.appwrite.io/v1");
  });

  it("ignores the old NEXT_PUBLIC_ names, so a half-done rename fails loudly", () => {
    expect(() =>
      readAppwriteEnv({ NEXT_PUBLIC_APPWRITE_PROJECT_ID: "p", APPWRITE_API_KEY: "k" }),
    ).toThrow(/APPWRITE_PROJECT_ID/);
  });
});

describe("readLineLoginEnv", () => {
  it("needs a numeric channel ID and a secret", () => {
    expect(readLineLoginEnv({ LINE_LOGIN_CHANNEL_ID: "1650000000", LINE_LOGIN_CHANNEL_SECRET: "s" })).toEqual({
      LINE_LOGIN_CHANNEL_ID: "1650000000",
      LINE_LOGIN_CHANNEL_SECRET: "s",
    });
    expect(() => readLineLoginEnv({ LINE_LOGIN_CHANNEL_ID: "abc-secret" })).toThrow(
      /LINE_LOGIN_CHANNEL_ID, LINE_LOGIN_CHANNEL_SECRET/,
    );
  });
});

describe("readLineBotEnv", () => {
  const base = { LINE_CHANNEL_SECRET: "fake-secret", LINE_CHANNEL_ACCESS_TOKEN: "fake-token" };

  it("needs the channel secret and access token, naming them without their values", () => {
    expect(() => readLineBotEnv({ LINE_CHANNEL_SECRET: "fake-secret" })).toThrow(/LINE_CHANNEL_ACCESS_TOKEN/);
    expect(() => readLineBotEnv({ LINE_CHANNEL_SECRET: "fake-secret" })).not.toThrow(/fake-secret/);
  });

  it("reads an optional LIFF ID and drops a blank or malformed one", () => {
    expect(readLineBotEnv(base).liffId).toBeUndefined();
    expect(readLineBotEnv({ ...base, NEXT_PUBLIC_LIFF_ID: "" }).liffId).toBeUndefined();
    expect(readLineBotEnv({ ...base, NEXT_PUBLIC_LIFF_ID: "../evil" }).liffId).toBeUndefined();
    expect(readLineBotEnv({ ...base, NEXT_PUBLIC_LIFF_ID: "1234567890-AbCdEfGh" }).liffId).toBe("1234567890-AbCdEfGh");
  });
});
