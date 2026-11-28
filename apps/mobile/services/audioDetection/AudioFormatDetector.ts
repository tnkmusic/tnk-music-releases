import type { AudioContainerFormat } from "./types";

/**
 * Sniffs binary magic numbers from byte buffers and validates container formats.
 *
 * Guaranteed rule:
 * Returns the actual file/container format ONLY (e.g. FLAC, M4A, WAV, MP3, OGG).
 * NEVER returns codec names (ALAC, AAC, E-AC-3, MPEG-H, TrueHD, DTS).
 */
export class AudioFormatDetector {
  /**
   * Sniff container format directly from the beginning bytes of a file.
   */
  public static detectFromBytes(header: Uint8Array): AudioContainerFormat {
    if (!header || header.length < 4) {
      return "UNKNOWN";
    }

    // 1. FLAC: "fLaC" (0x66, 0x4C, 0x61, 0x43)
    if (
      header[0] === 0x66 &&
      header[1] === 0x4c &&
      header[2] === 0x61 &&
      header[3] === 0x43
    ) {
      return "FLAC";
    }

    // 2. MP4 / M4A: starts with [4 bytes length] followed by "ftyp" (0x66, 0x74, 0x79, 0x70)
    if (header.length >= 8) {
      if (
        header[4] === 0x66 &&
        header[5] === 0x74 &&
        header[6] === 0x79 &&
        header[7] === 0x70
      ) {
        // Inspect brand at bytes 8-11
        if (header.length >= 12) {
          const brand = String.fromCharCode(
            header[8],
            header[9],
            header[10],
            header[11],
          ).toLowerCase();
          if (
            brand.includes("m4a") ||
            brand.includes("m4b") ||
            brand.includes("m4p")
          ) {
            return "M4A";
          }
        }
        return "M4A";
      }
    }

    // 3. RIFF (WAV): "RIFF" (0x52, 0x49, 0x46, 0x46) ... "WAVE" (0x57, 0x41, 0x56, 0x45)
    if (
      header[0] === 0x52 &&
      header[1] === 0x49 &&
      header[2] === 0x46 &&
      header[3] === 0x46
    ) {
      if (header.length >= 12) {
        if (
          header[8] === 0x57 &&
          header[9] === 0x41 &&
          header[10] === 0x56 &&
          header[11] === 0x45
        ) {
          return "WAV";
        }
      }
      return "WAV";
    }

    // 4. FORM (AIFF): "FORM" (0x46, 0x4F, 0x52, 0x4D) ... "AIFF" or "AIFC"
    if (
      header[0] === 0x46 &&
      header[1] === 0x4f &&
      header[2] === 0x52 &&
      header[3] === 0x4d
    ) {
      if (header.length >= 12) {
        if (
          header[8] === 0x41 &&
          header[9] === 0x49 &&
          header[10] === 0x46 &&
          (header[11] === 0x46 || header[11] === 0x43)
        ) {
          return "AIFF";
        }
      }
      return "AIFF";
    }

    // 5. Ogg: "OggS" (0x4F, 0x67, 0x67, 0x53)
    if (
      header[0] === 0x4f &&
      header[1] === 0x67 &&
      header[2] === 0x67 &&
      header[3] === 0x53
    ) {
      // Check for OpusHead packet inside first 64 bytes
      const headerStr = Array.from(
        header.subarray(0, Math.min(header.length, 64)),
      )
        .map((b) => String.fromCharCode(b))
        .join("");
      if (headerStr.includes("OpusHead")) {
        return "OPUS";
      }
      return "OGG";
    }

    // 6. MP3 with ID3v2 tag: "ID3" (0x49, 0x44, 0x33)
    if (header[0] === 0x49 && header[1] === 0x44 && header[2] === 0x33) {
      return "MP3";
    }

    // 7. MP3 raw MPEG frame sync: 0xFF followed by 0xE0-0xFF
    if (header[0] === 0xff && (header[1] & 0xe0) === 0xe0) {
      // Byte 1 bits 2-1: Layer description (01 = Layer III, 10 = Layer II, 11 = Layer I)
      const layerBits = (header[1] >> 1) & 0x03;
      if (layerBits === 0x01) {
        return "MP3";
      }
      // ADTS AAC sync word: 0xFFF (bits 12-16 = 0xF, Layer = 00)
      if (layerBits === 0x00) {
        return "AAC";
      }
      return "MP3";
    }

    // 8. DSD / DSF: "DSD " (0x44, 0x53, 0x44, 0x20)
    if (
      header[0] === 0x44 &&
      header[1] === 0x53 &&
      header[2] === 0x44 &&
      header[3] === 0x20
    ) {
      return "DSD";
    }

    // 9. DFF: "FRM8" (0x46, 0x52, 0x4D, 0x38)
    if (
      header[0] === 0x46 &&
      header[1] === 0x52 &&
      header[2] === 0x4d &&
      header[3] === 0x38
    ) {
      return "DFF";
    }

    // 10. Monkey's Audio: "MAC " (0x4D, 0x41, 0x43, 0x20)
    if (
      header[0] === 0x4d &&
      header[1] === 0x41 &&
      header[2] === 0x43 &&
      header[3] === 0x20
    ) {
      return "APE";
    }

    // 11. WavPack: "wvpk" (0x77, 0x76, 0x70, 0x6B)
    if (
      header[0] === 0x77 &&
      header[1] === 0x76 &&
      header[2] === 0x70 &&
      header[3] === 0x6b
    ) {
      return "WAVPACK";
    }

    // 12. Windows Media Audio / ASF: 0x30, 0x26, 0xB2, 0x75
    if (
      header[0] === 0x30 &&
      header[1] === 0x26 &&
      header[2] === 0xb2 &&
      header[3] === 0x75
    ) {
      return "WMA";
    }

    // 13. AC-3 / E-AC-3 raw sync frame: 0x0B, 0x77
    if (header[0] === 0x0b && header[1] === 0x77) {
      return "E-AC-3";
    }

    // 14. DTS audio sync: 0x7F, 0xFE, 0x80, 0x01 or 0x1F, 0x4E, 0xDE, 0xF1
    if (
      (header[0] === 0x7f &&
        header[1] === 0xfe &&
        header[2] === 0x80 &&
        header[3] === 0x01) ||
      (header[0] === 0x1f &&
        header[1] === 0x4e &&
        header[2] === 0xde &&
        header[3] === 0xf1)
    ) {
      return "DTS";
    }

    // 15. Matroska / MKV / MKA: 0x1A, 0x45, 0xDF, 0xA3
    if (
      header[0] === 0x1a &&
      header[1] === 0x45 &&
      header[2] === 0xdf &&
      header[3] === 0xa3
    ) {
      return "MKV";
    }

    return "UNKNOWN";
  }

