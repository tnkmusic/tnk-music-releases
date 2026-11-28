import type { AudioCodec, ChannelLayoutType } from "./types";

export interface StreamInfo {
  codec: AudioCodec;
  codecProfile?: string;
  bitDepth: number | null;
  sampleRate: number | null;
  channelCount: number | null;
  channelLayout: ChannelLayoutType;
  bitrateKbps: number | null;
  durationSec: number | null;
  isAtmosStream?: boolean;
  isSony360Stream?: boolean;
  isMpeghStream?: boolean;
  isDtsxStream?: boolean;
}

/**
 * AudioCodecDetector
 * Inspects stream headers, audio atoms, and metadata to accurately detect
 * codec, bit depth, sample rate, channels, and spatial extensions.
 */
export class AudioCodecDetector {
  /**
   * Inspect audio stream properties from a byte buffer.
   */
  public static inspectFromBytes(bytes: Uint8Array): StreamInfo | null {
    if (!bytes || bytes.length < 12) return null;

    // 1. FLAC Stream Detection
    if (
      bytes[0] === 0x66 &&
      bytes[1] === 0x4c &&
      bytes[2] === 0x61 &&
      bytes[3] === 0x43
    ) {
      return this.inspectFlac(bytes);
    }

    // 2. RIFF / WAV Stream Detection
    if (
      bytes[0] === 0x52 &&
      bytes[1] === 0x49 &&
      bytes[2] === 0x46 &&
      bytes[3] === 0x46 &&
      bytes.length >= 12 &&
      bytes[8] === 0x57 &&
      bytes[9] === 0x41 &&
      bytes[10] === 0x56 &&
      bytes[11] === 0x45
    ) {
      return this.inspectWav(bytes);
    }

    // 3. AIFF Stream Detection
    if (
      bytes[0] === 0x46 &&
      bytes[1] === 0x4f &&
      bytes[2] === 0x52 &&
      bytes[3] === 0x4d &&
      bytes.length >= 12 &&
      bytes[8] === 0x41 &&
      bytes[9] === 0x49 &&
      bytes[10] === 0x46
    ) {
      return this.inspectAiff(bytes);
    }

    // 4. MP4 / M4A Atom Tree Inspection
    if (
      bytes.length >= 8 &&
      bytes[4] === 0x66 &&
      bytes[5] === 0x74 &&
      bytes[6] === 0x79 &&
      bytes[7] === 0x70
    ) {
      return this.inspectMp4Atoms(bytes);
    }

    // 5. MP3 MPEG Frame Header Inspection
    const mp3Info = this.inspectMp3(bytes);
    if (mp3Info) return mp3Info;

    // 6. DSD / DSF Inspection
    if (
      bytes[0] === 0x44 &&
      bytes[1] === 0x53 &&
      bytes[2] === 0x44 &&
      bytes[3] === 0x20
    ) {
      return this.inspectDsd(bytes);
    }

    return null;
  }

  /**
   * FLAC STREAMINFO parser (Native binary FLAC specification)
   * The STREAMINFO block is blockType 0, length 34 bytes, starting immediately after "fLaC" (offset 4).
   */
  private static inspectFlac(bytes: Uint8Array): StreamInfo {
    let offset = 4;
    // Guard against running off buffer
    while (offset + 4 <= bytes.length) {
      const isLast = (bytes[offset] & 0x80) !== 0;
      const blockType = bytes[offset] & 0x7f;
      const length =
        (bytes[offset + 1] << 16) |
        (bytes[offset + 2] << 8) |
        bytes[offset + 3];

      offset += 4;

      if (blockType === 0 && offset + 34 <= bytes.length) {
        // STREAMINFO block
        // Sample rate: 20 bits: bytes[offset+10..offset+12]
        const b10 = bytes[offset + 10];
        const b11 = bytes[offset + 11];
        const b12 = bytes[offset + 12];
        const b13 = bytes[offset + 13];

        const sampleRate = (b10 << 12) | (b11 << 4) | (b12 >> 4);
        const channels = ((b12 >> 1) & 0x07) + 1;
        const bitDepth = (((b12 & 0x01) << 4) | (b13 >> 4)) + 1;

        // Total samples: 36 bits (bytes[offset+13] lower 4 bits + bytes[offset+14..17])
        const totalSamplesHigh = b13 & 0x0f;
        const totalSamplesLow =
          bytes[offset + 14] * 0x1000000 +
          (bytes[offset + 15] << 16) +
          (bytes[offset + 16] << 8) +
          bytes[offset + 17];
        const totalSamples = totalSamplesHigh * 4294967296 + totalSamplesLow;
        const durationSec =
          sampleRate > 0 && totalSamples > 0 ? totalSamples / sampleRate : null;

        return {
          codec: "FLAC",
          codecProfile: "Lossless",
          bitDepth,
          sampleRate,
          channelCount: channels,
          channelLayout: this.resolveChannelLayout(channels),
          bitrateKbps: null,
          durationSec,
        };
      }

      if (isLast) break;
      offset += length;
    }

    return {
      codec: "FLAC",
      codecProfile: "Lossless",
      bitDepth: 16,
      sampleRate: 44100,
      channelCount: 2,
      channelLayout: "STEREO",
      bitrateKbps: null,
      durationSec: null,
    };
  }

