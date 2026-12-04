import type { SlipImages } from "@/server/data/slip-images";

/** An in-memory stand-in for the private `slips` bucket. */
export function fakeSlipImages() {
  const files = new Map<string, Uint8Array>();
  const images: SlipImages = {
    async put(slipId, jpeg) {
      if (files.has(slipId)) throw Object.assign(new Error("exists"), { code: 409 });
      files.set(slipId, jpeg);
    },
    async get(slipId) {
      return files.get(slipId) ?? null;
    },
    async remove(slipId) {
      files.delete(slipId);
    },
  };
  return { images, files };
}
