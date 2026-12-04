// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { getStrings } from "@/strings";
import { SignInScene } from "./sign-in-scene";

const s = getStrings().signIn;
const START = "/auth/line/start?returnTo=%2F";

describe("SignInScene (S01, direction C)", () => {
  afterEach(cleanup);

  it("names the app as the heading, with the tagline and the official LINE button", () => {
    render(<SignInScene error={null} startUrl={START} />);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(`${getStrings().app.name} · ${s.heading}`);
    expect(screen.getByText(s.tagline)).toBeTruthy();
    const button = screen.getByRole("link", { name: s.lineButton });
    expect(button.getAttribute("href")).toBe(START);
    expect(button.className).toContain("bg-line-green");
    expect(screen.getByText(s.privacy)).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("shows no place names or airport codes: the screen is not about any one Trip", () => {
    const { container } = render(<SignInScene error={null} startUrl={START} />);
    const text = (container.textContent ?? "").replaceAll("LINE", "");
    expect(text).not.toMatch(/\b[A-Z]{3}\b/);
    expect(text).not.toMatch(/โตเกียว|สนามบิน|ขาออก/);
  });

  it("keeps the boarding pass and blob friends away from screen readers", () => {
    render(<SignInScene error={null} startUrl={START} />);
    expect(screen.getByText(s.passengerValue).closest("[aria-hidden='true']")).toBeTruthy();
  });

  it("cancelled: an info banner, and the button reads 'try again'", () => {
    render(<SignInScene error="cancelled" startUrl={START} />);
    expect(screen.getByText(s.cancelled)).toBeTruthy();
    expect(screen.getByText(s.cancelledHelp)).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByRole("link", { name: s.retryButton })).toBeTruthy();
  });

  it("failed: an alert banner, and the button reads 'try again'", () => {
    render(<SignInScene error="failed" startUrl={START} />);
    expect(screen.getByRole("alert").textContent).toContain(s.failed);
    expect(screen.getByText(s.failedHelp)).toBeTruthy();
    expect(screen.getByRole("link", { name: s.retryButton })).toBeTruthy();
  });
});
