import { describe, expect, it } from "vitest";
import { readServerEnv } from "./env";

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
