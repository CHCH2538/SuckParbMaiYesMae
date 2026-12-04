import "server-only";
import { Storage } from "node-appwrite";
import { InputFile } from "node-appwrite/file";
import { createAdminClient } from "../appwrite";
import { BUCKETS } from "./schema";

/**
 * Where Slip images live: the private `slips` bucket, one file per Slip under the Slip's own ID. Only
 * the server API key reaches it. Tests pass an in-memory store instead.
 */
export type SlipImages = {
  put(slipId: string, jpeg: Uint8Array): Promise<void>;
  /** The image, or null when there is none. */
  get(slipId: string): Promise<Uint8Array | null>;
  /** Removes the image; a missing one is fine. */
  remove(slipId: string): Promise<void>;
};

const isNotFound = (error: unknown) => (error as { code?: number }).code === 404;

export function appwriteSlipImages(): SlipImages {
  const storage = new Storage(createAdminClient());
  const bucketId = BUCKETS.slips;
  return {
    async put(slipId, jpeg) {
      // No permissions: nobody but the API key can read it (the bucket has file security off too).
      await storage.createFile({ bucketId, fileId: slipId, file: InputFile.fromBuffer(jpeg, "slip.jpg"), permissions: [] });
    },
    async get(slipId) {
      try {
        return new Uint8Array(await storage.getFileView({ bucketId, fileId: slipId }));
      } catch (error) {
        if (isNotFound(error)) return null;
        throw error;
      }
    },
    async remove(slipId) {
      try {
        await storage.deleteFile({ bucketId, fileId: slipId });
      } catch (error) {
        if (!isNotFound(error)) throw error;
      }
    },
  };
}
