// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { getStrings } from "@/strings";
import { FreshSignIn, FreshSignInDone } from "./fresh-sign-in";

afterEach(cleanup);

const t = getStrings().reauth;
const START = "/auth/line/start?returnTo=%2Ftrips%2Fexample%2Fpromptpay";

describe("FreshSignIn", () => {
  it("names the step with a heading and says why, for the receiving account", () => {
    render(<FreshSignIn reason="promptpay" startUrl={START} cancelHref="/trips/example" />);
    const region = screen.getByRole("region", { name: t.title });
    expect(region.querySelector("h2")?.textContent).toBe(t.title);
    expect(screen.getByText(t.reason.promptpay)).toBeTruthy();
    expect(screen.queryByText(t.reason.deleteAccount)).toBeNull();
  });

  it("says why for my own PromptPay", () => {
    render(<FreshSignIn reason="myPromptPay" startUrl={START} cancelHref="/account" />);
    expect(screen.getByText(t.reason.myPromptPay)).toBeTruthy();
    expect(screen.queryByText(t.reason.promptpay)).toBeNull();
  });

  it("says why for deleting the account", () => {
    render(<FreshSignIn reason="deleteAccount" startUrl={START} cancelHref="/account" />);
    expect(screen.getByText(t.reason.deleteAccount)).toBeTruthy();
    expect(screen.queryByText(t.reason.promptpay)).toBeNull();
  });

  it("sends the LINE button to startUrl as given, described by the come-back note", () => {
    render(<FreshSignIn reason="promptpay" startUrl={START} cancelHref="/trips/example" />);
    const line = screen.getByRole("link", { name: t.button });
    expect(line.getAttribute("href")).toBe(START);
    expect(line.className).toContain("bg-line-green");
    const note = document.getElementById(line.getAttribute("aria-describedby") ?? "");
    expect(note?.textContent).toBe(t.comeBack);
  });

  it("ignores a second press while LINE opens", () => {
    render(<FreshSignIn reason="promptpay" startUrl={START} cancelHref="/trips/example" />);
    const line = screen.getByRole("link", { name: t.button });
    // jsdom can't follow the link; stop it after the component has seen the press.
    const stay = (event: Event) => event.preventDefault();
    document.addEventListener("click", stay);
    fireEvent.click(line);
    document.removeEventListener("click", stay);
    expect(line.getAttribute("aria-busy")).toBe("true");
    expect(screen.getByRole("status").textContent).toBe(t.busy);
  });

  it("puts Cancel last and sends it to cancelHref", () => {
    render(<FreshSignIn reason="promptpay" startUrl={START} cancelHref="/trips/example?tab=settings" />);
    const links = screen.getAllByRole("link");
    expect(links.map((link) => link.textContent)).toEqual([t.button, t.cancel]);
    expect(screen.getByRole("link", { name: t.cancel }).getAttribute("href")).toBe("/trips/example?tab=settings");
  });

  it("shows no banner without an error", () => {
    render(<FreshSignIn reason="promptpay" startUrl={START} cancelHref="/" />);
    expect(screen.queryByText(t.cancelled.title)).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("tells a person who backed out, politely, and keeps the button", () => {
    render(<FreshSignIn reason="promptpay" startUrl={START} cancelHref="/" error="cancelled" />);
    const banner = screen.getByText(t.cancelled.body).closest("[role]");
    expect(banner?.getAttribute("role")).toBe("status");
    expect(banner?.className).toContain("bg-sun");
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByRole("link", { name: t.button })).toBeTruthy();
  });

  it("alerts when LINE failed, and keeps the button", () => {
    render(<FreshSignIn reason="deleteAccount" startUrl={START} cancelHref="/" error="failed" />);
    const alert = screen.getByRole("alert");
    expect(alert.textContent).toContain(t.failed.title);
    expect(alert.textContent).toContain(t.failed.body);
    expect(alert.className).toContain("bg-tomato");
    expect(screen.getByRole("link", { name: t.button })).toBeTruthy();
  });

  it("hides the icon plate from screen readers", () => {
    const { container } = render(<FreshSignIn reason="promptpay" startUrl={START} cancelHref="/" />);
    const plate = container.querySelector("b");
    expect(plate?.closest("[aria-hidden=true]")).toBeTruthy();
  });
});

describe("FreshSignInDone", () => {
  it("announces the 10 minutes for each step", () => {
    const { rerender } = render(<FreshSignInDone reason="promptpay" />);
    expect(screen.getByRole("status").textContent).toContain(t.done.promptpay);
    rerender(<FreshSignInDone reason="deleteAccount" />);
    expect(screen.getByRole("status").textContent).toContain(t.done.deleteAccount);
  });
});
