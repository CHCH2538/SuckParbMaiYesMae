// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { collection, homeProps } from "./home-fixtures";
import { TripHome } from "./trip-home";
import type { TripHomeProps } from "./types";

afterEach(cleanup);

const renderHome = (extra: Partial<TripHomeProps> = {}) => render(<TripHome {...homeProps(extra)} />);
const h2s = () => screen.queryAllByRole("heading", { level: 2 }).map((h) => h.textContent);

const RECENT = (
  <ul>
    <li>นุ่น จ่ายรอบที่ 1</li>
  </ul>
);

describe("TripHome", () => {
  it("shows เพิ่มรายจ่าย in the Pool wallet block to the Trip creator and Money holder only, never on a Closed Trip", () => {
    const addExpense = () => screen.queryByRole("link", { name: "เพิ่มรายจ่าย" });
    const viewer = homeProps().viewer;
    renderHome();
    expect(addExpense()).toBeNull();
    cleanup();
    renderHome({ viewer: { ...viewer, isCreator: true } });
    expect(addExpense()?.getAttribute("href")).toBe("/trips/t1/pool-log?expense=new");
    cleanup();
    renderHome({ viewer: { ...viewer, isMoneyHolder: true }, phaseInfo: { phase: "trip", day: 2, days: 5 } });
    expect(addExpense()).toBeTruthy();
    cleanup();
    renderHome({ viewer: { ...viewer, isCreator: true, isMoneyHolder: true }, phaseInfo: { phase: "closed", closedOn: "2027-04-12" } });
    expect(addExpense()).toBeNull();
  });

  it("gives a Left member (SUC-26) their Collections with no pay action", () => {
    const viewer = homeProps().viewer;
    renderHome({ viewer: { ...viewer, isLeft: true } });
    expect(screen.getByRole("heading", { level: 2, name: "รอบเก็บเงิน" })).toBeTruthy();
    expect(screen.queryAllByRole("link").filter((a) => a.getAttribute("href")?.endsWith("/pay"))).toEqual([]);
    cleanup();
    renderHome();
    expect(screen.queryAllByRole("link").filter((a) => a.getAttribute("href")?.endsWith("/pay")).length).toBeGreaterThan(0);
  });

  it("pre-trip: Collections, who has paid, the Pool log, in that order", () => {
    renderHome({ recentPoolLog: RECENT });
    expect(h2s()).toEqual(["รอบเก็บเงิน", "ใครจ่ายแล้ว · เก็บเงินรอบที่ 1", "บันทึกกองกลาง"]);
    expect(screen.getByText("นุ่น จ่ายรอบที่ 1")).toBeTruthy();
    expect(screen.getByRole("link", { name: "ดูทั้งหมด บันทึกกองกลาง" }).getAttribute("href")).toBe("/trips/t1/pool-log");
  });

  it("hides the Balance row while the Balance is null (Stage 1) and the Itinerary when there is no data", () => {
    renderHome();
    expect(screen.queryByText("ยอดของฉัน")).toBeNull();
    expect(screen.queryByRole("heading", { name: "กำหนดการ" })).toBeNull();
  });

  it("shows the Balance row and the Itinerary when the server sends them", () => {
    renderHome({ balance: { satang: 0, hasShares: false }, itinerary: [] });
    expect(screen.getByText("ยอดของฉัน")).toBeTruthy();
    expect(screen.getByText("ยังไม่มีกำหนดการ")).toBeTruthy();
  });

  it("says the Pool log is empty in the phase's words", () => {
    renderHome();
    expect(screen.getByText("ยังไม่มีเงินเข้า พอมีคนจ่าย รายการจะขึ้นที่นี่")).toBeTruthy();
    cleanup();
    renderHome({ phaseInfo: { phase: "trip", day: 1, days: 5 } });
    expect(screen.getByText("ยังไม่มีรายการในกองกลาง")).toBeTruthy();
  });

  it("pre-trip: one waiting banner when a Slip waits for the Money holder", () => {
    renderHome({ collections: [collection(1, { status: "waiting", slipSentOn: "2027-01-03" })] });
    expect(screen.getAllByRole("status").map((s) => s.textContent)).toEqual([
      "สลิปรอคนถือเงินตรวจแพรจะเช็กเงินเข้าบัญชีแล้วกดยืนยัน ผลจะขึ้นที่หน้านี้ ไม่ต้องจ่ายซ้ำ",
    ]);
  });

  it("trip: Balance, Collections still owed, the spending slot, then the Pool log", () => {
    renderHome({
      phaseInfo: { phase: "trip", day: 2, days: 5 },
      balance: { satang: 275_000, hasShares: true },
      collections: [collection(1, { status: "paid", paidSatang: 1_000_000, remainingSatang: 0 }, { paidCount: 6 }), collection(2)],
      spendingSlot: <section><h2>ใช้ไปกับอะไร</h2></section>,
    });
    expect(h2s()).toEqual(["รอบเก็บเงิน", "ใครจ่ายแล้ว · เก็บเงินรอบที่ 2", "ใช้ไปกับอะไร", "บันทึกกองกลาง"]);
    expect(screen.getByText("ยอดของฉัน")).toBeTruthy();
    // Collection 1 is fully paid, so it is not on the home during the Trip.
    expect(screen.queryByText(/เก็บเงินรอบที่ 1/)).toBeNull();
  });

  it("trip: a Shortfall banner beats the waiting banner", () => {
    renderHome({
      phaseInfo: { phase: "trip", day: 4, days: 5 },
      pool: { walletSatang: 0, collectedSatang: 6_000_000, targetSatang: 6_000_000, spentSatang: 6_324_000, shortfallSatang: 324_000 },
      collections: [collection(1, { status: "waiting" })],
    });
    const banners = screen.getAllByRole("status");
    expect(banners).toHaveLength(1);
    expect(banners[0]?.textContent).toContain("เงินกองกลางขาด ฿3,240");
    expect(banners[0]?.textContent).toContain("แพร (คนถือเงิน)");
  });

  it("trip: the Shortfall Banner offers เก็บเงินเพิ่ม to whoever can start a Collection", () => {
    const pool = { walletSatang: 0, collectedSatang: 6_000_000, targetSatang: 6_000_000, spentSatang: 6_324_000, shortfallSatang: 324_000 };
    renderHome({
      phaseInfo: { phase: "trip", day: 4, days: 5 },
      pool,
      viewer: { memberId: "m0", displayName: "ต้น", isCreator: true, isMoneyHolder: false, canCreateCollection: true },
      collections: [],
    });
    const topUp = screen.getByRole("link", { name: "เก็บเงินเพิ่ม" });
    expect(topUp.getAttribute("href")).toBe("/trips/t1/collections/new?topUp=1");
    // The action is outside the Banner's status region.
    expect(screen.getByRole("status").contains(topUp)).toBe(false);
    cleanup();
    renderHome({ phaseInfo: { phase: "trip", day: 4, days: 5 }, pool, collections: [] });
    expect(screen.queryByRole("link", { name: "เก็บเงินเพิ่ม" })).toBeNull();
  });

  it("trip: the ยอดของฉัน row opens the viewer's own Balance breakdown", () => {
    renderHome({ phaseInfo: { phase: "trip", day: 2, days: 5 }, balance: { satang: 27_500, hasShares: true } });
    expect(screen.getByRole("link", { name: /ยอดของฉัน/ }).getAttribute("href")).toBe("/trips/t1/balance/m2");
  });

  it("trip: no Collections section when everyone has paid", () => {
    renderHome({ phaseInfo: { phase: "trip", day: 2, days: 5 }, collections: [collection(1, {}, { paidCount: 6 })] });
    expect(h2s()).toEqual(["บันทึกกองกลาง"]);
  });

  it("settling: the Settlement slot and the Pool log; no Collections, Itinerary or spending", () => {
    renderHome({
      phaseInfo: { phase: "settling" },
      settlementSlot: <section><h2>ที่ฉันต้องโอน</h2></section>,
      spendingSlot: <p>chart</p>,
      itinerary: [],
    });
    expect(h2s()).toEqual(["ที่ฉันต้องโอน", "บันทึกกองกลาง"]);
    expect(screen.queryByText("chart")).toBeNull();
  });

  it("closed: read-only summary with no actions and no approvals", () => {
    renderHome({
      phaseInfo: { phase: "closed", closedOn: "2027-04-12" },
      pool: { walletSatang: 0, collectedSatang: 6_000_000, targetSatang: 6_000_000, spentSatang: 6_324_000, shortfallSatang: 0 },
      approvalsSlot: <p>approvals</p>,
    });
    expect(screen.getByText("เก็บเข้ากองกลาง")).toBeTruthy();
    expect(screen.getByRole("link", { name: /บันทึกกองกลาง/ }).getAttribute("href")).toBe("/trips/t1/pool-log");
    expect(screen.getByRole("link", { name: /สมาชิกและยอด/ }).getAttribute("href")).toBe("/trips/t1/members");
    expect(screen.getByText("ทริปปิดแล้ว แก้ไขข้อมูลไม่ได้")).toBeTruthy();
    expect(screen.queryByText("approvals")).toBeNull();
    expect(screen.queryByRole("link", { name: /จ่าย/ })).toBeNull();
  });

  it("puts the approvals slot first and its count on the หน้าทริป tab", () => {
    renderHome({ approvalsSlot: <p>approvals</p>, approvalsCount: 2 });
    expect(screen.getByText("approvals")).toBeTruthy();
    const nav = screen.getByRole("navigation", { name: "เมนูทริป" });
    const home = within(nav).getByRole("link", { name: /หน้าทริป/ });
    expect(home.getAttribute("aria-current")).toBe("page");
    expect(home.textContent).toContain("2 รายการรออนุมัติ");
    expect(within(nav).getByRole("link", { name: "กองกลาง" }).getAttribute("href")).toBe("/trips/t1/pool-log");
  });

  it("a Money holder request is one sun Banner under the hero that links to the request", () => {
    renderHome({
      moneyHolderRequest: { requestedBy: "ต้น", href: "/trips/t1/members#holder-request" },
      collections: [collection(1, { status: "waiting" })],
    });
    const link = screen.getByRole("link", { name: /ต้นขอให้คุณเป็นคนถือเงิน/ });
    expect(link.getAttribute("href")).toBe("/trips/t1/members#holder-request");
    expect(link.textContent).toContain("ดูคำขอ แล้วเลือกรับหรือไม่รับ");
    // It takes the waiting banner's place: one banner per screen.
    expect(screen.queryByText("สลิปรอคนถือเงินตรวจ")).toBeNull();
    // It comes before the Collections.
    const collections = screen.getByRole("heading", { name: "รอบเก็บเงิน" });
    expect(link.compareDocumentPosition(collections) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("closed: no Money holder request", () => {
    renderHome({
      phaseInfo: { phase: "closed", closedOn: "2027-04-12" },
      moneyHolderRequest: { requestedBy: "ต้น", href: "/x" },
    });
    expect(screen.queryByRole("link", { name: /ขอให้คุณเป็นคนถือเงิน/ })).toBeNull();
  });

  it("the Trip creator or Money holder starts another Collection from the Collections head", () => {
    renderHome({ viewer: { memberId: "m0", displayName: "ต้น", isCreator: true, isMoneyHolder: false, canCreateCollection: true } });
    const head = screen.getByRole("heading", { name: "รอบเก็บเงิน" }).closest("section")!;
    expect(within(head).getByRole("link", { name: "เก็บเงินรอบใหม่" }).getAttribute("href")).toBe(homeProps().hrefs.newCollection);
    // The empty state's "เริ่มเก็บเงิน" is not shown once a Collection exists.
    expect(screen.queryByRole("link", { name: "เริ่มเก็บเงิน" })).toBeNull();
  });

  it("no Collection yet: the empty state's button, and no section link", () => {
    renderHome({ viewer: { memberId: "m0", displayName: "ต้น", isCreator: true, isMoneyHolder: false, canCreateCollection: true }, collections: [] });
    expect(screen.getByRole("link", { name: "เริ่มเก็บเงิน" })).toBeTruthy();
    expect(screen.queryByRole("link", { name: "เก็บเงินรอบใหม่" })).toBeNull();
  });

  it("closed: no new Collection entry point, even if a viewer flag says otherwise", () => {
    renderHome({
      phaseInfo: { phase: "closed", closedOn: "2027-04-12" },
      viewer: { memberId: "m0", displayName: "ต้น", isCreator: true, isMoneyHolder: false, canCreateCollection: true },
      collections: [collection(1, { status: "paid", paidSatang: 1_000_000, remainingSatang: 0 }, { paidCount: 6 })],
    });
    expect(screen.queryByRole("link", { name: "เก็บเงินรอบใหม่" })).toBeNull();
    expect(screen.queryByRole("link", { name: "เริ่มเก็บเงิน" })).toBeNull();
    expect(screen.queryAllByRole("link").some((a) => a.getAttribute("href") === homeProps().hrefs.newCollection)).toBe(false);
  });

  const CREATOR = { memberId: "m0", displayName: "ต้น", isCreator: true, isMoneyHolder: false, canCreateCollection: true };
  const ALL_PAID = [collection(1, { status: "paid", paidSatang: 1_000_000, remainingSatang: 0 }, { paidCount: 6 })];

  it("trip, every Collection paid, Trip creator: the Collections head with its link over one muted line", () => {
    renderHome({ phaseInfo: { phase: "trip", day: 2, days: 5 }, viewer: CREATOR, collections: ALL_PAID });
    expect(h2s()).toEqual(["รอบเก็บเงิน", "บันทึกกองกลาง"]);
    const section = screen.getByRole("heading", { name: "รอบเก็บเงิน" }).closest("section")!;
    expect(within(section).getByRole("link", { name: "เก็บเงินรอบใหม่" }).getAttribute("href")).toBe(homeProps().hrefs.newCollection);
    expect(within(section).getByText("ทุกคนจ่ายครบทุกรอบแล้ว")).toBeTruthy();
    // No who-paid grid and no empty-state button.
    expect(screen.queryByRole("link", { name: "เริ่มเก็บเงิน" })).toBeNull();
  });

  it("trip, every Collection paid, plain Member: no Collections section", () => {
    renderHome({ phaseInfo: { phase: "trip", day: 2, days: 5 }, collections: ALL_PAID });
    expect(screen.queryByRole("heading", { name: "รอบเก็บเงิน" })).toBeNull();
    expect(screen.queryByText("ทุกคนจ่ายครบทุกรอบแล้ว")).toBeNull();
  });

  it("trip, a Collection still owed, Trip creator: the Collection with the head link, no all-paid line", () => {
    renderHome({ phaseInfo: { phase: "trip", day: 2, days: 5 }, viewer: CREATOR, collections: [...ALL_PAID, collection(2)] });
    expect(screen.getByRole("link", { name: "เก็บเงินรอบใหม่" })).toBeTruthy();
    expect(screen.queryByText("ทุกคนจ่ายครบทุกรอบแล้ว")).toBeNull();
  });

  it("settling: the Trip creator keeps the Collections head after the Settlement slot; a plain Member does not", () => {
    const settling = { phaseInfo: { phase: "settling" as const }, settlementSlot: <section><h2>ที่ฉันต้องโอน</h2></section>, collections: ALL_PAID };
    renderHome({ ...settling, viewer: CREATOR });
    expect(h2s()).toEqual(["ที่ฉันต้องโอน", "รอบเก็บเงิน", "บันทึกกองกลาง"]);
    expect(screen.getByRole("link", { name: "เก็บเงินรอบใหม่" })).toBeTruthy();
    expect(screen.getByText("ทุกคนจ่ายครบทุกรอบแล้ว")).toBeTruthy();
    cleanup();
    renderHome(settling);
    expect(h2s()).toEqual(["ที่ฉันต้องโอน", "บันทึกกองกลาง"]);
  });

  it("pre-trip, no Collection yet, Trip creator: still the empty state, not the all-paid line", () => {
    renderHome({ viewer: CREATOR, collections: [] });
    expect(screen.getByRole("link", { name: "เริ่มเก็บเงิน" })).toBeTruthy();
    expect(screen.queryByText("ทุกคนจ่ายครบทุกรอบแล้ว")).toBeNull();
  });

  it("a plain Member gets no new Collection link", () => {
    renderHome();
    expect(screen.queryByRole("link", { name: "เก็บเงินรอบใหม่" })).toBeNull();
  });
});
