// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { getStrings } from "@/strings";
import AppError from "@/app/(app)/error";
import { ErrorScreen } from "./error-screen";

const t = getStrings();

function setOnline(value: boolean) {
  Object.defineProperty(window.navigator, "onLine", { configurable: true, get: () => value });
}

afterEach(() => {
  cleanup();
  setOnline(true);
  vi.restoreAllMocks();
});

describe("ErrorScreen (S20)", () => {
  it("online: says the page failed, in Thai, with retry and a way back to ทริปของฉัน", () => {
    setOnline(true);
    const retry = vi.fn();
    render(<ErrorScreen retry={retry} />);
    expect(screen.getByRole("heading", { level: 1, name: t.errors.failed.title })).toBeTruthy();
    expect(screen.getByText(t.errors.failed.body)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: t.tp.offline.retry }));
    expect(retry).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("link", { name: t.errors.toMyTrips }).getAttribute("href")).toBe("/");
  });

  it("offline: the OfflineState, whose one action is retry", () => {
    setOnline(false);
    const retry = vi.fn();
    render(<ErrorScreen retry={retry} />);
    expect(screen.getByRole("heading", { level: 1, name: t.tp.offline.title })).toBeTruthy();
    expect(screen.queryByRole("link")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: t.tp.offline.retry }));
    expect(retry).toHaveBeenCalledTimes(1);
  });

  it("follows the connection as it drops and comes back", () => {
    setOnline(true);
    render(<ErrorScreen retry={() => {}} />);
    act(() => {
      setOnline(false);
      window.dispatchEvent(new Event("offline"));
    });
    expect(screen.getByRole("heading", { level: 1, name: t.tp.offline.title })).toBeTruthy();
    act(() => {
      setOnline(true);
      window.dispatchEvent(new Event("online"));
    });
    expect(screen.getByRole("heading", { level: 1, name: t.errors.failed.title })).toBeTruthy();
  });

  it("the (app) error boundary logs the error and renders the screen inside main", () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const error = new Error("boom");
    render(<AppError error={error} retry={() => {}} />);
    expect(log).toHaveBeenCalledWith(error);
    expect(screen.getByRole("main")).toBeTruthy();
    expect(screen.getByRole("heading", { level: 1, name: t.errors.failed.title })).toBeTruthy();
  });
});
