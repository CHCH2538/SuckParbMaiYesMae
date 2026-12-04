// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { C1, C2, payment } from "./fixtures.test-data";
import { PoolLogScreen, type PoolLogScreenProps } from "./pool-log-screen";
import { PoolLogTotals } from "./pool-log-totals";

beforeAll(() => {
  // The filter sheets (vaul) ask for these; jsdom has neither.
  window.matchMedia ??= ((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  })) as typeof window.matchMedia;
});

afterEach(cleanup);

const BASE = "/trips/t1/pool-log";
const entries = [payment("e1", "นุ่น", "2027-01-15T10:00:00Z"), payment("e2", "กาย", "2027-01-03T05:00:00Z")];

function renderScreen(props: Partial<PoolLogScreenProps> = {}) {
  return render(
    <PoolLogScreen
      totals={{ inSatang: 2_000_000, outSatang: 0, poolSatang: 2_000_000, shortfallSatang: 0 }}
      entries={entries}
      filters={{}}
      filterOptions={{
        members: [
          { memberId: "m1", displayName: "นุ่น", isViewer: true },
          { memberId: "m2", displayName: "กาย" },
        ],
        collections: [C2, C1],
        days: ["2027-01-15", "2027-01-03"],
      }}
      basePath={BASE}
      historyHref={`${BASE}/history`}
      {...props}
    />,
  );
}

describe("PoolLogScreen", () => {
  it("shows the totals, the history link, search, filters and the entries", () => {
    renderScreen({ moreHref: `${BASE}?limit=60` });
    expect(screen.getByText("เข้า")).toBeTruthy();
    expect(screen.getByText("เหลือ")).toBeTruthy();
    expect(screen.getByRole("link", { name: "ประวัติการแก้ไข" }).getAttribute("href")).toBe(`${BASE}/history`);
    expect(screen.getByRole("searchbox", { name: "ค้นหาในบันทึกกองกลาง" })).toBeTruthy();
    expect(screen.getByRole("group", { name: "ตัวกรอง" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "ดูเพิ่ม" }).getAttribute("href")).toBe(`${BASE}?limit=60`);
  });

  it("empty: totals at ฿0, says what will appear, no search or filters", () => {
    renderScreen({ entries: [], totals: { inSatang: 0, outSatang: 0, poolSatang: 0, shortfallSatang: 0 } });
    expect(screen.getByText("ยังไม่มีเงินเข้าออก")).toBeTruthy();
    expect(screen.queryByRole("searchbox")).toBeNull();
    expect(screen.queryByRole("group", { name: "ตัวกรอง" })).toBeNull();
    expect(screen.getByRole("link", { name: "ประวัติการแก้ไข" })).toBeTruthy();
  });

  it("filtered: what matched in place of the totals, and a way to clear", () => {
    renderScreen({
      filters: { member: "m1" },
      entries: entries.slice(0, 1),
      match: { count: 1, inSatang: 1_000_000, outSatang: 0 },
    });
    expect(screen.getByRole("status").textContent).toContain("1 รายการ · เข้า ฿10,000");
    expect(screen.queryByText("เหลือ")).toBeNull();
    expect(screen.getByRole("link", { name: "ล้างตัวกรอง" }).getAttribute("href")).toBe(BASE);
    expect(screen.getByRole("button", { name: /สมาชิก: นุ่น \(ฉัน\)/ })).toBeTruthy();
  });

  it("filtered-empty: says nothing matched once on screen, with one clear control (C-12)", () => {
    renderScreen({ filters: { member: "m2", date: "2027-01-15" }, entries: [], match: { count: 0, inSatang: 0, outSatang: 0 } });
    // The live region still says it, for screen readers only; the block below says it on screen.
    const status = screen.getByRole("status");
    expect(status.textContent).toBe("ไม่พบรายการ");
    expect(status.className).toContain("sr-only");
    expect(screen.getByRole("heading", { level: 2, name: "ไม่พบรายการที่ตรงกัน" })).toBeTruthy();
    expect(screen.getByText("ลองล้างตัวกรองหรือเปลี่ยนคำค้น")).toBeTruthy();
    expect(screen.getAllByRole("link", { name: "ล้างตัวกรอง" })).toHaveLength(1);
    expect(screen.getByRole("searchbox")).toBeTruthy();
  });

  it("search with no match names the search, and clears the search, not filters (C-12)", () => {
    renderScreen({ filters: { q: "บอม" }, entries: [], match: { count: 0, inSatang: 0, outSatang: 0 } });
    expect(screen.getByRole("heading", { level: 2, name: "ไม่พบ “บอม”" })).toBeTruthy();
    expect(screen.getByText("ลองค้นด้วยคำอื่น")).toBeTruthy();
    expect(screen.queryByRole("link", { name: "ล้างตัวกรอง" })).toBeNull();
    // One in the search field (the ✕) and one under the result.
    expect(screen.getAllByRole("link", { name: "ล้างคำค้น" }).map((a) => a.getAttribute("href"))).toContain(BASE);
  });

  it("search with matches: the clear link next to the count says ล้างคำค้น", () => {
    renderScreen({ filters: { q: "นุ่น" }, entries: entries.slice(0, 1), match: { count: 1, inSatang: 1_000_000, outSatang: 0 } });
    expect(screen.getByRole("status").textContent).toContain("1 รายการ");
    expect(screen.queryByRole("link", { name: "ล้างตัวกรอง" })).toBeNull();
    expect(screen.getAllByRole("link", { name: "ล้างคำค้น" })).toHaveLength(2);
  });

  it("keeps one live region for the count from the first render, so a search announces it (C-26)", () => {
    const { rerender } = renderScreen();
    const status = screen.getByRole("status");
    expect(status.textContent).toBe("");
    rerender(
      <PoolLogScreen
        totals={{ inSatang: 2_000_000, outSatang: 0, poolSatang: 2_000_000, shortfallSatang: 0 }}
        entries={entries.slice(0, 1)}
        filters={{ q: "นุ่น" }}
        filterOptions={{ members: [], collections: [], days: [] }}
        match={{ count: 1, inSatang: 1_000_000, outSatang: 0 }}
        basePath={BASE}
        historyHref={`${BASE}/history`}
      />,
    );
    expect(screen.getByRole("status")).toBe(status);
    expect(status.textContent).toContain("1 รายการ");
  });
});

describe("PoolLogTotals", () => {
  it("names in, out and what is left", () => {
    render(<PoolLogTotals totals={{ inSatang: 6_000_000, outSatang: 4_158_000, poolSatang: 1_842_000, shortfallSatang: 0 }} />);
    const cells = screen.getAllByRole("definition").map((d) => d.textContent);
    expect(screen.getAllByRole("term").map((d) => d.textContent)).toEqual(["เข้า", "ออก", "เหลือ"]);
    expect(cells).toEqual(["฿60,000", "฿41,580", "฿18,420"]);
  });

  it("with a Shortfall, the last cell says ขาด and the amount", () => {
    render(<PoolLogTotals totals={{ inSatang: 6_000_000, outSatang: 6_324_000, poolSatang: 0, shortfallSatang: 324_000 }} />);
    expect(screen.getAllByRole("term").map((d) => d.textContent)).toEqual(["เข้า", "ออก", "ขาด"]);
    expect(screen.getAllByRole("definition")[2]?.textContent).toContain("฿3,240");
  });
});
