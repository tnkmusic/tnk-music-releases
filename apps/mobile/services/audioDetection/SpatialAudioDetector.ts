import type {
  AudioCodec,
  ChannelLayoutType,
  SpatialAudioFormat,
} from "./types";

export interface SpatialAudioDetectionResult {
  format: SpatialAudioFormat;
  badgeLabel: string | null;
  description: string;
  channelConfigText: string;
  isSurroundOnly: boolean;
  surroundBadgeText: string | null;
}

/**
 * SpatialAudioDetector
 *
 * Implements rigorous, verified spatial-audio classification.
 *
 * Rules:
 * - Dolby Atmos: Requires positive Atmos / JOC confirmation. E-AC-3 or 5.1/7.1 ALONE is NOT Atmos.
 * - Sony 360 Reality Audio: Requires positive 360RA metadata. MPEG-H ALONE is NOT Sony 360.
 * - MPEG-H 3D Audio: Displayed when MPEG-H is confirmed without Sony 360 metadata.
 * - DTS:X: Requires positive DTS:X confirmation. DTS alone is NOT DTS:X.
 * - 5.1 / 7.1 Surround: Exhibited separately via channel configuration, NEVER confused with spatial audio.
 */
export class SpatialAudioDetector {
  public static detect(options: {
    codec: AudioCodec;
    codecProfile?: string | null;
    channelCount?: number | null;
    channelLayout?: ChannelLayoutType | null;
    rawTags?: Record<string, unknown> | null;
    tagProfile?: string | null;
    comment?: string | null;
    isAtmosStream?: boolean;
    isSony360Stream?: boolean;
    isMpeghStream?: boolean;
    isDtsxStream?: boolean;
  }): SpatialAudioDetectionResult {
    const profile = (options.codecProfile || "").toLowerCase();
    const tagProfile = (options.tagProfile || "").toLowerCase();
    const comment = (options.comment || "").toLowerCase();
    const codecStr = (options.codec || "").toLowerCase();

    const channelCount = options.channelCount ?? 2;
    let channelConfigText = "Stereo";
    let isSurroundOnly = false;
    let surroundBadgeText: string | null = null;

    if (channelCount === 6 || options.channelLayout === "SURROUND_5_1") {
      channelConfigText = "5.1 Surround";
      isSurroundOnly = true;
      surroundBadgeText = "5.1";
    } else if (channelCount === 8 || options.channelLayout === "SURROUND_7_1") {
      channelConfigText = "7.1 Surround";
      isSurroundOnly = true;
      surroundBadgeText = "7.1";
    } else if (channelCount > 2) {
      channelConfigText = `${channelCount} Channels`;
      isSurroundOnly = true;
      surroundBadgeText = `${channelCount}ch`;
    }

    // 1. DOLBY ATMOS POSITIVE VERIFICATION
    // Must have explicit JOC (Joint Object Coding) substream or verified Atmos profile/tag.
    // E-AC-3 alone or 5.1/7.1 channels alone DOES NOT qualify!
    const hasAtmosSignal =
      Boolean(options.isAtmosStream) ||
      profile.includes("atmos") ||
      profile.includes("joc") ||
      tagProfile.includes("atmos") ||
      tagProfile.includes("joc") ||
      comment.includes("atmos") ||
      comment.includes("joc") ||
      Boolean(options.rawTags?.isAtmos) ||
      Boolean(options.rawTags?.atmos);

    const isCapableAtmosCodec =
      options.codec === "E-AC-3" ||
      options.codec === "TRUEHD" ||
      options.codec === "AC-3" ||
      codecStr.includes("eac3") ||
      codecStr.includes("truehd");

    if (hasAtmosSignal && (isCapableAtmosCodec || options.isAtmosStream)) {
      return {
        format: "DOLBY_ATMOS",
        badgeLabel: "DOLBY ATMOS",
        description: "Dolby Atmos (Spatial Audio)",
        channelConfigText,
        isSurroundOnly: false,
        surroundBadgeText,
      };
    }

    // 2. SONY 360 REALITY AUDIO POSITIVE VERIFICATION
    // Requires verified Sony 360 Reality Audio metadata or profile.
    // MPEG-H alone DOES NOT qualify!
    const hasSony360Signal =
      Boolean(options.isSony360Stream) ||
      profile.includes("360 reality audio") ||
      profile.includes("360ra") ||
      profile.includes("sony 360") ||
      tagProfile.includes("360 reality audio") ||
      tagProfile.includes("360ra") ||
      tagProfile.includes("sony 360") ||
      comment.includes("360 reality audio") ||
      comment.includes("360ra") ||
      comment.includes("sony 360") ||
      Boolean(options.rawTags?.is360RA) ||
      Boolean(options.rawTags?.isSony360);

    if (hasSony360Signal) {
      return {
        format: "SONY_360_REALITY_AUDIO",
        badgeLabel: "SONY 360 REALITY AUDIO",
        description: "Sony 360 Reality Audio (Object-Based Spatial Audio)",
        channelConfigText,
        isSurroundOnly: false,
        surroundBadgeText,
      };
    }

    // 3. MPEG-H 3D AUDIO VERIFICATION
    // Displayed separately when MPEG-H 3D Audio is confirmed without Sony 360 metadata.
    const hasMpeghSignal =
      Boolean(options.isMpeghStream) ||
      options.codec === "MPEG-H" ||
      codecStr.includes("mha1") ||
      codecStr.includes("mhm1") ||
      profile.includes("mpeg-h") ||
      profile.includes("mpegh") ||
      tagProfile.includes("mpeg-h") ||
      tagProfile.includes("mpegh") ||
      comment.includes("mpeg-h") ||
      comment.includes("mpegh") ||
      Boolean(options.rawTags?.isMpegh);

    if (hasMpeghSignal) {
      return {
        format: "MPEGH_3D_AUDIO",
        badgeLabel: "MPEG-H 3D AUDIO",
        description: "MPEG-H 3D Audio (Spatial Audio)",
        channelConfigText,
        isSurroundOnly: false,
        surroundBadgeText,
      };
    }

    // 4. DTS:X POSITIVE VERIFICATION
    // Requires explicit DTS:X codec/profile. DTS alone DOES NOT qualify!
    const hasDtsxSignal =
      Boolean(options.isDtsxStream) ||
      options.codec === "DTS:X" ||
      codecStr.includes("dtsx") ||
      codecStr.includes("dts:x") ||
      profile.includes("dts:x") ||
      profile.includes("dtsx") ||
      tagProfile.includes("dts:x") ||
      tagProfile.includes("dtsx") ||
      comment.includes("dts:x") ||
      comment.includes("dtsx") ||
      Boolean(options.rawTags?.isDTSX);

    if (hasDtsxSignal) {
      return {
        format: "DTS_X",
        badgeLabel: "DTS:X",
        description: "DTS:X (Spatial Audio)",
        channelConfigText,
        isSurroundOnly: false,
        surroundBadgeText,
      };
    }

    // 5. NO SPATIAL AUDIO DETECTED (Plain stereo or non-spatial surround)
    return {
      format: "NONE",
      badgeLabel: null,
      description: "Not detected",
      channelConfigText,
      isSurroundOnly,
      surroundBadgeText,
    };
  }
}
