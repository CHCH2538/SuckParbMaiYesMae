// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { getStrings } from "@/strings";

vi.mock("@/server/auth/session", () => ({
  requireActor: vi.fn(async () => ({ userId: "U0123456789abcdef0123456789abcdef", name: "แพร" })),
}));
vi.mock("./actions", () => ({ signOut: vi.fn() }));

const { default: HomePage } = await import("./page");
const { requireActor } = await import("@/server/auth/session");

describe("HomePage", () => {
  it("requires sign-in, returning to /", async () => {
    render(await HomePage());
    expect(requireActor).toHaveBeenCalledWith("/");
  });

  it("greets the signed-in person in Thai from the strings file", async () => {
    const strings = getStrings();
    render(await HomePage());
    expect(screen.getAllByRole("heading", { level: 1, name: strings.app.name }).length).toBeGreaterThan(0);
    expect(screen.getAllByText(`${strings.home.greeting} แพร`).length).toBeGreaterThan(0);
    expect(screen.getAllByRole("button", { name: strings.home.signOut }).length).toBeGreaterThan(0);
  });
});
