import { describe, expect, it } from "vitest";
import { isPublicPath } from "./public-paths";

describe("isPublicPath", () => {
  it.each(["/sign-in", "/auth/line/start", "/auth/line/callback", "/api/health"])("%s is public", (path) => {
    expect(isPublicPath(path)).toBe(true);
  });

  it.each(["/", "/trips/1", "/join/abc", "/sign-in-evil", "/api/healthz", "/auth"])("%s needs sign-in", (path) => {
    expect(isPublicPath(path)).toBe(false);
  });
});
