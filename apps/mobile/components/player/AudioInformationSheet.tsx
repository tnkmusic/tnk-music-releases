import {
  type BottomSheetModal,
  BottomSheetScrollView,
} from "@gorhom/bottom-sheet";
import ArrowLeft from "lucide-react-native/dist/esm/icons/arrow-left.mjs";
import AudioLines from "lucide-react-native/dist/esm/icons/audio-lines.mjs";
import Check from "lucide-react-native/dist/esm/icons/check.mjs";
import Disc from "lucide-react-native/dist/esm/icons/disc.mjs";
import FileText from "lucide-react-native/dist/esm/icons/file-text.mjs";
import Play from "lucide-react-native/dist/esm/icons/play.mjs";
import type React from "react";
import { memo, useMemo, useState } from "react";
import CenteredBottomSheetModal from "@/components/CenteredBottomSheetModal";
import FadeOutScaleDown from "@/components/FadeOutScaleDown";
import { Box } from "@/components/ui/box";
import { HStack } from "@/components/ui/hstack";
import { Text } from "@/components/ui/text";
import { VStack } from "@/components/ui/vstack";
import type { QueueTrack } from "@/stores/queue";
import {
  type AudioQualityInfo,
  identifyAudioQuality,
} from "@/utils/audioCodec";
import { formatSeconds } from "@/utils/date";
import { niceBytes } from "@/utils/fileSize";
import { cn } from "@/utils/tailwind";

interface AudioInformationSheetProps {
  sheetRef: React.RefObject<BottomSheetModal | null>;
  track: QueueTrack | null | undefined;
}

