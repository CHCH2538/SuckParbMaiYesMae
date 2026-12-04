import { describe, expect, it } from "vitest";
import { readLineEnv, readServerEnv } from "./env";

describe("readServerEnv", () => {
  it("defaults the endpoint to the Singapore region", () => {
    const env = readServerEnv({ NEXT_PUBLIC_APPWRITE_PROJECT_ID: "p", APPWRITE_API_KEY: "k" });
    expect(env.NEXT_PUBLIC_APPWRITE_ENDPOINT).toBe("https://sgp.cloud.appwrite.io/v1");
  });

  it("names missing variables without echoing any values", () => {
    expect(() => readServerEnv({ NEXT_PUBLIC_APPWRITE_PROJECT_ID: "", NEXT_PUBLIC_APPWRITE_ENDPOINT: "not-a-url-secret" })).toThrow(
      /NEXT_PUBLIC_APPWRITE_ENDPOINT, NEXT_PUBLIC_APPWRITE_PROJECT_ID, APPWRITE_API_KEY/,
    );
    expect(() => readServerEnv({ NEXT_PUBLIC_APPWRITE_ENDPOINT: "not-a-url-secret" })).not.toThrow(/not-a-url-secret/);
  });
});

describe("readLineEnv", () => {
  it("needs a numeric channel ID and a secret, naming only the variables", () => {
    expect(readLineEnv({ LINE_LOGIN_CHANNEL_ID: "1650000000", LINE_LOGIN_CHANNEL_SECRET: "s" })).toEqual({
      LINE_LOGIN_CHANNEL_ID: "1650000000",
      LINE_LOGIN_CHANNEL_SECRET: "s",
    });
    expect(() => readLineEnv({ LINE_LOGIN_CHANNEL_ID: "abc-secret" })).toThrow(/LINE_LOGIN_CHANNEL_ID, LINE_LOGIN_CHANNEL_SECRET/);
    expect(() => readLineEnv({ LINE_LOGIN_CHANNEL_ID: "abc-secret" })).not.toThrow(/abc-secret/);
  });
});
