/**
 * Audio Detection Engine — Type Definitions
 *
 * Provides typed metadata models, container format classifications,
 * lossless verification, Hi-Res policies, spatial audio profiles, and
 * playback quality analysis for TnK Music.
 */

export type AudioContainerFormat =
  | "FLAC"
  | "WAV"
  | "AIFF"
  | "MP3"
  | "M4A"
  | "MP4"
  | "AAC"
  | "OGG"
  | "OPUS"
  | "WMA"
  | "APE"
  | "DSD"
  | "DSF"
  | "DFF"
  | "AC3"
  | "E-AC-3"
  | "DTS"
  | "TRUEHD"
  | "WAVPACK"
  | "MKV"
  | "ALAC"
  | "UNKNOWN";

export type AudioCodec =
  | "FLAC"
  | "ALAC"
  | "AAC"
  | "MP3"
  | "PCM"
  | "OPUS"
  | "VORBIS"
  | "WMA"
  | "APE"
  | "DSD"
  | "AC-3"
  | "E-AC-3"
  | "TRUEHD"
  | "MPEG-H"
  | "DTS"
  | "DTS-HD"
  | "DTS:X"
  | "WAVPACK"
  | "UNKNOWN";

export type SpatialAudioFormat =
  | "DOLBY_ATMOS"
  | "SONY_360_REALITY_AUDIO"
  | "MPEGH_3D_AUDIO"
  | "DTS_X"
  | "NONE";

export type ChannelLayoutType =
  | "MONO"
  | "STEREO"
  | "SURROUND_5_1"
  | "SURROUND_7_1"
  | "MULTICHANNEL"
  | "UNKNOWN";

export type AudioQualityClass =
  | "HI_RES_AUDIO"
  | "CD_QUALITY"
  | "LOSSLESS"
  | "LOSSY"
  | "UNKNOWN";

export type PlaybackQualityStatus =
  | "ORIGINAL_QUALITY"
  | "TRANSCODED"
  | "DOWNGRADED"
  | "UNKNOWN";

export interface HiResPolicyConfig {
  /**
   * "default": bitDepth > 16 AND sampleRate > 44100 Hz.
   * "strict": bitDepth >= 24 AND sampleRate >= 88200 Hz.
   */
  profile: "default" | "strict";
  minBitDepth: number;
  minSampleRate: number;
}

export interface ExtractedAudioMetadata {
  /** Visible container format (e.g. FLAC, M4A, WAV, MP3). NEVER codec names like ALAC, AAC, E-AC-3 */
  containerFormat: AudioContainerFormat;
  /** Internal audio stream codec (e.g. ALAC, AAC, FLAC, E-AC-3, MPEG-H) */
  audioCodec: AudioCodec;
  /** Codec profile if available (e.g. "Main", "LC", "High", "Lossless", "JOC", "360RA") */
  codecProfile?: string;
  /** Bits per sample (declared or decoded PCM bit depth). Valid ONLY for lossless, null for lossy */
  bitDepth: number | null;
  /** Sample rate in Hz (e.g. 44100, 48000, 96000, 192000) */
  sampleRate: number | null;
  /** Number of channels (e.g. 1, 2, 6, 8) */
  channelCount: number | null;
  /** Channel layout description (e.g. "Stereo (L/R)", "5.1 Surround", "7.1 Surround") */
  channelLayout: ChannelLayoutType;
  /** Bitrate in kbps */
  bitrateKbps: number | null;
  /** Duration in seconds */
  durationSec: number | null;
  /** File size in bytes */
  fileSizeBytes: number | null;
  /** Encoder software or hardware tag if available */
  encoder?: string;
  /** Embedded artwork info */
  hasEmbeddedArtwork?: boolean;
  /** Embedded lyrics presence */
  hasEmbeddedLyrics?: boolean;
  /** Tags */
  title?: string;
  artist?: string;
  album?: string;
  albumArtist?: string;
  composer?: string;
  genre?: string;
  trackNumber?: number;
  year?: number;
  comment?: string;
}

