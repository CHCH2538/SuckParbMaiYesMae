import { describe, expect, it } from "vitest";
import { readServerEnv } from "./env";

describe("readServerEnv", () => {
  it("defaults the endpoint to the Singapore region", () => {
    const env = readServerEnv({ APPWRITE_PROJECT_ID: "p", APPWRITE_API_KEY: "k" });
    expect(env.APPWRITE_ENDPOINT).toBe("https://sgp.cloud.appwrite.io/v1");
  });

  it("names missing variables without echoing any values", () => {
    expect(() => readServerEnv({ APPWRITE_PROJECT_ID: "", APPWRITE_ENDPOINT: "not-a-url-secret" })).toThrow(
      /APPWRITE_ENDPOINT, APPWRITE_PROJECT_ID, APPWRITE_API_KEY/,
    );
    expect(() => readServerEnv({ APPWRITE_ENDPOINT: "not-a-url-secret" })).not.toThrow(/not-a-url-secret/);
  });
});
