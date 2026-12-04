// Saves the PromptPay QR as a PNG in the browser. The SVG comes from the server; this only rasterises it.
// Inside LINE (LIFF in-app browser) a plain download often does nothing, so the share sheet comes first:
// it offers "Save image" on iOS and Android. A browser without file sharing gets an <a download>.

/** QR modules are drawn this big; bank apps read it well from a photo. */
const QR_PX = 960;
/** The white quiet zone around the QR, so bank apps find the edges. */
const MARGIN_PX = 96;

export type SaveQrResult = "shared" | "downloaded" | "cancelled";

/** Gives the SVG a fixed size: some browsers draw a viewBox-only SVG at 0×0 or 300×150. */
function sizedSvg(svg: string): string {
  const doc = new DOMParser().parseFromString(svg, "image/svg+xml");
  const root = doc.documentElement;
  if (root.nodeName.toLowerCase() !== "svg") throw new Error("qr_not_svg");
  root.setAttribute("width", String(QR_PX));
  root.setAttribute("height", String(QR_PX));
  return new XMLSerializer().serializeToString(root);
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("qr_image_load"));
    image.src = src;
  });
}

/** The QR on white with a margin, as a PNG blob. */
export async function qrPngBlob(svg: string): Promise<Blob> {
  const image = await loadImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(sizedSvg(svg))}`);
  const side = QR_PX + MARGIN_PX * 2;
  const canvas = document.createElement("canvas");
  canvas.width = side;
  canvas.height = side;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("qr_no_canvas");
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, side, side);
  context.imageSmoothingEnabled = false;
  context.drawImage(image, MARGIN_PX, MARGIN_PX, QR_PX, QR_PX);
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("qr_no_blob"))), "image/png");
  });
}

function isAbort(error: unknown): boolean {
  return error instanceof DOMException && error.name === "AbortError";
}

/** Shares the PNG when the browser can share files, else downloads it. Throws when neither works. */
export async function saveQrImage(svg: string, fileName: string): Promise<SaveQrResult> {
  const blob = await qrPngBlob(svg);
  const file = new File([blob], fileName, { type: "image/png" });

  if (typeof navigator.canShare === "function" && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return "shared";
    } catch (error) {
      if (isAbort(error)) return "cancelled";
      // A share that fails for another reason (not allowed in this browser) falls back to a download.
    }
  }

  const url = URL.createObjectURL(blob);
  try {
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    link.rel = "noopener";
    document.body.append(link);
    link.click();
    link.remove();
  } finally {
    // Give the browser a moment to start the download before the URL goes away.
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return "downloaded";
}