export interface ClassifiedAudioQuality {
  /** Formatted user-facing format label (e.g. "FLAC", "M4A", "WAV", "MP3") */
  formatLabel: string;
  /** Raw codec symbol (e.g. "FLAC", "ALAC", "AAC", "E-AC-3", "MPEG-H") */
  codec: AudioCodec;
  /** Codec display name for technical sheet (e.g. "FLAC (Free Lossless Audio Codec)", "ALAC (Apple Lossless)") */
  codecDisplayName: string;
  /** Bit depth string (e.g. "24-bit" or "16-bit", null for lossy) */
  bitDepthText: string | null;
  /** Formatted sample rate string (e.g. "96 kHz", "44.1 kHz", "48 kHz") */
  sampleRateText: string | null;
  /** Exact sample rate with unit (e.g. "96,000 Hz (96 kHz)") */
  sampleRateDetailedText: string | null;
  /** Formatted bitrate string (e.g. "2,822 kbps") */
  bitrateText: string | null;
  /** Channel layout text (e.g. "Stereo (L/R)", "5.1 Surround") */
  channelLayoutText: string;
  /** Surround badge label (e.g. "5.1", "7.1") or null if stereo/mono */
  surroundBadgeText: string | null;
  /** Lossless flag */
  isLossless: boolean;
  /** Lossy flag (verified lossy codec or container) */
  isLossy: boolean;
  /** Hi-Res flag */
  isHiRes: boolean;
  /** CD Quality flag (16-bit / 44.1 kHz lossless) */
  isCdQuality: boolean;
  /** Quality classification */
  qualityClass: AudioQualityClass;
  /** User-friendly quality class label (e.g. "Hi-Res Audio", "CD Quality", "Lossless", "Lossy") */
  qualityClassLabel: string;
  /** Spatial audio format */
  spatialFormat: SpatialAudioFormat;
  /** Spatial format label for UI badge (e.g. "DOLBY ATMOS", "360 REALITY AUDIO", "MPEG-H 3D AUDIO", "DTS:X") */
  spatialBadgeLabel: string | null;
  /** Detailed spatial metadata profile description */
  spatialDescription: string;
  /** Playback quality evaluation */
  playbackQuality: PlaybackQualityStatus;
  /** Playback quality badge label (e.g. "ORIGINAL QUALITY", "TRANSCODED", "DOWNGRADED") */
  playbackQualityLabel: string;
  /** Delivered playback stream specs */
  deliveredFormat?: string;
  deliveredSampleRate?: string;
  deliveredBitDepth?: string;
  /** Full technical specs string */
  specsString: string | null;
}

export interface AudioTrackMetadataInput {
  id?: string;
  title?: string;
  artist?: string;
  album?: string;
  url?: string;
  path?: string;
  uri?: string;
  suffix?: string;
  format?: string;
  contentType?: string;
  container?: string;
  codec?: string;
  audioCodec?: string;
  audio_codec?: string;
  profile?: string;
  audioProfile?: string;
  tagProfile?: string;
  bitDepth?: number | null;
  bitsPerSample?: number | null;
  bits_per_sample?: number | null;
  bit_depth?: number | null;
  samplingRate?: number | null;
  sampleRate?: number | null;
  bitRate?: number | null;
  bitrate?: number | null;
  channelCount?: number | null;
  channels?: number | null;
  duration?: number | null;
  comment?: string | null;
  description?: string | null;
  isAtmos?: boolean;
  atmos?: boolean;
  is360RA?: boolean;
  isSony360?: boolean;
  isMpegh?: boolean;
  isDTSX?: boolean;
  isTranscoded?: boolean;
  transcodedSuffix?: string;
  transcodedContentType?: string;
  isRadio?: boolean;
  isPodcast?: boolean;
  source?: string;
  [key: string]: unknown;
}
