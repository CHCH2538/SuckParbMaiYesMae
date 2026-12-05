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

  describe("after a forced LINE login came back unproven (SUC-59 safety net)", () => {
    const PHONE_BROWSER = "https://trippuan.example/trips/example/promptpay?openExternalBrowser=1";

    it("inside LINE: says why, and offers ONE way on, the phone's browser, never the LINE button again", () => {
      render(<FreshSignIn reason="promptpay" startUrl={START} cancelHref="/trips/example" notProven={{ openInPhoneBrowserUrl: PHONE_BROWSER }} />);
      const banner = screen.getByRole("status");
      expect(banner.textContent).toContain(t.notProven.title);
      expect(banner.textContent).toContain(t.notProven.inLine);
      expect(screen.getByRole("link", { name: t.notProven.openInBrowser }).getAttribute("href")).toBe(PHONE_BROWSER);
      // No loop: nothing on the screen starts LINE Login again, and nothing goes there by itself.
      expect(screen.queryByRole("link", { name: t.button })).toBeNull();
      expect(document.querySelector('a[href^="/auth/line/start"]')).toBeNull();
      expect(document.querySelector("meta[http-equiv]")).toBeNull();
      expect(screen.getAllByRole("link").map((link) => link.textContent)).toEqual([t.notProven.openInBrowser, t.cancel]);
    });

    it("outside LINE: the same title, and the ordinary LINE button", () => {
      render(<FreshSignIn reason="promptpay" startUrl={START} cancelHref="/" notProven={{ openInPhoneBrowserUrl: null }} />);
      const banner = screen.getByText(t.notProven.outside).closest("[role=status]")!;
      expect(banner.textContent).toContain(t.notProven.title);
      expect(banner.textContent).toContain(t.notProven.outside);
      expect(screen.getByRole("link", { name: t.button }).getAttribute("href")).toBe(START);
      expect(screen.queryByRole("link", { name: t.notProven.openInBrowser })).toBeNull();
    });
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
