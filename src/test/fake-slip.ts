import qrcode from "qrcode-generator";
import sharp from "sharp";
import { crc16 } from "@/domain/promptpay-qr";

const tlv = (id: string, value: string) => `${id}${String(value.length).padStart(2, "0")}${value}`;

/** A Slip QR's text, as Thai bank apps print it, for a made-up transfer. */
export function slipQrText(bankCode: string, transRef: string): string {
  const body = tlv("00", tlv("00", "000001") + tlv("01", bankCode) + tlv("02", transRef)) + tlv("51", "TH") + "9104";
  return body + crc16(body);
}

/** A made-up Slip photo: a white card with `qrText` as a QR in a corner (none when null). JPEG. */
export async function fakeSlipJpeg(qrText: string | null): Promise<Buffer> {
  const card = sharp({ create: { width: 600, height: 900, channels: 3, background: "#ffffff" } });
  if (qrText === null) return card.jpeg().toBuffer();
  const qr = qrcode(0, "M");
  qr.addData(qrText);
  qr.make();
  return card.composite([{ input: Buffer.from(qr.createSvgTag(6, 12)), left: 340, top: 620 }]).jpeg().toBuffer();
}
