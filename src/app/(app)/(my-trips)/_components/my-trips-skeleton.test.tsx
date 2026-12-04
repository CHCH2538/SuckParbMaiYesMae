// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { getStrings } from "@/strings";
import { MyTripsSkeleton } from "./my-trips-skeleton";

afterEach(cleanup);

describe("MyTripsSkeleton (S02 loading)", () => {
  it("keeps the real title and announces one loading status, with the tile shapes hidden", () => {
    const t = getStrings().home;
    render(<MyTripsSkeleton />);
    expect(screen.getByRole("heading", { level: 1, name: t.heading })).toBeTruthy();
    const status = screen.getByRole("status", { name: t.loading });
    // A live region announces its text, not its label: the loading line must be inside it as text.
    expect(status.textContent).toBe(t.loading);
    expect(status.firstElementChild?.getAttribute("aria-hidden")).toBe("true");
    expect(status.querySelectorAll("li")).toHaveLength(3);
  });
});
