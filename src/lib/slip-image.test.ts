// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { prepareSlipImage } from "./slip-image";

/** jsdom has no image decoding or canvas drawing: stand in for the two browser APIs used. */
function browser(bitmap: { width: number; height: number } | Error) {
  const drawn: number[][] = [];
  const close = vi.fn();
  vi.stubGlobal("createImageBitmap", vi.fn(async () => {
    if (bitmap instanceof Error) throw bitmap;
    return { ...bitmap, close };
  }));
  const canvas = document.createElement("canvas");
  vi.spyOn(canvas, "getContext").mockReturnValue({ drawImage: (_: unknown, ...rest: number[]) => drawn.push(rest) } as never);
  vi.spyOn(canvas, "toBlob").mockImplementation((done, type, quality) => done(new Blob([`jpeg ${type} ${quality}`], { type: "image/jpeg" })));
  vi.spyOn(document, "createElement").mockReturnValue(canvas);
  return { canvas, drawn, close };
}

afterEach(() => vi.unstubAllGlobals());

describe("prepareSlipImage", () => {
  it("draws the image with its longest edge at 2000 px and saves a JPEG at quality 0.85", async () => {
    const { canvas, drawn, close } = browser({ width: 3000, height: 6000 });
    const file = await prepareSlipImage(new File(["x"], "IMG_0001.HEIC", { type: "image/heic" }));
    expect([canvas.width, canvas.height]).toEqual([1000, 2000]);
    expect(drawn).toEqual([[0, 0, 1000, 2000]]);
    expect(file.type).toBe("image/jpeg");
    expect(file.name).toBe("slip.jpg");
    expect(await file.text()).toBe("jpeg image/jpeg 0.85");
    expect(close).toHaveBeenCalled();
  });

  it("never enlarges a small screenshot", async () => {
    const { canvas } = browser({ width: 750, height: 1334 });
    await prepareSlipImage(new File(["x"], "slip.png"));
    expect([canvas.width, canvas.height]).toEqual([750, 1334]);
  });

  it("throws when the browser cannot read the file as an image", async () => {
    browser(new Error("InvalidStateError"));
    await expect(prepareSlipImage(new File(["not an image"], "notes.txt"))).rejects.toThrow();
  });
});
