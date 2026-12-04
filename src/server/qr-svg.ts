import "server-only";
import qrcode from "qrcode-generator";

/** Navy modules on white, the PromptPay QR colours in both themes (see <PromptPayQR>). */
const INK = "#0A0F2C";
/** Quiet zone in modules. <PromptPayQR> adds its own white padding around the image. */
const MARGIN = 2;

/**
 * A QR code as SVG markup, for <PromptPayQR> (shown through an <img>, so nothing in it runs).
 * Error correction M: readable when slightly blurred or partly covered, and still small for a
 * PromptPay payload.
 */
export function qrSvg(text: string): string {
  const qr = qrcode(0, "M");
  qr.addData(text);
  qr.make();
  const count = qr.getModuleCount();
  const size = count + MARGIN * 2;
  let path = "";
  for (let row = 0; row < count; row++) {
    for (let col = 0; col < count; col++) {
      if (qr.isDark(row, col)) path += `M${col + MARGIN},${row + MARGIN}h1v1h-1z`;
    }
  }
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges">` +
    `<rect width="${size}" height="${size}" fill="#FFFFFF"/><path fill="${INK}" d="${path}"/></svg>`
  );
}
