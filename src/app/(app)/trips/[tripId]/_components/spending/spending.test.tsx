// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { SpendingByCategory, SpendingByDay, SpendingCategoryTable, SpendingDayTable } from "./spending-charts";
import {
  CATEGORIES_D3,
  CATEGORIES_LONG,
  CATEGORIES_ONE,
  CATEGORIES_SIX,
  DAYS_D3,
  DAYS_FOURTEEN,
  DAYS_TWO,
  SPENDING_POOL_LOG_HREF,
  TODAY_D3,
  TODAY_FOURTEEN,
  TODAY_TWO,
  tripDays,
} from "./spending-fixtures";
import { categoryRows, daySeries, wholePercents } from "./spending-model";
import { SPENDING_VIEW_KEY, SpendingSection } from "./spending-section";

afterEach(cleanup);
beforeEach(() => window.localStorage.clear());

describe("spending model", () => {
  it("whole percents add up to 100", () => {
    expect(wholePercents([2_400_000, 1_344_000, 1_026_000, 570_000, 348_000])).toEqual([42, 24, 18, 10, 6]);
    expect(wholePercents([1, 1, 1]).reduce((a, b) => a + b, 0)).toBe(100);
    expect(wholePercents([0, 0])).toEqual([0, 0]);
  });

  it("shows up to 6 categories; 7 or more fold into the top 5 and one more row", () => {
    expect(categoryRows(CATEGORIES_SIX).every((r) => r.kind === "category")).toBe(true);
    const rows = categoryRows(CATEGORIES_LONG);
    expect(rows).toHaveLength(6);
    const more = rows.at(-1)!;
    expect(more.kind).toBe("more");
    if (more.kind === "more") {
      expect(more.count).toBe(2);
      expect(more.satang).toBe(130_000 + 86_000);
      expect(more.names).toEqual(["ช้อปปิ้ง", "อื่นๆ"]);
    }
    expect(rows.reduce((sum, r) => sum + r.percent, 0)).toBe(100);
  });

  it("the day average counts today, not the days to come", () => {
    const s = daySeries(DAYS_D3, TODAY_D3);
    expect(s.sofar).toBe(3);
    expect(s.daysSatang).toBe(5_688_000);
    expect(s.averageSatang).toBe(1_896_000);
    expect(s.points.map((p) => p.state)).toEqual(["past", "past", "today", "future", "future"]);
  });
});

describe("SpendingByCategory", () => {
  it("each row links to the Pool log for its category, with amount and % in words", () => {
    render(<SpendingByCategory categories={CATEGORIES_D3} />);
    const links = screen.getAllByRole("link");
    expect(links.map((l) => l.textContent?.split("฿")[0])).toEqual(["ที่พัก", "เดินทาง", "อาหาร", "กิจกรรม", "เครื่องดื่ม"]);
    expect(links[0]!.getAttribute("href")).toBe("/trips/t1/pool-log?category=stay");
    expect(links[0]!.textContent).toContain("฿24,000");
    expect(links[0]!.textContent).toContain("42% ของที่ใช้ไป");
  });

  it("the folded row is 'อีก 2 หมวด', never 'อื่นๆ', and lists what it holds", () => {
    let opened = 0;
    render(<SpendingByCategory categories={CATEGORIES_LONG} onShowAll={() => opened++} />);
    const more = screen.getByRole("button");
    expect(more.textContent).toContain("อีก 2 หมวด");
    expect(more.textContent).toContain("ช้อปปิ้ง, อื่นๆ");
    expect(screen.getAllByRole("link").some((l) => l.textContent?.startsWith("อื่นๆ"))).toBe(false);
    fireEvent.click(more);
    expect(opened).toBe(1);
  });

  it("one expense: one full row at 100%", () => {
    render(<SpendingByCategory categories={CATEGORIES_ONE} />);
    expect(screen.getByRole("link").textContent).toContain("100%");
  });
});

