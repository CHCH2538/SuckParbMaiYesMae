import { describe, expect, it } from "vitest";
import { formErrors } from "./issues";

const messages = { other: "other", amount: { too_small: "too small" } };

describe("formErrors", () => {
  it("shows the plain try-later line for too many writes in a minute (SUC-52)", () => {
    expect(formErrors({ ok: false, error: "rate_limited" }, messages, "failed")).toEqual({
      fields: new Map(),
      form: "ลองใหม่อีกครั้งในอีกสักครู่",
    });
  });

  it("keeps the form's own line for failed and forbidden", () => {
    expect(formErrors({ ok: false, error: "failed" }, messages, "failed").form).toBe("failed");
    expect(formErrors({ ok: false, error: "forbidden" }, messages, "failed").form).toBe("failed");
  });
});
