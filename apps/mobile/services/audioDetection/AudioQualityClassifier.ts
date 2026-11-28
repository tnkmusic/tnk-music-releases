import type {
  AudioCodec,
  AudioContainerFormat,
  AudioQualityClass,
  HiResPolicyConfig,
} from "./types";

export const STRICT_HIRES_POLICY: HiResPolicyConfig = {
  profile: "strict",
  minBitDepth: 24, // >= 24-bit
  minSampleRate: 88200, // >= 88.2 kHz
};

export const STANDARD_HIRES_POLICY: HiResPolicyConfig = {
  profile: "default",
  minBitDepth: 24, // >= 24-bit (> 16-bit)
  minSampleRate: 44101, // > 44.1 kHz (e.g. 48, 88.2, 96, 192 kHz)
};

export const PERMISSIVE_HIRES_POLICY: HiResPolicyConfig = STANDARD_HIRES_POLICY;

export const DEFAULT_HIRES_POLICY: HiResPolicyConfig = STANDARD_HIRES_POLICY;

export const VERIFIED_LOSSLESS_CODECS = new Set<AudioCodec>([
  "FLAC",
  "ALAC",
  "PCM",
  "DSD",
  "APE",
  "WAVPACK",
  "TRUEHD",
]);

export const VERIFIED_LOSSLESS_CONTAINERS = new Set<AudioContainerFormat>([
  "FLAC",
  "WAV",
  "AIFF",
  "DSD",
  "DSF",
  "DFF",
  "APE",
  "WAVPACK",
  "ALAC",
]);

export interface QualityClassificationResult {
  isLossless: boolean;
  isLossy: boolean;
  isHiRes: boolean;
  isCdQuality: boolean;
  qualityClass: AudioQualityClass;
  qualityClassLabel: string;
}

/**
 * AudioQualityClassifier
 * Classifies audio into:
 * - HI-RES AUDIO
 * - CD QUALITY (16-bit / 44.1 kHz lossless)
 * - LOSSLESS (lossless but not hi-res)
 * - LOSSY
 */
export class AudioQualityClassifier {
  public static classify(options: {
    containerFormat: AudioContainerFormat;
    codec: AudioCodec;
    bitDepth: number | null;
    sampleRate: number | null;
    isTranscoded?: boolean;
    policy?: HiResPolicyConfig;
  }): QualityClassificationResult {
    const policy = options.policy || DEFAULT_HIRES_POLICY;
    const isTranscoded = Boolean(options.isTranscoded);

    // 1. Lossless Verification
    // A file is verified lossless ONLY if its audio codec is in VERIFIED_LOSSLESS_CODECS
    // OR container is verified lossless and codec is not lossy.
    const isLossyCodec =
      options.codec === "MP3" ||
      options.codec === "AAC" ||
      options.codec === "OPUS" ||
      options.codec === "VORBIS" ||
      options.codec === "WMA" ||
      options.codec === "AC-3" ||
      options.codec === "E-AC-3" ||
      options.codec === "MPEG-H" ||
      options.codec === "DTS";

    let isLossless = false;
    if (!isLossyCodec) {
      if (VERIFIED_LOSSLESS_CODECS.has(options.codec)) {
        isLossless = true;
      } else if (
        VERIFIED_LOSSLESS_CONTAINERS.has(options.containerFormat) &&
        options.codec !== "UNKNOWN"
      ) {
        isLossless = true;
      }
    }

    if (!isLossless) {
      const isVerifiedLossy =
        isLossyCodec ||
        options.containerFormat === "MP3" ||
        options.containerFormat === "AAC" ||
        options.containerFormat === "OPUS";

      return {
        isLossless: false,
        isLossy: isVerifiedLossy,
        isHiRes: false,
        isCdQuality: false,
        qualityClass: isVerifiedLossy ? "LOSSY" : "UNKNOWN",
        qualityClassLabel: isVerifiedLossy ? "Lossy" : "Unknown",
      };
    }

    // 2. DSD Special Case (DSD is 1-bit / 2.8+ MHz and verified lossless Hi-Res)
    if (
      options.codec === "DSD" ||
      options.containerFormat === "DSD" ||
      options.containerFormat === "DSF" ||
      options.containerFormat === "DFF"
    ) {
      return {
        isLossless: true,
        isLossy: false,
        isHiRes: !isTranscoded,
        isCdQuality: false,
        qualityClass: isTranscoded ? "LOSSLESS" : "HI_RES_AUDIO",
        qualityClassLabel: isTranscoded ? "Lossless" : "Hi-Res Audio",
      };
    }

    const bitDepth = options.bitDepth;
    const sampleRate = options.sampleRate;

    // 3. Hi-Res Verification
    // Never claimed if transcoded. Never inferred if metadata is missing.
    // Ordinary 16-bit files are NEVER classified as Hi-Res.
    let isHiRes = false;
    if (
      !isTranscoded &&
      isLossless &&
      bitDepth !== null &&
      sampleRate !== null
    ) {
      if (policy.profile === "strict") {
        isHiRes = bitDepth >= 24 && sampleRate >= 88200;
      } else {
        // Selected policy: bitDepth > 16 (e.g. 24-bit, 32-bit) AND sampleRate > 44100 Hz
        // 16-bit is NEVER Hi-Res
        // 24-bit / 44.1 kHz is NOT Hi-Res under this policy
        // 16-bit / 96 kHz is NOT Hi-Res under this policy
        // 24-bit / 48 kHz, 24-bit / 88.2 kHz, 24-bit / 96 kHz, 24-bit / 192 kHz ARE Hi-Res
        isHiRes = bitDepth > 16 && sampleRate > 44100;
      }
    }

    // 4. CD Quality Verification: strictly verified 16-bit / 44.1 kHz lossless
    const isCdQuality =
      isLossless &&
      bitDepth === 16 &&
      sampleRate !== null &&
      (sampleRate === 44100 || Math.abs(sampleRate - 44100) < 100);

    // 5. Final Quality Class Determination
    let qualityClass: AudioQualityClass = "LOSSLESS";
    let qualityClassLabel = "Lossless";

    if (isHiRes) {
      qualityClass = "HI_RES_AUDIO";
      qualityClassLabel = "Hi-Res Audio";
    } else if (isCdQuality) {
      qualityClass = "CD_QUALITY";
      qualityClassLabel = "CD Quality";
    }

    return {
      isLossless: true,
      isLossy: false,
      isHiRes,
      isCdQuality,
      qualityClass,
      qualityClassLabel,
    };
  }
}