describe("SpendingByDay", () => {
  it("is one image whose name carries every day, today and the days to come", () => {
    render(<SpendingByDay days={DAYS_D3} today={TODAY_D3} />);
    const label = screen.getByRole("img").getAttribute("aria-label")!;
    expect(label).toContain("3 เม.ย. ฿31,800");
    expect(label).toContain("5 เม.ย. (วันนี้) ฿15,300");
    expect(label).toContain("7 เม.ย. ยังไม่ถึง");
    expect(label).toContain("เฉลี่ยวันละ ฿18,960 จาก 3 วันแรก");
    expect(screen.getByText("เส้นประ: เฉลี่ยวันละ ฿18,960 (3 วันแรก)")).toBeTruthy();
  });

  it("up to 5 days, every column prints its amount; days at ฿0 still get a column", () => {
    const { container } = render(<SpendingByDay days={tripDays(3, 3, [500_000, 0, 120_000])} today="2027-04-05" />);
    expect(container.textContent).toContain("฿5,000");
    expect(container.textContent).toContain("฿0");
    expect(container.querySelectorAll("[data-day-bar]")).toHaveLength(3);
  });

  it("a 2-day Trip: two columns, no '>5' compact labels", () => {
    const { container } = render(<SpendingByDay days={DAYS_TWO} today={TODAY_TWO} />);
    expect(container.textContent).toContain("3 เม.ย.");
    expect(container.textContent).toContain("วันนี้");
  });

  it("a 14-day Trip goes compact: day numbers, the range, and the highest day in words", () => {
    const { container } = render(<SpendingByDay days={DAYS_FOURTEEN} today={TODAY_FOURTEEN} />);
    expect(container.querySelectorAll("[data-day-bar]")).toHaveLength(9);
    expect(container.textContent).toContain("3–16 เม.ย.");
    expect(container.textContent).toContain("ใช้มากสุด 3 เม.ย. ฿31,800");
    expect(screen.getByRole("img").getAttribute("aria-label")).toContain("16 เม.ย. ยังไม่ถึง");
  });

  it("one day so far draws no average line", () => {
    const { container } = render(<SpendingByDay days={tripDays(3, 5, [2_400_000])} today="2027-04-03" />);
    expect(container.querySelector("[data-average]")).toBeNull();
  });

  it("says what was spent before the Trip in words", () => {
    render(<SpendingByDay days={DAYS_D3} today={TODAY_D3} beforeTripSatang={800_000} />);
    expect(screen.getByText("ก่อนเริ่มทริปใช้ไป ฿8,000 รวมอยู่ในยอดรวมแล้ว")).toBeTruthy();
  });
});

describe("plain-number tables", () => {
  it("lists every category, none folded, with the total", () => {
    render(<SpendingCategoryTable categories={CATEGORIES_LONG} />);
    const table = screen.getByRole("table", { name: "ใช้ไปแยกตามหมวด ทุกหมวด" });
    expect(within(table).getAllByRole("row")).toHaveLength(1 + 7 + 1);
    expect(table.textContent).toContain("อื่นๆ");
    expect(table.textContent).toContain("รวม 7 หมวด");
    expect(table.textContent).toContain("100%");
  });

  it("lists every day with today and the days to come in words, then the total and average", () => {
    render(<SpendingDayTable days={DAYS_D3} today={TODAY_D3} />);
    const table = screen.getByRole("table", { name: "ใช้ไปรายวัน" });
    const rows = within(table).getAllByRole("row");
    expect(rows[3]!.textContent).toContain("วันนี้");
    expect(rows[4]!.textContent).toContain("ยังไม่ถึง");
    expect(table.textContent).toContain("รวม 3 วันแรก฿56,880");
    expect(table.textContent).toContain("เฉลี่ยต่อวัน฿18,960");
  });
});

describe("SpendingSection", () => {
  const props = { categories: CATEGORIES_D3, days: DAYS_D3, today: TODAY_D3, poolLogHref: SPENDING_POOL_LOG_HREF };

  it("with nothing spent, says so in words: no toggles, no empty axes", () => {
    render(<SpendingSection {...props} categories={[]} days={tripDays(3, 5, [])} />);
    expect(screen.getByText(/ยังไม่มีรายจ่าย/)).toBeTruthy();
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.queryByRole("img")).toBeNull();
  });

  it("links to the Pool log and switches between category and day, chart and numbers", () => {
    render(<SpendingSection {...props} />);
    expect(screen.getByRole("link", { name: "ดูรายการ ใช้ไปกับอะไร" }).getAttribute("href")).toBe(SPENDING_POOL_LOG_HREF);
    expect(screen.getByText("5 หมวด · รวม ฿56,880 · กดหมวดเพื่อดูรายการ")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "รายวัน" }));
    expect(screen.getByRole("button", { name: "รายวัน" }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByRole("img")).toBeTruthy();
    expect(screen.getByText("3 วันแรกจาก 5 วัน · รวม ฿56,880")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "ดูเป็นตัวเลข" }));
    expect(screen.getByRole("table", { name: "ใช้ไปรายวัน" })).toBeTruthy();
    expect(window.localStorage.getItem(SPENDING_VIEW_KEY)).toBe("day:table");
  });

  it("remembers the view on this device", () => {
    window.localStorage.setItem(SPENDING_VIEW_KEY, "category:table");
    render(<SpendingSection {...props} />);
    expect(screen.getByRole("table", { name: "ใช้ไปแยกตามหมวด ทุกหมวด" })).toBeTruthy();
  });

  it("the folded row opens the full table and focus moves to it", () => {
    render(<SpendingSection {...props} categories={CATEGORIES_LONG} />);
    fireEvent.click(screen.getByRole("button", { name: /อีก 2 หมวด/ }));
    const table = screen.getByRole("table", { name: "ใช้ไปแยกตามหมวด ทุกหมวด" });
    expect(document.activeElement).toBe(table);
  });
});
