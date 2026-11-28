import { memo, useMemo } from "react";
import { Box } from "@/components/ui/box";
import { HStack } from "@/components/ui/hstack";
import { Text } from "@/components/ui/text";
import type { Child } from "@/services/openSubsonic/types";
import type { QueueTrack } from "@/stores/queue";
import {
  type AudioQualityInfo,
  identifyAudioQuality,
} from "@/utils/audioCodec";

interface TrackQualityBadgesProps {
  track:
    | QueueTrack
    | Child
    | Parameters<typeof identifyAudioQuality>[0]
    | null
    | undefined;
  className?: string;
  showFormat?: boolean;
}

function TrackQualityBadges({
  track,
  className,
  showFormat = true,
}: TrackQualityBadgesProps) {
  const audioInfo: AudioQualityInfo | null = useMemo(() => {
    return identifyAudioQuality(
      track as Parameters<typeof identifyAudioQuality>[0],
    );
  }, [track]);

  if (!audioInfo) return null;

  return (
    <HStack
      className={`items-center gap-x-1.5 flex-wrap gap-y-1 ${className || ""}`}
    >
      {/* 1. Format Pill (FLAC, M4A, WAV, MP3, etc. - NEVER ALAC/AAC) */}
      {showFormat && audioInfo.format && (
        <Box className="px-1.5 py-0.5 rounded bg-white/[0.08] border border-white/15">
          <Text className="text-[10px] font-bold text-zinc-300 uppercase tracking-wide">
            {audioInfo.format}
          </Text>
        </Box>
      )}

      {/* 2. Bit Depth (verified lossless only) */}
      {audioInfo.bitDepthText && (
        <Box className="px-1.5 py-0.5 rounded bg-white/[0.08] border border-white/15">
          <Text className="text-[10px] font-bold text-zinc-300 uppercase tracking-wide">
            {audioInfo.bitDepthText}
          </Text>
        </Box>
      )}

      {/* 3. Sample Rate (e.g. 96 kHz, 48 kHz, 44.1 kHz) */}
      {audioInfo.sampleRateText && (
        <Box className="px-1.5 py-0.5 rounded bg-white/[0.08] border border-white/15">
          <Text className="text-[10px] font-bold text-zinc-300 tracking-wide">
            {audioInfo.sampleRateText}
          </Text>
        </Box>
      )}

      {/* 4. Bitrate (e.g. 320 kbps for lossy when sample rate is missing or MP3) */}
      {!audioInfo.isLossless &&
        !audioInfo.sampleRateText &&
        audioInfo.bitRateText && (
          <Box className="px-1.5 py-0.5 rounded bg-white/[0.08] border border-white/15">
            <Text className="text-[10px] font-bold text-zinc-300 tracking-wide">
              {audioInfo.bitRateText}
            </Text>
          </Box>
        )}

      {/* 5. Hi-Res Audio Badge */}
      {audioInfo.isHiRes && (
        <Box className="px-1.5 py-0.5 rounded bg-amber-950/40 border border-amber-500/70">
          <Text className="text-[10px] font-extrabold text-amber-300 tracking-wider">
            HI-RES AUDIO
          </Text>
        </Box>
      )}

      {/* 6. Lossless Badge */}
      {audioInfo.isLossless && (
        <Box className="px-1.5 py-0.5 rounded bg-purple-950/40 border border-purple-500/60">
          <Text className="text-[10px] font-bold text-purple-300 tracking-wider">
            LOSSLESS
          </Text>
        </Box>
      )}

      {/* 7. CD Quality Badge (16-bit / 44.1 kHz lossless) */}
      {audioInfo.isCdQuality && (
        <Box className="px-1.5 py-0.5 rounded bg-purple-950/30 border border-purple-400/50">
          <Text className="text-[10px] font-bold text-purple-200 tracking-wider">
            CD QUALITY
          </Text>
        </Box>
      )}

      {/* 8. Spatial Audio Badges */}
      {audioInfo.isAtmos && (
        <Box className="px-1.5 py-0.5 rounded bg-purple-950/50 border border-purple-500/70">
          <Text className="text-[10px] font-extrabold text-purple-200 tracking-wider">
            DOLBY ATMOS
          </Text>
        </Box>
      )}

      {audioInfo.is360RA && (
        <Box className="px-1.5 py-0.5 rounded bg-purple-950/50 border border-purple-500/70">
          <Text className="text-[10px] font-extrabold text-purple-200 tracking-wider">
            SONY 360 REALITY AUDIO
          </Text>
        </Box>
      )}

      {audioInfo.isMpegh && (
        <Box className="px-1.5 py-0.5 rounded bg-purple-950/50 border border-purple-500/70">
          <Text className="text-[10px] font-extrabold text-purple-200 tracking-wider">
            MPEG-H 3D AUDIO
          </Text>
        </Box>
      )}

      {audioInfo.isDTSX && (
        <Box className="px-1.5 py-0.5 rounded bg-purple-950/50 border border-purple-500/70">
          <Text className="text-[10px] font-extrabold text-purple-200 tracking-wider">
            DTS:X
          </Text>
        </Box>
      )}

      {/* Surround Channel Badge (e.g. 5.1, 7.1) */}
      {audioInfo.channelsText && (
        <Box className="px-1.5 py-0.5 rounded bg-purple-950/40 border border-purple-500/50">
          <Text className="text-[10px] font-bold text-purple-200 tracking-wider">
            {audioInfo.channelsText}
          </Text>
        </Box>
      )}

      {/* Lossy Badge (for MP3/AAC when neither Hi-Res nor Lossless nor Spatial) */}
      {!audioInfo.isLossless && !audioInfo.isSpatial && (
        <Box className="px-1.5 py-0.5 rounded bg-zinc-800/40 border border-zinc-700/60">
          <Text className="text-[10px] font-medium text-zinc-400 tracking-wider">
            LOSSY
          </Text>
        </Box>
      )}
    </HStack>
  );
}

export default memo(TrackQualityBadges);
