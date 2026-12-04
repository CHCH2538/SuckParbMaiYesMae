import { describe, expect, it } from "vitest";
import { liffStateTarget } from "./liff-state";

const target = (state: string | null) =>
  liffStateTarget(new URLSearchParams(state === null ? "" : `liff.state=${encodeURIComponent(state)}`));

describe("liffStateTarget", () => {
  it("follows a path on this site, keeping its query", () => {
    expect(target("/trips/abc")).toBe("/trips/abc");
    expect(target("/trips/abc/collections/c1?member=m1")).toBe("/trips/abc/collections/c1?member=m1");
  });

  it("ignores a missing, empty or root state", () => {
    expect(target(null)).toBeNull();
    expect(target("")).toBeNull();
    expect(target("/")).toBeNull();
  });

  it("never leaves the site", () => {
    for (const state of ["https://evil.example/x", "//evil.example/x", "/\\evil.example", "\\\\evil.example", "evil.example", "javascript:alert(1)"]) {
      expect(target(state)).toBeNull();
    }
  });
});
