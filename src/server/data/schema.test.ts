import { describe, expect, it } from "vitest";
import { PROMPTPAY_COLUMNS, SEALED_PROMPTPAY_ID_MAX_LENGTH } from "../crypto/promptpay-envelope";
import { SCHEMA } from "./schema";

const promptPayColumns = () => SCHEMA.flatMap((t) => t.columns.filter((c) => c.key === "promptPayId").map((c) => ({ table: t.id, c })));

describe("schema", () => {
  it("every promptPayId column fits a 15-digit e-Wallet ID (SUC-48)", () => {
    const columns = promptPayColumns();
    expect(columns.length).toBeGreaterThan(0);
    for (const { c } of columns) expect(c.type === "varchar" && c.size >= 15).toBe(true);
  });

  it("every promptPayId column fits an encrypted e-Wallet ID (SUC-53)", () => {
    for (const { c } of promptPayColumns()) expect(c.type === "varchar" && c.size >= SEALED_PROMPTPAY_ID_MAX_LENGTH).toBe(true);
  });

  it("the cipher knows exactly the promptPayId columns the schema has (SUC-53)", () => {
    expect(PROMPTPAY_COLUMNS.map((c) => c.tableId).toSorted()).toEqual(promptPayColumns().map((c) => c.table).toSorted());
  });
});
