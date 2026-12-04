import { describe, expect, it } from "vitest";
import { isPreviewEnabled } from "./enabled";

describe("isPreviewEnabled", () => {
  it("is on in development", () => {
    expect(isPreviewEnabled({ NODE_ENV: "development" })).toBe(true);
  });

  it("is off in a production build unless the flag is set", () => {
    expect(isPreviewEnabled({ NODE_ENV: "production" })).toBe(false);
    expect(isPreviewEnabled({ NODE_ENV: "production", NEXT_PUBLIC_SHOW_PREVIEW: "1" })).toBe(true);
    expect(isPreviewEnabled({ NODE_ENV: "production", VERCEL_ENV: "preview", NEXT_PUBLIC_SHOW_PREVIEW: "1" })).toBe(true);
  });

  it("is never on the production deployment, flag or not", () => {
    expect(isPreviewEnabled({ NODE_ENV: "production", VERCEL_ENV: "production" })).toBe(false);
    expect(isPreviewEnabled({ NODE_ENV: "production", VERCEL_ENV: "production", NEXT_PUBLIC_SHOW_PREVIEW: "1" })).toBe(false);
  });
});
