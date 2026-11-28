import {
  type BottomSheetModal,
  BottomSheetScrollView,
} from "@gorhom/bottom-sheet";
import { useRouter } from "expo-router";
import ArrowDownToLine from "lucide-react-native/dist/esm/icons/arrow-down-to-line.mjs";
import ArrowLeft from "lucide-react-native/dist/esm/icons/arrow-left.mjs";
import AudioLines from "lucide-react-native/dist/esm/icons/audio-lines.mjs";
import Check from "lucide-react-native/dist/esm/icons/check.mjs";
import ChevronRight from "lucide-react-native/dist/esm/icons/chevron-right.mjs";
import CircleCheck from "lucide-react-native/dist/esm/icons/circle-check.mjs";
import EllipsisVertical from "lucide-react-native/dist/esm/icons/ellipsis-vertical.mjs";
import Folder from "lucide-react-native/dist/esm/icons/folder.mjs";
import RotateCcw from "lucide-react-native/dist/esm/icons/rotate-ccw.mjs";
import Trash from "lucide-react-native/dist/esm/icons/trash.mjs";
import Wifi from "lucide-react-native/dist/esm/icons/wifi.mjs";
import { useMemo, useRef, useState } from "react";
import { Platform, ScrollView, Switch } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Uniwind } from "uniwind";
import CenteredBottomSheetModal from "@/components/CenteredBottomSheetModal";
import FadeOutScaleDown from "@/components/FadeOutScaleDown";
import { Box } from "@/components/ui/box";
import { Heading } from "@/components/ui/heading";
import { HStack } from "@/components/ui/hstack";
import { Text } from "@/components/ui/text";
import { VStack } from "@/components/ui/vstack";
import { useDownloadLocation } from "@/hooks/offline";
import { folderLabel } from "@/services/local/paths";
import useApp, { type StreamFormat } from "@/stores/app";
import { goBackOrHome } from "@/utils/navigation";

const QUALITY_OPTIONS: {
  id: string;
  label: string;
  format: StreamFormat;
  maxBitRate: number | null;
}[] = [
  {
    id: "raw",
    label: "Original (server default)",
    format: "raw",
    maxBitRate: null,
  },
  {
    id: "flac",
    label: "FLAC (Lossless)",
    format: "flac",
    maxBitRate: null,
  },
  {
    id: "mp3-320",
    label: "MP3 320 kbps",
    format: "mp3",
    maxBitRate: 320,
  },
  {
    id: "mp3-256",
    label: "MP3 256 kbps",
    format: "mp3",
    maxBitRate: 256,
  },
  {
    id: "mp3-192",
    label: "MP3 192 kbps",
    format: "mp3",
    maxBitRate: 192,
  },
  {
    id: "mp3-128",
    label: "MP3 128 kbps",
    format: "mp3",
    maxBitRate: 128,
  },
  {
    id: "opus-160",
    label: "Opus 160 kbps",
    format: "opus",
    maxBitRate: 160,
  },
  {
    id: "aac-256",
    label: "AAC 256 kbps",
    format: "aac",
    maxBitRate: 256,
  },
];

const CONCURRENCY_OPTIONS = [1, 2, 3, 5];

