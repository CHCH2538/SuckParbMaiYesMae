// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { getStrings, type Strings } from ".";
import { StringsProvider, useLocale, useStrings } from "./client";

afterEach(cleanup);

function Probe() {
  return (
    <p>
      {useLocale()}:{useStrings().app.name}
    </p>
  );
}

describe("StringsProvider", () => {
  it("without a provider: Thai", () => {
    render(<Probe />);
    expect(screen.getByText(`th:${getStrings("th").app.name}`)).toBeTruthy();
  });

  it("gives client components the catalogue and language the layout passed", () => {
    const english = { ...getStrings("th"), app: { ...getStrings("th").app, name: "Trip Puan" } } as Strings;
    render(
      <StringsProvider locale="en" strings={english}>
        <Probe />
      </StringsProvider>,
    );
    expect(screen.getByText("en:Trip Puan")).toBeTruthy();
  });
});
