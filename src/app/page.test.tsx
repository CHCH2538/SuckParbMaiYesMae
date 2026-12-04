// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { getStrings } from "@/strings";
import HomePage from "./page";

describe("HomePage", () => {
  it("renders the Thai shell from the strings file", () => {
    const strings = getStrings();
    render(<HomePage />);
    expect(screen.getByRole("heading", { level: 1, name: strings.app.name })).toBeDefined();
    expect(screen.getByRole("heading", { level: 2, name: strings.home.heading })).toBeDefined();
    expect(screen.getByText(strings.app.tagline)).toBeDefined();
  });
});