  /**
   * WAV RIFF Header & fmt chunk parser
   */
  private static inspectWav(bytes: Uint8Array): StreamInfo {
    let offset = 12; // past RIFF + length + WAVE
    let channels = 2;
    let sampleRate = 44100;
    let bitDepth: number | null = 16;
    let bitrateKbps: number | null = null;

    while (offset + 8 <= bytes.length) {
      const chunkId = String.fromCharCode(
        bytes[offset],
        bytes[offset + 1],
        bytes[offset + 2],
        bytes[offset + 3],
      );
      const chunkSize =
        bytes[offset + 4] |
        (bytes[offset + 5] << 8) |
        (bytes[offset + 6] << 16) |
        (bytes[offset + 7] << 24);

      offset += 8;

      if (chunkId === "fmt " && offset + 14 <= bytes.length) {
        // wFormatTag
        channels = bytes[offset + 2] | (bytes[offset + 3] << 8);
        sampleRate =
          bytes[offset + 4] |
          (bytes[offset + 5] << 8) |
          (bytes[offset + 6] << 16) |
          (bytes[offset + 7] << 24);
        const byteRate =
          bytes[offset + 8] |
          (bytes[offset + 9] << 8) |
          (bytes[offset + 10] << 16) |
          (bytes[offset + 11] << 24);
        bitrateKbps = byteRate > 0 ? Math.round((byteRate * 8) / 1000) : null;

        if (offset + 16 <= bytes.length) {
          bitDepth = bytes[offset + 14] | (bytes[offset + 15] << 8);
        }
        break;
      }

      offset += chunkSize;
    }

    return {
      codec: "PCM",
      codecProfile: "PCM Uncompressed",
      bitDepth,
      sampleRate,
      channelCount: channels,
      channelLayout: this.resolveChannelLayout(channels),
      bitrateKbps,
      durationSec: null,
    };
  }

  /**
   * AIFF COMM Chunk parser
   */
  private static inspectAiff(bytes: Uint8Array): StreamInfo {
    let offset = 12;
    let channels = 2;
    let sampleRate = 44100;
    let bitDepth: number | null = 16;

    while (offset + 8 <= bytes.length) {
      const chunkId = String.fromCharCode(
        bytes[offset],
        bytes[offset + 1],
        bytes[offset + 2],
        bytes[offset + 3],
      );
      const chunkSize =
        (bytes[offset + 4] << 24) |
        (bytes[offset + 5] << 16) |
        (bytes[offset + 6] << 8) |
        bytes[offset + 7];

      offset += 8;

      if (chunkId === "COMM" && offset + 18 <= bytes.length) {
        channels = (bytes[offset] << 8) | bytes[offset + 1];
        bitDepth = (bytes[offset + 6] << 8) | bytes[offset + 7];

        // Read 80-bit IEEE 754 float for sample rate
        const exponent = ((bytes[offset + 8] & 0x7f) << 8) | bytes[offset + 9];
        const hiMantissa =
          (bytes[offset + 10] << 24) |
          (bytes[offset + 11] << 16) |
          (bytes[offset + 12] << 8) |
          bytes[offset + 13];
        if (exponent !== 0 && hiMantissa !== 0) {
          const shift = exponent - 16383 - 31;
          sampleRate = Math.round(
            shift >= 0 ? hiMantissa * 2 ** shift : hiMantissa / 2 ** -shift,
          );
        }
        break;
      }

      offset += chunkSize;
    }

    return {
      codec: "PCM",
      codecProfile: "PCM Uncompressed",
      bitDepth,
      sampleRate,
      channelCount: channels,
      channelLayout: this.resolveChannelLayout(channels),
      bitrateKbps: null,
      durationSec: null,
    };
  }