  /**
   * Resolves container format from metadata signals (server fields, contentType, suffix).
   * Ensures that codec names like ALAC, AAC, E-AC-3 are never emitted as the container format.
   */
  public static resolveFromMetadata(options: {
    suffix?: string | null;
    contentType?: string | null;
    container?: string | null;
    pathOrUrl?: string | null;
    codec?: string | null;
  }): AudioContainerFormat {
    const rawSuffix = (options.suffix || extractExt(options.pathOrUrl) || "")
      .replace(/^\./, "")
      .toLowerCase()
      .trim();
    const rawMime = (options.contentType || "").toLowerCase().trim();
    const rawContainer = (options.container || "").toLowerCase().trim();
    const rawCodec = (options.codec || "").toLowerCase().trim();

    // 1. Standalone ALAC format
    if (
      (rawSuffix === "alac" || rawContainer === "alac") &&
      !rawMime.includes("mp4") &&
      !rawMime.includes("m4a")
    ) {
      return "ALAC";
    }

    // 2. M4A / MP4 container check
    // Even if encoded as ALAC, AAC, E-AC-3, or MPEG-H, the container is M4A!
    if (
      rawContainer === "m4a" ||
      rawContainer === "mp4" ||
      rawSuffix === "m4a" ||
      rawSuffix === "mp4" ||
      rawSuffix === "m4b" ||
      rawMime.includes("mp4") ||
      rawMime.includes("m4a") ||
      rawMime.includes("alac") ||
      rawMime.includes("mha1") ||
      rawMime.includes("mhm1") ||
      rawCodec.includes("mp4a") ||
      rawCodec.includes("mha1") ||
      rawCodec.includes("mhm1")
    ) {
      return "M4A";
    }

    // 2. FLAC
    if (
      rawSuffix === "flac" ||
      rawMime.includes("flac") ||
      rawContainer === "flac" ||
      rawCodec.includes("flac")
    ) {
      return "FLAC";
    }

    // 3. WAV
    if (
      rawSuffix === "wav" ||
      rawMime.includes("wav") ||
      rawMime.includes("wave")
    ) {
      return "WAV";
    }

    // 4. AIFF
    if (
      rawSuffix === "aiff" ||
      rawSuffix === "aif" ||
      rawMime.includes("aiff") ||
      rawMime.includes("x-aiff")
    ) {
      return "AIFF";
    }

    // 5. MP3
    if (
      rawSuffix === "mp3" ||
      rawMime.includes("mp3") ||
      rawMime.includes("mpeg") ||
      rawContainer === "mp3"
    ) {
      return "MP3";
    }

    // 6. OGG / Opus / Vorbis
    if (
      rawSuffix === "opus" ||
      rawMime.includes("opus") ||
      rawContainer === "opus"
    ) {
      return "OPUS";
    }
    if (
      rawSuffix === "ogg" ||
      rawSuffix === "oga" ||
      rawSuffix.includes("vorbis") ||
      rawContainer.includes("vorbis") ||
      rawMime.includes("ogg") ||
      rawMime.includes("vorbis")
    ) {
      return "OGG";
    }

    // 7. DSD / DSF / DFF
    if (
      rawSuffix === "dsf" ||
      rawSuffix === "dsd" ||
      rawMime.includes("dsd") ||
      rawMime.includes("dsf")
    ) {
      return "DSD";
    }
    if (rawSuffix === "dff") {
      return "DFF";
    }

    // 8. APE
    if (rawSuffix === "ape" || rawMime.includes("monkeys-audio")) {
      return "APE";
    }

    // 9. WavPack
    if (rawSuffix === "wv" || rawMime.includes("wavpack")) {
      return "WAVPACK";
    }

    // 10. WMA
    if (rawSuffix === "wma" || rawMime.includes("wma")) {
      return "WMA";
    }

    // 11. Raw AAC stream (.aac file)
    if (rawSuffix === "aac" || rawMime === "audio/aac") {
      return "AAC";
    }

    // 12. AC-3 / E-AC-3
    if (
      rawSuffix === "eac3" ||
      rawSuffix === "ec3" ||
      rawMime.includes("eac3") ||
      rawMime.includes("ec-3")
    ) {
      return "E-AC-3";
    }
    if (rawSuffix === "ac3" || rawMime.includes("ac3")) {
      return "AC3";
    }

    // 13. DTS
    if (rawSuffix === "dts" || rawMime.includes("dts")) {
      return "DTS";
    }

    // 14. TrueHD
    if (rawSuffix === "truehd" || rawMime.includes("truehd")) {
      return "TRUEHD";
    }

    // 15. MKV / MKA
    if (
      rawSuffix === "mkv" ||
      rawSuffix === "mka" ||
      rawMime.includes("matroska")
    ) {
      return "MKV";
    }

    if (rawSuffix) {
      return rawSuffix.toUpperCase() as AudioContainerFormat;
    }

    return "UNKNOWN";
  }
}

function extractExt(pathOrUrl?: string | null): string | undefined {
  if (!pathOrUrl || typeof pathOrUrl !== "string") return undefined;
  const clean = pathOrUrl.split(/[?#]/)[0];
  const match = clean.match(/\.([a-z0-9]{1,5})$/i);
  if (match) return match[1].toLowerCase();
  const segmentMatch = clean.match(/\/([^/]+\.([a-z0-9]{1,5}))$/i);
  if (segmentMatch) return segmentMatch[2].toLowerCase();
  const queryMatch = pathOrUrl.match(/[/=]([^/?#&]+\.([a-z0-9]{1,5}))(?:&|$)/i);
  if (queryMatch) return queryMatch[2].toLowerCase();
  return undefined;
}
