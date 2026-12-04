import "server-only";
import { Storage } from "node-appwrite";
import { InputFile } from "node-appwrite/file";
import { createAdminClient } from "../appwrite";
import { BUCKETS } from "./schema";

/**
 * Where Receipt photos live (SUC-21): the private bucket shared with Slips (schema.ts BUCKETS), one file per Receipt under its own
 * ID (a replaced Receipt gets a new ID). Only the server API key reaches it. Tests pass an in-memory store.
 */
export type ReceiptImages = {
  put(fileId: string, jpeg: Uint8Array): Promise<void>;
  /** The image, or null when there is none. */
  get(fileId: string): Promise<Uint8Array | null>;
  /** Removes the image; a missing one is fine. */
  remove(fileId: string): Promise<void>;
};

const isNotFound = (error: unknown) => (error as { code?: number }).code === 404;

export function appwriteReceiptImages(): ReceiptImages {
  const storage = new Storage(createAdminClient());
  const bucketId = BUCKETS.receipts;
  return {
    async put(fileId, jpeg) {
      // No permissions: nobody but the API key can read it (the bucket has file security off too).
      await storage.createFile({ bucketId, fileId, file: InputFile.fromBuffer(jpeg, "receipt.jpg"), permissions: [] });
    },
    async get(fileId) {
      try {
        return new Uint8Array(await storage.getFileView({ bucketId, fileId }));
      } catch (error) {
        if (isNotFound(error)) return null;
        throw error;
      }
    },
    async remove(fileId) {
      try {
        await storage.deleteFile({ bucketId, fileId });
      } catch (error) {
        if (!isNotFound(error)) throw error;
      }
    },
  };
}
