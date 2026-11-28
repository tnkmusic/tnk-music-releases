import { sha256 } from "@noble/hashes/sha256";
import { FileMode, type File } from "expo-file-system";

const CHUNK_SIZE = 64 * 1024;

/**
 * Calculates a file's SHA-256 hash using bounded-memory chunked reads.
 * Does not load the complete APK into memory.
 */
export function sha256File(file: File): string {
  const size = file.size;

  if (!Number.isSafeInteger(size) || size <= 0) {
    throw new Error("Cannot calculate checksum of an empty or invalid file");
  }

  const handle = file.open(FileMode.ReadOnly);

  try {
    const hash = sha256.create();
    let remaining = size;

    while (remaining > 0) {
      const chunk = handle.readBytes(
        Math.min(CHUNK_SIZE, remaining),
      );

      if (!chunk || chunk.length === 0) {
        throw new Error("Unexpected end of file while calculating checksum");
      }

      if (chunk.length > remaining) {
        throw new Error("File changed while calculating checksum");
      }

      hash.update(chunk);
      remaining -= chunk.length;
    }

    return Array.from(hash.digest())
      .map((byte) => byte.toString(16).padStart(2, "0"))
      .join("");
  } finally {
    handle.close();
  }
}
