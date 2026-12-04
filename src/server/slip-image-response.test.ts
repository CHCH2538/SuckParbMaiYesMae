import { describe, expect, it } from "vitest";
import { slipImageResponse } from "./slip-image-response";

describe("slipImageResponse", () => {
  it("serves the JPEG privately: no-store, nosniff", async () => {
    const response = slipImageResponse(new Uint8Array([0xff, 0xd8, 0xff, 0xd9]));
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("image/jpeg");
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(response.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(new Uint8Array([0xff, 0xd8, 0xff, 0xd9]));
  });

  it("answers anyone not allowed with an empty 404, also no-store", async () => {
    const response = slipImageResponse(null);
    expect(response.status).toBe(404);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(response.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(await response.text()).toBe("");
  });
});
