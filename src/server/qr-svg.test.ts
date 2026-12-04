import qrcode from "qrcode-generator";
import { describe, expect, it } from "vitest";
import { qrSvg } from "./qr-svg";

const PAYLOAD = "00020101021229370016A000000677010111011300668123456785303764540810000.505802TH63049F9F";

describe("qrSvg", () => {
  it("draws exactly the dark modules of the QR, navy on white, with a 2-module quiet zone", () => {
    const svg = qrSvg(PAYLOAD);
    const qr = qrcode(0, "M");
    qr.addData(PAYLOAD);
    qr.make();
    const count = qr.getModuleCount();
    let dark = 0;
    for (let r = 0; r < count; r++) for (let c = 0; c < count; c++) if (qr.isDark(r, c)) dark++;

    expect(svg.startsWith("<svg ")).toBe(true);
    expect(svg).toContain(`viewBox="0 0 ${count + 4} ${count + 4}"`);
    expect(svg.match(/h1v1h-1z/g)).toHaveLength(dark);
    expect(svg).toContain('fill="#0A0F2C"');
    expect(svg).not.toMatch(/<script|on\w+=/i);
  });
});
