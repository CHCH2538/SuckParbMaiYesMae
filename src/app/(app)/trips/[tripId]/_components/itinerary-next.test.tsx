// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ItineraryNext } from "./itinerary-next";

afterEach(cleanup);

describe("ItineraryNext", () => {
  it("lists up to 3 items with day, time, title and note", () => {
    render(
      <ItineraryNext
        href="/trips/t1/itinerary"
        items={[
          { itemId: "i1", date: "2027-04-04", time: "09:00", title: "teamLab Planets", note: "จองไว้แล้ว", isToday: true },
          { itemId: "i2", date: "2027-04-04", time: "13:30", title: "ราเมนอิจิรัน", isToday: true },
          { itemId: "i3", date: "2027-04-05", title: "ตลาดสึกิจิ", isToday: false },
          { itemId: "i4", date: "2027-04-05", title: "เกินมา", isToday: false },
        ]}
      />,
    );
    expect(screen.getByRole("heading", { name: "กำหนดการ" })).toBeTruthy();
    const rows = screen.getAllByRole("listitem").map((li) => li.textContent);
    expect(rows).toEqual(["วันนี้09:00teamLab Planetsจองไว้แล้ว", "วันนี้13:30ราเมนอิจิรัน", "5 เม.ย.ตลาดสึกิจิ"]);
    expect(screen.getByRole("link", { name: "ดูทั้งหมด กำหนดการ" }).getAttribute("href")).toBe("/trips/t1/itinerary");
  });

  it("says when there is nothing planned", () => {
    render(<ItineraryNext items={[]} />);
    expect(screen.getByText("ยังไม่มีกำหนดการ")).toBeTruthy();
    expect(screen.queryByRole("link")).toBeNull();
  });
});