  /**
   * MP4 / M4A Atom Tree inspection (detects ALAC, AAC, E-AC-3, MPEG-H, Dolby Atmos JOC)
   */
  private static inspectMp4Atoms(bytes: Uint8Array): StreamInfo {
    const raw = Array.from(bytes)
      .map((b) => String.fromCharCode(b))
      .join("");

    let codec: AudioCodec = "AAC";
    let codecProfile = "AAC-LC";
    let bitDepth: number | null = null;
    let sampleRate: number | null = 44100;
    let channelCount: number | null = 2;
    let isAtmosStream = false;
    let isSony360Stream = false;
    let isMpeghStream = false;
    let isDtsxStream = false;

    // Check for ALAC atom ('alac')
    if (raw.includes("alac")) {
      codec = "ALAC";
      codecProfile = "Apple Lossless";
      bitDepth = 16; // default ALAC if not specified
      // Check for ALAC magic cookie
      const idx = raw.indexOf("alac");
      if (idx !== -1 && idx + 36 <= raw.length) {
        // Bit depth is at offset + 29 in ALAC magic cookie
        const bd = bytes[idx + 29];
        if (bd === 16 || bd === 24 || bd === 32) {
          bitDepth = bd;
        }
        // Channels at offset + 25
        const ch = bytes[idx + 25];
        if (ch >= 1 && ch <= 8) {
          channelCount = ch;
        }
        // Sample rate at offset + 32..35 (32-bit big-endian)
        const sr =
          (bytes[idx + 32] << 24) |
          (bytes[idx + 33] << 16) |
          (bytes[idx + 34] << 8) |
          bytes[idx + 35];
        if (sr >= 8000 && sr <= 384000) {
          sampleRate = sr;
        }
      }
    }
    // Check for MPEG-H / 360 Reality Audio ('mha1', 'mha2', 'mhm1', 'mhm2')
    else if (
      raw.includes("mha1") ||
      raw.includes("mha2") ||
      raw.includes("mhm1") ||
      raw.includes("mhm2")
    ) {
      codec = "MPEG-H";
      codecProfile = "3D Audio";
      isMpeghStream = true;
      sampleRate = 48000;
      bitDepth = null; // Lossy 3D spatial stream

      // Check if Sony 360 Reality Audio profile/metadata is explicitly present
      if (
        raw.toLowerCase().includes("360ra") ||
        raw.toLowerCase().includes("360 reality") ||
        raw.toLowerCase().includes("sony 360")
      ) {
        isSony360Stream = true;
        isMpeghStream = false;
      }
    }
    // Check for E-AC-3 / Dolby Digital Plus ('ec-3')
    else if (raw.includes("ec-3") || raw.includes("dec3")) {
      codec = "E-AC-3";
      codecProfile = "Dolby Digital Plus";
      sampleRate = 48000;
      bitDepth = null;

      // Positive Dolby Atmos verification: JOC (Joint Object Coding) presence
      if (
        raw.toLowerCase().includes("joc") ||
        raw.toLowerCase().includes("atmos")
      ) {
        isAtmosStream = true;
      }
    }
    // Check for DTS:X / DTS ('dtsx', 'dtsh')
    else if (raw.includes("dtsx")) {
      codec = "DTS:X";
      codecProfile = "DTS:X Spatial";
      isDtsxStream = true;
      sampleRate = 48000;
      bitDepth = null;
    } else if (raw.includes("dtsh") || raw.includes("dtsl")) {
      codec = "DTS";
      codecProfile = "DTS-HD";
      sampleRate = 48000;
      bitDepth = null;
    }

    return {
      codec,
      codecProfile,
      bitDepth,
      sampleRate,
      channelCount,
      channelLayout: this.resolveChannelLayout(channelCount),
      bitrateKbps: null,
      durationSec: null,
      isAtmosStream,
      isSony360Stream,
      isMpeghStream,
      isDtsxStream,
    };
  }

