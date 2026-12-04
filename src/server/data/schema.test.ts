import { describe, expect, it } from "vitest";
import { SCHEMA } from "./schema";

describe("schema", () => {
  it("every promptPayId column fits a 15-digit e-Wallet ID (SUC-48)", () => {
    const columns = SCHEMA.flatMap((t) => t.columns.filter((c) => c.key === "promptPayId").map((c) => ({ table: t.id, c })));
    expect(columns.length).toBeGreaterThan(0);
    for (const { c } of columns) expect(c.type === "varchar" && c.size >= 15).toBe(true);
  });
});
