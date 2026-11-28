import {
  AudioMetadataService,
  DEFAULT_HIRES_POLICY,
  type HiResPolicyConfig,
  STRICT_HIRES_POLICY,
} from "@/services/audioDetection";
import type { QueueTrack } from "@/stores/queue";

export interface AudioQualityInfo {
  /**
   * User-facing file/container format ONLY: "M4A", "FLAC", "WAV", "MP3", "AIFF", "OGG", "OPUS", "MKV", "DSD", etc.
   * NEVER codec names like "ALAC", "AAC", "E-AC-3", "DD+", "MPEG-H", "TrueHD", "DTS".
   */
  format: string;
  /** Internal codec for audio classification, never displayed as the format badge */
  internalCodec: string;
  container?: string;
  bitDepth: number | null;
  bitDepthText: string | null;
  sampleRateText: string | null;
  sampleRateDetailedText?: string | null;
  channelCount: number | null;
  channelsText: string | null; // e.g. "5.1", "7.1" (null for 1 or 2 channels: Stereo/Mono never shown)
  channelLayoutText?: string;
  isLossless: boolean;
  isLossy: boolean;
  isHiRes: boolean;
  isCdQuality?: boolean;
  qualityClass?: string;
  qualityClassLabel?: string;
  isAtmos: boolean;
  atmosType?: string;
  is360RA: boolean; // Sony 360 Reality Audio
  isMpegh: boolean; // MPEG-H 3D Audio (without verified Sony 360RA metadata)
  isDTSX: boolean; // DTS:X
  isSpatial: boolean; // true if any spatial audio format is verified
  isSurround: boolean; // true if 5.1, 7.1, etc.
  surroundLabel: string | null; // e.g. "5.1 SURROUND", "7.1 SURROUND"
  playbackQuality: "ORIGINAL QUALITY" | "TRANSCODED" | "DOWNGRADED" | "UNKNOWN";
  playbackQualityLabel?: string;
  deliveredFormat?: string;
  deliveredSampleRate?: string;
  deliveredBitDepth?: string;
  specs: string | null;
  bitRateText: string | null;
  codec?: string;
  profile?: string;
}

export type { HiResPolicyConfig };
export { DEFAULT_HIRES_POLICY, STRICT_HIRES_POLICY };

export function formatSampleRate(hz: number): string {
  const khz = hz >= 1000 ? hz / 1000 : hz;
  return Number.isInteger(khz) ? String(khz) : khz.toFixed(1);
}

/**
 * Accurately identifies audio quality, container format, lossless status,
 * Hi-Res verification, spatial audio profile, and playback stream comparison.
 */
export function identifyAudioQuality(
  track: QueueTrack | null | undefined,
  options?: { policy?: HiResPolicyConfig },
): AudioQualityInfo | null {
  if (
    !track ||
    track.isRadio ||
    track.source === "podcast" ||
    track.isPodcast
  ) {
    return null;
  }

  const result = AudioMetadataService.classifyTrack(track, options);
  if (!result) return null;

  const isSpatial =
    result.spatialFormat !== "NONE" && result.spatialFormat !== undefined;

  let playbackQuality:
    | "ORIGINAL QUALITY"
    | "TRANSCODED"
    | "DOWNGRADED"
    | "UNKNOWN" = "ORIGINAL QUALITY";
  if (result.playbackQuality === "TRANSCODED") playbackQuality = "TRANSCODED";
  else if (result.playbackQuality === "DOWNGRADED")
    playbackQuality = "DOWNGRADED";
  else if (result.playbackQuality === "UNKNOWN") playbackQuality = "UNKNOWN";

  const rawBitDepth =
    track.bitDepth ?? track.bitsPerSample ?? track.bits_per_sample ?? null;
  const bitDepth =
    result.isLossless && rawBitDepth && rawBitDepth > 0
      ? Math.round(rawBitDepth)
      : null;

  return {
    format: result.formatLabel,
    internalCodec: result.codec,
    container: result.formatLabel,
    bitDepth,
    bitDepthText: result.bitDepthText,
    sampleRateText: result.sampleRateText,
    sampleRateDetailedText: result.sampleRateDetailedText,
    channelCount: track.channelCount ?? track.channels ?? 2,
    channelsText: result.surroundBadgeText,
    channelLayoutText: result.channelLayoutText,
    isLossless: result.isLossless,
    isLossy: result.isLossy,
    isHiRes: result.isHiRes,
    isCdQuality: result.isCdQuality,
    qualityClass: result.qualityClass,
    qualityClassLabel: result.qualityClassLabel,
    isAtmos: result.spatialFormat === "DOLBY_ATMOS",
    atmosType:
      result.spatialFormat === "DOLBY_ATMOS"
        ? result.spatialDescription
        : undefined,
    is360RA: result.spatialFormat === "SONY_360_REALITY_AUDIO",
    isMpegh: result.spatialFormat === "MPEGH_3D_AUDIO",
    isDTSX: result.spatialFormat === "DTS_X",
    isSpatial,
    isSurround: Boolean(result.surroundBadgeText),
    surroundLabel: result.surroundBadgeText
      ? `${result.surroundBadgeText} SURROUND`
      : null,
    playbackQuality,
    playbackQualityLabel: result.playbackQualityLabel,
    deliveredFormat: result.deliveredFormat,
    deliveredSampleRate: result.deliveredSampleRate,
    deliveredBitDepth: result.deliveredBitDepth,
    specs: result.specsString,
    bitRateText: result.bitrateText,
    codec: track.codec || track.audioCodec,
    profile: track.profile || track.audioProfile,
  };
}