export default function DownloadSettingsScreen() {
  const [white] = Uniwind.getCSSVariable(["--color-white"]) as string[];
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const { downloadLocationUri, pick } = useDownloadLocation();
  const [isPicking, setIsPicking] = useState(false);

  const handlePickLocation = async () => {
    setIsPicking(true);
    try {
      await pick();
    } finally {
      setIsPicking(false);
    }
  };

  const downloadFormat = useApp((s) => s.downloadFormat);
  const setDownloadFormat = useApp((s) => s.setDownloadFormat);
  const downloadMaxBitRate = useApp((s) => s.downloadMaxBitRate);
  const setDownloadMaxBitRate = useApp((s) => s.setDownloadMaxBitRate);

  const downloadsWifiOnly = useApp((s) => s.downloadsWifiOnly);
  const setDownloadsWifiOnly = useApp((s) => s.setDownloadsWifiOnly);

  const simultaneousDownloads = useApp((s) => s.simultaneousDownloads ?? 3);
  const setSimultaneousDownloads = useApp((s) => s.setSimultaneousDownloads);

  const autoRetryFailedDownloads = useApp(
    (s) => s.autoRetryFailedDownloads ?? true,
  );
  const setAutoRetryFailedDownloads = useApp(
    (s) => s.setAutoRetryFailedDownloads,
  );

  const autoDownloadQueued = useApp((s) => s.autoDownloadQueued ?? true);
  const setAutoDownloadQueued = useApp((s) => s.setAutoDownloadQueued);

  const confirmDeleteDownloads = useApp(
    (s) => s.confirmDeleteDownloads ?? true,
  );
  const setConfirmDeleteDownloads = useApp((s) => s.setConfirmDeleteDownloads);

  const qualitySheetRef = useRef<BottomSheetModal>(null);
  const concurrencySheetRef = useRef<BottomSheetModal>(null);

  const activeQualityLabel = useMemo(() => {
    if (downloadFormat === "raw") return "Original (server default)";
    const match = QUALITY_OPTIONS.find(
      (opt) =>
        opt.format === downloadFormat && opt.maxBitRate === downloadMaxBitRate,
    );
    if (match) return match.label;
    return downloadMaxBitRate
      ? `${downloadFormat.toUpperCase()} (${downloadMaxBitRate} kbps)`
      : downloadFormat.toUpperCase();
  }, [downloadFormat, downloadMaxBitRate]);

  const locationSubtitle = useMemo(() => {
    if (isPicking) return "Selecting folder...";
    if (downloadLocationUri) {
      return folderLabel(downloadLocationUri);
    }
    return "Internal storage / TnK Music";
  }, [downloadLocationUri, isPicking]);

  return (
    <Box className="h-full bg-[#0A0A0C]">
      {/* Header */}
      <HStack
        className="items-center justify-between px-6 mb-4"
        style={{ paddingTop: insets.top + 8 }}
      >
        <FadeOutScaleDown
          onPress={() => goBackOrHome(router)}
          className="w-10 h-10 rounded-full bg-white/[0.08] items-center justify-center border border-white/[0.08]"
        >
          <ArrowLeft size={20} color={white} />
        </FadeOutScaleDown>
        <Heading
          className="text-white text-lg font-bold text-center flex-1 mx-3"
          numberOfLines={1}
        >
          Download settings
        </Heading>
        <Box className="w-10 h-10 rounded-full bg-white/[0.08] items-center justify-center border border-white/[0.08]">
          <EllipsisVertical size={20} color={white} />
        </Box>
      </HStack>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 60 }}
      >
        {/* Settings Group */}
        <VStack className="gap-y-3">
          {/* Download Location */}
          <FadeOutScaleDown
            onPress={Platform.OS === "android" ? handlePickLocation : undefined}
            className="bg-white/[0.04] border border-white/[0.08] rounded-2xl p-4 flex-row items-center justify-between active:bg-white/[0.08]"
          >
            <HStack className="items-center flex-1 mr-3">
              <Box className="w-10 h-10 rounded-xl bg-purple-500/10 border border-purple-500/20 items-center justify-center mr-3.5">
                <Folder size={20} color="#8B5CF6" />
              </Box>
              <VStack className="flex-1">
                <Text className="text-white font-semibold text-base">
                  Download location
                </Text>
                <Text
                  className="text-zinc-400 text-xs mt-0.5"
                  numberOfLines={1}
                >
                  {locationSubtitle}
                </Text>
              </VStack>
            </HStack>
            <ChevronRight size={18} color="#71717A" />
          </FadeOutScaleDown>

          {/* Download Quality */}
          <FadeOutScaleDown
            onPress={() => qualitySheetRef.current?.present()}
            className="bg-white/[0.04] border border-white/[0.08] rounded-2xl p-4 flex-row items-center justify-between active:bg-white/[0.08]"
          >
            <HStack className="items-center flex-1 mr-3">
              <Box className="w-10 h-10 rounded-xl bg-purple-500/10 border border-purple-500/20 items-center justify-center mr-3.5">
                <AudioLines size={20} color="#8B5CF6" />
              </Box>
              <VStack className="flex-1">
                <Text className="text-white font-semibold text-base">
                  Download quality
                </Text>
                <Text
                  className="text-zinc-400 text-xs mt-0.5"
                  numberOfLines={1}
                >
                  {activeQualityLabel}
                </Text>
              </VStack>
            </HStack>
            <ChevronRight size={18} color="#71717A" />
          </FadeOutScaleDown>

          {/* Download over Wi-Fi only */}
          <Box className="bg-white/[0.04] border border-white/[0.08] rounded-2xl p-4 flex-row items-center justify-between">
            <HStack className="items-center flex-1 mr-3">
              <Box className="w-10 h-10 rounded-xl bg-purple-500/10 border border-purple-500/20 items-center justify-center mr-3.5">
                <Wifi size={20} color="#8B5CF6" />
              </Box>
              <VStack className="flex-1">
                <Text className="text-white font-semibold text-base">
                  Download over Wi-Fi only
                </Text>
              </VStack>
            </HStack>
            <Switch
              value={downloadsWifiOnly}
              onValueChange={setDownloadsWifiOnly}
              trackColor={{ false: "#27272A", true: "#8B5CF6" }}
              thumbColor="#FFFFFF"
            />
          </Box>

          {/* Simultaneous downloads */}
          <FadeOutScaleDown
            onPress={() => concurrencySheetRef.current?.present()}
            className="bg-white/[0.04] border border-white/[0.08] rounded-2xl p-4 flex-row items-center justify-between active:bg-white/[0.08]"
          >
            <HStack className="items-center flex-1 mr-3">
              <Box className="w-10 h-10 rounded-xl bg-purple-500/10 border border-purple-500/20 items-center justify-center mr-3.5">
                <ArrowDownToLine size={20} color="#8B5CF6" />
              </Box>
              <VStack className="flex-1">
                <Text className="text-white font-semibold text-base">
                  Simultaneous downloads
                </Text>
                <Text className="text-zinc-400 text-xs mt-0.5">
                  {simultaneousDownloads}
                </Text>
              </VStack>
            </HStack>
            <ChevronRight size={18} color="#71717A" />
          </FadeOutScaleDown>

          {/* Automatically retry failed downloads */}
          <Box className="bg-white/[0.04] border border-white/[0.08] rounded-2xl p-4 flex-row items-center justify-between">
            <HStack className="items-center flex-1 mr-3">
              <Box className="w-10 h-10 rounded-xl bg-purple-500/10 border border-purple-500/20 items-center justify-center mr-3.5">
                <RotateCcw size={20} color="#8B5CF6" />
              </Box>
              <VStack className="flex-1">
                <Text className="text-white font-semibold text-base">
                  Automatically retry failed downloads
                </Text>
              </VStack>
            </HStack>
            <Switch
              value={autoRetryFailedDownloads}
              onValueChange={setAutoRetryFailedDownloads}
              trackColor={{ false: "#27272A", true: "#8B5CF6" }}
              thumbColor="#FFFFFF"
            />
          </Box>

          {/* Automatically download queued items */}
          <Box className="bg-white/[0.04] border border-white/[0.08] rounded-2xl p-4 flex-row items-center justify-between">
            <HStack className="items-center flex-1 mr-3">
              <Box className="w-10 h-10 rounded-xl bg-purple-500/10 border border-purple-500/20 items-center justify-center mr-3.5">
                <CircleCheck size={20} color="#8B5CF6" />
              </Box>
              <VStack className="flex-1">
                <Text className="text-white font-semibold text-base">
                  Automatically download queued items
                </Text>
              </VStack>
            </HStack>
            <Switch
              value={autoDownloadQueued}
              onValueChange={setAutoDownloadQueued}
              trackColor={{ false: "#27272A", true: "#8B5CF6" }}
              thumbColor="#FFFFFF"
            />
          </Box>

          {/* Ask for confirmation before deleting downloads */}
          <Box className="bg-white/[0.04] border border-white/[0.08] rounded-2xl p-4 flex-row items-center justify-between">
            <HStack className="items-center flex-1 mr-3">
              <Box className="w-10 h-10 rounded-xl bg-purple-500/10 border border-purple-500/20 items-center justify-center mr-3.5">
                <Trash size={20} color="#8B5CF6" />
              </Box>
              <VStack className="flex-1">
                <Text className="text-white font-semibold text-base">
                  Ask for confirmation before deleting downloads
                </Text>
              </VStack>
            </HStack>
            <Switch
              value={confirmDeleteDownloads}
              onValueChange={setConfirmDeleteDownloads}
              trackColor={{ false: "#27272A", true: "#8B5CF6" }}
              thumbColor="#FFFFFF"
            />
          </Box>
        </VStack>
      </ScrollView>

      {/* Quality Picker Sheet */}
      <CenteredBottomSheetModal
        ref={qualitySheetRef}
        snapPoints={["60%"]}
        enableDynamicSizing={false}
      >
        <BottomSheetScrollView contentContainerStyle={{ padding: 24 }}>
          <Heading className="text-white text-lg font-bold mb-4">
            Download quality
          </Heading>
          <VStack className="gap-y-2">
            {QUALITY_OPTIONS.map((opt) => {
              const isSelected =
                downloadFormat === opt.format &&
                downloadMaxBitRate === opt.maxBitRate;
              return (
                <FadeOutScaleDown
                  key={opt.id}
                  onPress={() => {
                    setDownloadFormat(opt.format);
                    setDownloadMaxBitRate(opt.maxBitRate);
                    qualitySheetRef.current?.dismiss();
                  }}
                  className="py-3 px-4 rounded-xl flex-row items-center justify-between bg-white/[0.04] active:bg-white/[0.08]"
                >
                  <Text
                    className={
                      isSelected
                        ? "text-[#8B5CF6] font-bold text-base"
                        : "text-white text-base"
                    }
                  >
                    {opt.label}
                  </Text>
                  {isSelected && <Check size={18} color="#8B5CF6" />}
                </FadeOutScaleDown>
              );
            })}
          </VStack>
        </BottomSheetScrollView>
      </CenteredBottomSheetModal>

      {/* Concurrency Picker Sheet */}
      <CenteredBottomSheetModal
        ref={concurrencySheetRef}
        snapPoints={["40%"]}
        enableDynamicSizing={false}
      >
        <BottomSheetScrollView contentContainerStyle={{ padding: 24 }}>
          <Heading className="text-white text-lg font-bold mb-4">
            Simultaneous downloads
          </Heading>
          <VStack className="gap-y-2">
            {CONCURRENCY_OPTIONS.map((num) => {
              const isSelected = simultaneousDownloads === num;
              return (
                <FadeOutScaleDown
                  key={num}
                  onPress={() => {
                    setSimultaneousDownloads(num);
                    concurrencySheetRef.current?.dismiss();
                  }}
                  className="py-3 px-4 rounded-xl flex-row items-center justify-between bg-white/[0.04] active:bg-white/[0.08]"
                >
                  <Text
                    className={
                      isSelected
                        ? "text-[#8B5CF6] font-bold text-base"
                        : "text-white text-base"
                    }
                  >
                    {num} simultaneous {num === 1 ? "download" : "downloads"}
                  </Text>
                  {isSelected && <Check size={18} color="#8B5CF6" />}
                </FadeOutScaleDown>
              );
            })}
          </VStack>
        </BottomSheetScrollView>
      </CenteredBottomSheetModal>
    </Box>
  );
}