function AudioInformationSheet({
  sheetRef,
  track,
}: AudioInformationSheetProps) {
  const [activeTab, setActiveTab] = useState<"audio" | "metadata">("audio");

  const audioInfo: AudioQualityInfo | null = useMemo(() => {
    return identifyAudioQuality(track);
  }, [track]);

  if (!track) return null;

  const durationSec =
    typeof track.duration === "number" ? Math.round(track.duration) : null;
  const durationText = durationSec
    ? `${formatSeconds(durationSec)} (${durationSec} s)`
    : "Unknown";

  const sizeText =
    typeof track.size === "number" && track.size > 0
      ? niceBytes(track.size)
      : "Unknown";

  return (
    <CenteredBottomSheetModal
      ref={sheetRef}
      snapPoints={["85%"]}
      enableDynamicSizing={false}
      backgroundStyle={{
        backgroundColor: "#13101E",
        borderTopLeftRadius: 28,
        borderTopRightRadius: 28,
        borderWidth: 1,
        borderColor: "rgba(167, 139, 250, 0.20)",
      }}
      handleIndicatorStyle={{
        backgroundColor: "#A78BFA",
        width: 44,
        height: 4,
        borderRadius: 2,
      }}
    >
      <Box className="flex-1 px-5 pt-2 pb-6">
        {/* Header */}
        <HStack className="items-center pb-3 border-b border-white/[0.08]">
          <FadeOutScaleDown
            onPress={() => sheetRef.current?.dismiss()}
            className="p-1.5 -ml-1.5 rounded-full active:bg-white/10"
          >
            <ArrowLeft size={22} color="white" />
          </FadeOutScaleDown>
          <Text className="text-white font-bold text-lg ml-3 flex-1">
            Audio Information
          </Text>
        </HStack>

        {/* Tab Switcher: [Audio] [Metadata] */}
        <HStack className="mt-3.5 mb-4 p-1 rounded-full bg-[#1F1932] border border-white/[0.06] items-center">
          <FadeOutScaleDown
            onPress={() => setActiveTab("audio")}
            className={cn(
              "flex-1 py-1.5 rounded-full items-center justify-center",
              activeTab === "audio" ? "bg-[#8B5CF6]" : "bg-transparent",
            )}
          >
            <Text
              className={cn(
                "text-xs font-bold",
                activeTab === "audio" ? "text-white" : "text-zinc-400",
              )}
            >
              Audio
            </Text>
          </FadeOutScaleDown>

          <FadeOutScaleDown
            onPress={() => setActiveTab("metadata")}
            className={cn(
              "flex-1 py-1.5 rounded-full items-center justify-center",
              activeTab === "metadata" ? "bg-[#8B5CF6]" : "bg-transparent",
            )}
          >
            <Text
              className={cn(
                "text-xs font-bold",
                activeTab === "metadata" ? "text-white" : "text-zinc-400",
              )}
            >
              Metadata
            </Text>
          </FadeOutScaleDown>
        </HStack>

        <BottomSheetScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 32 }}
        >
          {activeTab === "audio" ? (
            <VStack className="gap-y-4">
              {/* Section 1: Source Information */}
              <Box className="rounded-2xl bg-[#181329] border border-white/[0.08] p-4">
                <HStack className="items-center gap-x-2.5 mb-1">
                  <FileText size={18} color="#C4B5FD" />
                  <Text className="text-white font-bold text-sm">
                    Source Information
                  </Text>
                </HStack>
                <Text className="text-zinc-400 text-xs mb-3">
                  Original file details from your library
                </Text>

                <VStack className="gap-y-2">
                  <InfoItem
                    label="File format"
                    value={audioInfo?.format || "FLAC"}
                  />
                  <InfoItem
                    label="Audio codec"
                    value={
                      audioInfo?.internalCodec ||
                      "FLAC (Free Lossless Audio Codec)"
                    }
                  />
                  <InfoItem label="File size" value={sizeText} />
                  <InfoItem label="Duration" value={durationText} />
                </VStack>
              </Box>

              {/* Section 2: Audio Quality */}
              <Box className="rounded-2xl bg-[#181329] border border-white/[0.08] p-4">
                <HStack className="items-center gap-x-2.5 mb-3">
                  <AudioLines size={18} color="#C4B5FD" />
                  <Text className="text-white font-bold text-sm">
                    Audio Quality
                  </Text>
                </HStack>

                <VStack className="gap-y-2">
                  <InfoItem
                    label="Bit depth"
                    value={
                      audioInfo?.bitDepthText ||
                      (audioInfo?.isLossless ? "16-bit" : "None (Lossy)")
                    }
                  />
                  <InfoItem
                    label="Sample rate"
                    value={
                      audioInfo?.sampleRateDetailedText ||
                      audioInfo?.sampleRateText ||
                      "44.1 kHz"
                    }
                  />
                  <InfoItem
                    label="Bitrate"
                    value={audioInfo?.bitRateText || "Variable"}
                  />
                  <InfoItem
                    label="Channels"
                    value={
                      audioInfo?.channelCount
                        ? String(audioInfo.channelCount)
                        : "2"
                    }
                  />
                  <InfoItem
                    label="Channel layout"
                    value={audioInfo?.channelLayoutText || "Stereo (L/R)"}
                  />
                  <InfoItem
                    label="Encoding"
                    value={audioInfo?.isLossless ? "Lossless" : "Lossy"}
                  />
                  <InfoItem
                    label="Quality class"
                    value={audioInfo?.qualityClassLabel || "Lossless"}
                    highlight={audioInfo?.isHiRes ? "#FDE68A" : undefined}
                  />
                </VStack>
              </Box>

              {/* Section 3: Spatial Audio */}
              <Box className="rounded-2xl bg-[#181329] border border-white/[0.08] p-4">
                <HStack className="items-center gap-x-2.5 mb-3">
                  <Disc size={18} color="#C4B5FD" />
                  <Text className="text-white font-bold text-sm">
                    Spatial Audio
                  </Text>
                </HStack>

                <VStack className="gap-y-2">
                  <InfoItem
                    label="Format"
                    value={
                      audioInfo?.isAtmos
                        ? "Dolby Atmos"
                        : audioInfo?.is360RA
                          ? "Sony 360 Reality Audio"
                          : audioInfo?.isMpegh
                            ? "MPEG-H 3D Audio"
                            : audioInfo?.isDTSX
                              ? "DTS:X"
                              : "Not detected"
                    }
                    highlight={audioInfo?.isSpatial ? "#C4B5FD" : undefined}
                  />
                  <InfoItem
                    label="Channel config"
                    value={audioInfo?.channelLayoutText || "Stereo"}
                  />
                </VStack>
              </Box>

              {/* Section 4: Playback Information */}
              <Box className="rounded-2xl bg-[#181329] border border-white/[0.08] p-4">
                <HStack className="items-center gap-x-2.5 mb-3">
                  <Play size={18} color="#C4B5FD" />
                  <Text className="text-white font-bold text-sm">
                    Playback Information
                  </Text>
                </HStack>

                <VStack className="gap-y-2">
                  <InfoItem
                    label="Playback format"
                    value={
                      audioInfo?.deliveredFormat ||
                      `${audioInfo?.format || "FLAC"} (Direct)`
                    }
                  />
                  <InfoItem
                    label="Playback sample rate"
                    value={
                      audioInfo?.deliveredSampleRate ||
                      audioInfo?.sampleRateDetailedText ||
                      "Source Rate"
                    }
                  />
                  <InfoItem
                    label="Playback bit depth"
                    value={
                      audioInfo?.deliveredBitDepth ||
                      audioInfo?.bitDepthText ||
                      "Native"
                    }
                  />
                  <HStack className="items-center justify-between py-1">
                    <Text className="text-zinc-400 text-xs font-medium">
                      Playback quality
                    </Text>
                    <HStack className="items-center gap-x-1.5">
                      {audioInfo?.playbackQuality === "ORIGINAL QUALITY" ? (
                        <>
                          <Check size={14} color="#22C55E" strokeWidth={3} />
                          <Text className="text-[#22C55E] text-xs font-bold">
                            Original Quality
                          </Text>
                        </>
                      ) : audioInfo?.playbackQuality === "DOWNGRADED" ? (
                        <Text className="text-[#FDA4AF] text-xs font-bold">
                          Downgraded
                        </Text>
                      ) : audioInfo?.playbackQuality === "TRANSCODED" ? (
                        <Text className="text-[#FCD34D] text-xs font-bold">
                          Transcoded
                        </Text>
                      ) : (
                        <Text className="text-zinc-300 text-xs font-bold">
                          Unknown
                        </Text>
                      )}
                    </HStack>
                  </HStack>
                </VStack>
              </Box>
            </VStack>
          ) : (
            /* Metadata Tab */
            <VStack className="gap-y-4">
              <Box className="rounded-2xl bg-[#181329] border border-white/[0.08] p-4">
                <Text className="text-white font-bold text-sm mb-3">
                  Track Tags & Information
                </Text>
                <VStack className="gap-y-2">
                  <InfoItem label="Title" value={track.title || "Unknown"} />
                  <InfoItem label="Artist" value={track.artist || "Unknown"} />
                  <InfoItem label="Album" value={track.album || "Unknown"} />
                  <InfoItem label="Genre" value={track.genre || "Unknown"} />
                  <InfoItem
                    label="Year"
                    value={track.year ? String(track.year) : "Unknown"}
                  />
                  <InfoItem
                    label="Track number"
                    value={
                      track.trackNumber ? String(track.trackNumber) : "Unknown"
                    }
                  />
                  <InfoItem
                    label="Content type"
                    value={track.contentType || "audio"}
                  />
                </VStack>
              </Box>
            </VStack>
          )}
        </BottomSheetScrollView>
      </Box>
    </CenteredBottomSheetModal>
  );
}

function InfoItem({
  label,
  value,
  highlight,
}: {
  label: string;
  value: string;
  highlight?: string;
}) {
  return (
    <HStack className="items-center justify-between py-1 border-b border-white/[0.03]">
      <Text className="text-zinc-400 text-xs font-medium">{label}</Text>
      <Text
        numberOfLines={1}
        style={highlight ? { color: highlight } : undefined}
        className={cn(
          "text-xs font-semibold max-w-[210px] text-right",
          highlight ? "" : "text-white",
        )}
      >
        {value}
      </Text>
    </HStack>
  );
}

export default memo(AudioInformationSheet);