  /**
   * MP3 frame sync parser
   */
  private static inspectMp3(bytes: Uint8Array): StreamInfo | null {
    let offset = 0;
    // Skip ID3v2 if present
    if (
      bytes[0] === 0x49 &&
      bytes[1] === 0x44 &&
      bytes[2] === 0x33 &&
      bytes.length >= 10
    ) {
      const tagSize =
        ((bytes[6] & 0x7f) << 21) |
        ((bytes[7] & 0x7f) << 14) |
        ((bytes[8] & 0x7f) << 7) |
        (bytes[9] & 0x7f);
      offset = 10 + tagSize;
    }

    // Look for MPEG sync: 0xFF followed by 0xE0
    while (offset + 4 <= bytes.length && offset < 65536) {
      if (bytes[offset] === 0xff && (bytes[offset + 1] & 0xe0) === 0xe0) {
        const b1 = bytes[offset + 1];
        const b2 = bytes[offset + 2];
        const b3 = bytes[offset + 3];

        const mpegVersion = (b1 >> 3) & 0x03; // 3 = MPEG1, 2 = MPEG2, 0 = MPEG2.5
        const layer = (b1 >> 1) & 0x03; // 1 = Layer III (MP3)
        const bitrateIdx = (b2 >> 4) & 0x0f;
        const samplingIdx = (b2 >> 2) & 0x03;
        const channelMode = (b3 >> 6) & 0x03; // 3 = Single channel (Mono), 0..2 = Stereo

        if (layer === 1) {
          // MPEG-1 Layer III sample rates
          const sampleRatesMpeg1 = [44100, 48000, 32000, 0];
          const bitratesMpeg1Layer3 = [
            0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320, 0,
          ];

          const sampleRate =
            mpegVersion === 3 ? sampleRatesMpeg1[samplingIdx] || 44100 : 22050;
          const bitrateKbps =
            mpegVersion === 3 ? bitratesMpeg1Layer3[bitrateIdx] || null : 128;
          const channels = channelMode === 3 ? 1 : 2;

          return {
            codec: "MP3",
            codecProfile: "MPEG Audio Layer III",
            bitDepth: null, // MP3 is lossy: bit depth is strictly invalid
            sampleRate,
            channelCount: channels,
            channelLayout: channels === 1 ? "MONO" : "STEREO",
            bitrateKbps,
            durationSec: null,
          };
        }
      }
      offset++;
    }

    return null;
  }

  /**
   * DSD / DSF parser
   */
  private static inspectDsd(bytes: Uint8Array): StreamInfo {
    let sampleRate = 2822400; // DSD64 default
    let channelCount = 2;

    if (bytes.length >= 80) {
      // Channels at offset 52
      channelCount = bytes[52] | (bytes[53] << 8);
      // Sample rate at offset 56..59
      sampleRate =
        bytes[56] | (bytes[57] << 8) | (bytes[58] << 16) | (bytes[59] << 24);
    }

    return {
      codec: "DSD",
      codecProfile: `Direct Stream Digital (DSD${Math.round(sampleRate / 44100 / 64) * 64})`,
      bitDepth: 1,
      sampleRate,
      channelCount,
      channelLayout: this.resolveChannelLayout(channelCount),
      bitrateKbps: Math.round((sampleRate * channelCount) / 1000),
      durationSec: null,
    };
  }

  public static resolveChannelLayout(
    channels: number | null,
  ): ChannelLayoutType {
    if (channels === 1) return "MONO";
    if (channels === 2) return "STEREO";
    if (channels === 6) return "SURROUND_5_1";
    if (channels === 8) return "SURROUND_7_1";
    if (channels !== null && channels > 2) return "MULTICHANNEL";
    return "STEREO";
  }
}
