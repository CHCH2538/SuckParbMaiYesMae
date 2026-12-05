import { beforeEach, describe, expect, it, vi } from "vitest";

const revalidatePath = vi.fn();
vi.mock("next/cache", () => ({ revalidatePath: (p: string) => revalidatePath(p) }));
const runAction = vi.fn();
vi.mock("@/server/data", () => ({ runAction: (...args: unknown[]) => runAction(...args) }));
vi.mock("@/server/data/claude-grants", () => ({ disconnectClaude: { name: "disconnectClaude" } }));

const { disconnectClaudeAction } = await import("./actions");

const form = (grantId: string) => {
  const data = new FormData();
  data.append("grantId", grantId);
  return data;
};

beforeEach(() => {
  runAction.mockReset();
  revalidatePath.mockClear();
});

describe("disconnectClaudeAction (SUC-29)", () => {
  it("sends only the grant ID to disconnectClaude and refreshes the list", async () => {
    runAction.mockResolvedValueOnce({ ok: true, data: undefined });
    await expect(disconnectClaudeAction(null, form("a".repeat(32)))).resolves.toEqual({ ok: true, data: undefined });
    expect(runAction).toHaveBeenCalledWith({ name: "disconnectClaude" }, { grantId: "a".repeat(32) });
    expect(revalidatePath).toHaveBeenCalledWith("/account/claude");
  });

  it("passes a refusal back (someone else's connection)", async () => {
    runAction.mockResolvedValueOnce({ ok: false, error: "forbidden" });
    await expect(disconnectClaudeAction(null, form("b".repeat(32)))).resolves.toEqual({ ok: false, error: "forbidden" });
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});
