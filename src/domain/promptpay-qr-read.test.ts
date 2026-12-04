import { describe, expect, it } from "vitest";
import { parsePromptPayId } from "./promptpay-id";
import { crc16, promptPayPayload } from "./promptpay-qr";
import { readPromptPayQr } from "./promptpay-qr-read";

// Generated sample payloads only: no real person's QR. The IDs are the obviously fake ones the other
// PromptPay tests use.
const phone = parsePromptPayId("0812345678")!;
const nationalId = parsePromptPayId("1101700230708")!;

const f = (id: string, value: string) => `${id}${String(value.length).padStart(2, "0")}${value}`;
/** A payload from fields, closed with a correct CRC (or the given one). */
const payload = (body: string, crc?: string) => `${body}6304${crc ?? crc16(`${body}6304`)}`;
const promptPay = (account: string, aid = "A000000677010111") => f("29", f("00", aid) + account);
const head = (initiation = "11") => f("00", "01") + f("01", initiation);
const tail = f("53", "764") + f("58", "TH");

describe("readPromptPayQr", () => {
  it("reads the mobile number or national ID out of our own QR, with or without an amount", () => {
    expect(readPromptPayQr(promptPayPayload(phone))).toEqual({ ok: true, id: phone, hadAmount: false });
    expect(readPromptPayQr(promptPayPayload(nationalId))).toEqual({ ok: true, id: nationalId, hadAmount: false });
    // An amount in the uploaded QR is ignored: only the account is kept.
    expect(readPromptPayQr(promptPayPayload(phone, 123_45))).toEqual({ ok: true, id: phone, hadAmount: true });
  });

  it("reads a bank app's QR with extra fields (merchant name, additional data) and a lowercase CRC", () => {
    const body = head() + promptPay(f("01", "0066812345678")) + tail + f("59", "TEST NAME") + f("62", f("07", "ABC"));
    const text = payload(body);
    expect(readPromptPayQr(text)).toEqual({ ok: true, id: phone, hadAmount: false });
    expect(readPromptPayQr(` ${text.slice(0, -4)}${text.slice(-4).toLowerCase()}\n`)).toMatchObject({ ok: true });
  });

  it("refuses a bad checksum or a cut-off code as damaged", () => {
    const good = promptPayPayload(phone);
    const flipped = good.slice(0, -1) + (good.endsWith("0") ? "1" : "0");
    expect(readPromptPayQr(flipped)).toEqual({ ok: false, reason: "damaged" });
    // An edited account with the old CRC: the checksum catches it.
    expect(readPromptPayQr(good.replace("66812345678", "66899999999"))).toEqual({ ok: false, reason: "damaged" });
    expect(readPromptPayQr(good.slice(0, -10))).toEqual({ ok: false, reason: "damaged" });
  });

  it("refuses text that isn't an EMVCo payment code", () => {
    for (const text of ["", "https://example.com/pay", "hello", "0", "x".repeat(600), payload(f("01", "11") + f("00", "01") + tail)]) {
      expect(readPromptPayQr(text)).toEqual({ ok: false, reason: "not-payment" });
    }
  });

  it("refuses payment codes that aren't a PromptPay transfer to a mobile number or national ID", () => {
    const refused = {
      // Bill payment (tag 30) and a shop code (KShop, tag 31), with no tag 29.
      billPayment: payload(head() + f("30", f("00", "A000000677010112") + f("01", "099400016550100") + f("02", "REF1")) + tail),
      shop: payload(head() + f("31", f("00", "A000000677010113") + f("01", "004000001234567")) + tail),
      // A one-time-authorisation PromptPay code (another AID), and an unknown AID.
      ota: payload(head() + promptPay(f("01", "0066812345678") + f("05", "1234567890"), "A000000677010114") + tail),
      otherAid: payload(head() + promptPay(f("01", "0066812345678"), "A000000999999999") + tail),
      // A bank account (04), and e-Wallet IDs that aren't 15 digits.
      shortEwallet: payload(head() + promptPay(f("03", "14000081234567")) + tail),
      letterEwallet: payload(head() + promptPay(f("03", "14000081234567A")) + tail),
      bankAccount: payload(head() + promptPay(f("04", "0141234567890")) + tail),
      // Both a mobile number and a national ID: ambiguous.
      both: payload(head() + promptPay(f("01", "0066812345678") + f("02", "1101700230708")) + tail),
      // Foreign: another country or currency.
      foreign: payload(head() + promptPay(f("01", "0066812345678")) + f("53", "702") + f("58", "SG")),
      // A malformed number inside a well-formed code: a landline, a national ID with a bad check digit.
      landline: payload(head() + promptPay(f("01", "0066212345678")) + tail),
      badCheckDigit: payload(head() + promptPay(f("02", "1101700230709")) + tail),
      shortMobile: payload(head() + promptPay(f("01", "66812345678")) + tail),
    };
    for (const [name, text] of Object.entries(refused)) {
      expect([name, readPromptPayQr(text)]).toEqual([name, { ok: false, reason: "not-promptpay" }]);
    }
  });

  it("reads a 15-digit e-Wallet ID (sub-tag 03), as many bank apps' receive QRs carry", () => {
    const read = readPromptPayQr(payload(head() + promptPay(f("03", "140000812345678")) + tail));
    expect(read).toEqual({ ok: true, id: { kind: "ewallet", value: "140000812345678" }, hadAmount: false });
  });

  it("rebuilds an e-Wallet receive QR into a pay QR to the same e-Wallet, with the exact amount", () => {
    const uploaded = payload(head() + promptPay(f("03", "140000812345678")) + tail);
    const read = readPromptPayQr(uploaded);
    if (!read.ok) throw new Error("expected a reading");
    const pay = promptPayPayload(read.id, 12_345);
    expect(pay).toContain(f("29", f("00", "A000000677010111") + f("03", "140000812345678")));
    expect(pay).toContain(f("54", "123.45"));
    expect(readPromptPayQr(pay)).toEqual({ ok: true, id: read.id, hadAmount: true });
  });

  it("refuses a code with the same tag twice", () => {
    const body = head() + promptPay(f("01", "0066812345678")) + promptPay(f("01", "0066899999999")) + tail;
    expect(readPromptPayQr(payload(body))).toEqual({ ok: false, reason: "not-payment" });
  });

  it("rebuilds exactly the pay QR the typed number gives (SUC-11)", () => {
    const uploaded = payload(head("12") + promptPay(f("01", "0066812345678")) + tail + f("54", "999.00") + f("59", "TEST"));
    const read = readPromptPayQr(uploaded);
    if (!read.ok) throw new Error("expected a reading");
    expect(promptPayPayload(read.id, 50_000)).toBe(promptPayPayload(parsePromptPayId("081-234-5678")!, 50_000));
  });
});
