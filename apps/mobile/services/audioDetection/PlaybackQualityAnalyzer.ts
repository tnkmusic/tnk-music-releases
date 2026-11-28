import type { AudioCodec, PlaybackQualityStatus } from "./types";

export interface PlaybackQualityComparison {
  status: PlaybackQualityStatus;
  statusLabel: string;
  deliveredFormatText: string;
  deliveredSampleRateText: string;
  deliveredBitDepthText: string;
  isDirectPlay: boolean;
}

/**
 * PlaybackQualityAnalyzer
 * Compares the source audio file against the actual delivered audio stream.
 */
export class PlaybackQualityAnalyzer {
  public static analyze(options: {
    sourceCodec: AudioCodec;
    sourceBitDepth: number | null;
    sourceSampleRate: number | null;
    sourceIsLossless: boolean;
    sourceIsSpatial?: boolean;
    deliveredCodec?: string | null;
    deliveredBitDepth?: number | null;
    deliveredSampleRate?: number | null;
    isTranscoded?: boolean;
    isOfflineLocal?: boolean;
    serverMaxBitRate?: number | null;
  }): PlaybackQualityComparison {
    // 1. Local or offline downloaded file playing directly
    if (options.isOfflineLocal) {
      return {
        status: "ORIGINAL_QUALITY",
        statusLabel: "Original Quality",
        deliveredFormatText: `${options.sourceCodec} (Direct)`,
        deliveredSampleRateText: options.sourceSampleRate
          ? `${options.sourceSampleRate.toLocaleString()} Hz`
          : "Source Rate",
        deliveredBitDepthText: options.sourceBitDepth
          ? `${options.sourceBitDepth}-bit`
          : "Native",
        isDirectPlay: true,
      };
    }

    // 2. Explicit server transcode signals
    if (options.isTranscoded) {
      const deliveredCodecLower = (options.deliveredCodec || "").toLowerCase();
      const isDeliveredLossy =
        deliveredCodecLower.includes("mp3") ||
        deliveredCodecLower.includes("aac") ||
        deliveredCodecLower.includes("opus") ||
        deliveredCodecLower.includes("ogg") ||
        deliveredCodecLower.includes("wma");

      // If source was lossless, hi-res, or spatial and delivered as lossy, it's DOWNGRADED
      if (
        (options.sourceIsLossless || options.sourceIsSpatial) &&
        (isDeliveredLossy || options.deliveredCodec)
      ) {
        return {
          status: "DOWNGRADED",
          statusLabel: "Downgraded",
          deliveredFormatText: `${(options.deliveredCodec || "MP3").toUpperCase()} (Transcoded)`,
          deliveredSampleRateText: options.deliveredSampleRate
            ? `${options.deliveredSampleRate.toLocaleString()} Hz`
            : "44,100 Hz",
          deliveredBitDepthText: "16-bit (Lossy)",
          isDirectPlay: false,
        };
      }

      // Check if sample rate or bit depth was reduced
      if (
        (options.sourceBitDepth &&
          options.deliveredBitDepth &&
          options.deliveredBitDepth < options.sourceBitDepth) ||
        (options.sourceSampleRate &&
          options.deliveredSampleRate &&
          options.deliveredSampleRate < options.sourceSampleRate)
      ) {
        return {
          status: "DOWNGRADED",
          statusLabel: "Downgraded",
          deliveredFormatText: `${(options.deliveredCodec || options.sourceCodec).toUpperCase()} (Resampled)`,
          deliveredSampleRateText: options.deliveredSampleRate
            ? `${options.deliveredSampleRate.toLocaleString()} Hz`
            : "Reduced Rate",
          deliveredBitDepthText: options.deliveredBitDepth
            ? `${options.deliveredBitDepth}-bit`
            : "Reduced Depth",
          isDirectPlay: false,
        };
      }

      return {
        status: "TRANSCODED",
        statusLabel: "Transcoded",
        deliveredFormatText: `${(options.deliveredCodec || "Transcoded").toUpperCase()}`,
        deliveredSampleRateText: options.deliveredSampleRate
          ? `${options.deliveredSampleRate.toLocaleString()} Hz`
          : "Transcoded Rate",
        deliveredBitDepthText: options.deliveredBitDepth
          ? `${options.deliveredBitDepth}-bit`
          : "Transcoded",
        isDirectPlay: false,
      };
    }

    // 3. Direct Streaming without transcoding
    if (
      options.sourceCodec !== "UNKNOWN" ||
      options.sourceIsLossless ||
      options.isOfflineLocal
    ) {
      const formatDisplay =
        options.sourceCodec !== "UNKNOWN" ? options.sourceCodec : "Direct";
      return {
        status: "ORIGINAL_QUALITY",
        statusLabel: "Original Quality",
        deliveredFormatText: `${formatDisplay} (Direct)`,
        deliveredSampleRateText: options.sourceSampleRate
          ? `${options.sourceSampleRate.toLocaleString()} Hz`
          : "Source Rate",
        deliveredBitDepthText: options.sourceBitDepth
          ? `${options.sourceBitDepth}-bit`
          : "Native",
        isDirectPlay: true,
      };
    }

    // 4. Unknown stream state
    return {
      status: "UNKNOWN",
      statusLabel: "Unknown",
      deliveredFormatText: "Unknown",
      deliveredSampleRateText: "Unknown",
      deliveredBitDepthText: "Unknown",
      isDirectPlay: false,
    };
  }
}
