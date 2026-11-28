import { useRouter } from "expo-router";
import ArrowLeft from "lucide-react-native/dist/esm/icons/arrow-left.mjs";
import ChevronRight from "lucide-react-native/dist/esm/icons/chevron-right.mjs";
import FolderDown from "lucide-react-native/dist/esm/icons/folder-down.mjs";
import Trash from "lucide-react-native/dist/esm/icons/trash.mjs";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { ScrollView } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, G } from "react-native-svg";
import { Uniwind } from "uniwind";
import FadeOutScaleDown from "@/components/FadeOutScaleDown";
import ConfirmActionDialog from "@/components/settings/ConfirmActionDialog";
import { Box } from "@/components/ui/box";
import { Heading } from "@/components/ui/heading";
import { HStack } from "@/components/ui/hstack";
import { Text } from "@/components/ui/text";
import {
  Toast,
  ToastDescription,
  ToastTitle,
  useToast,
} from "@/components/ui/toast";
import { VStack } from "@/components/ui/vstack";
import {
  useDiskStorage,
  useDownloadActions,
  useDownloadedTracksCount,
  useTotalDownloadSize,
} from "@/hooks/offline";
import { niceBytes } from "@/utils/fileSize";
import { goBackOrHome } from "@/utils/navigation";
import { TOAST_DURATION } from "@/utils/toastDuration";

export default function DownloadedStorageScreen() {
  const [white] = Uniwind.getCSSVariable(["--color-white"]) as string[];
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const toast = useToast();

  const downloadedCount = useDownloadedTracksCount();
  const totalDownloadSize = useTotalDownloadSize();
  const { clearAllDownloads } = useDownloadActions();

  const diskStats = useDiskStorage();
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [isClearing, setIsClearing] = useState(false);

  const freeSpace = diskStats?.free ?? 0;
  const totalDisk = diskStats?.total ?? 0;

  // Derive other data: total capacity - free space - downloaded music
  const otherAppData = useMemo(() => {
    if (totalDisk <= 0) return 0;
    const remaining = totalDisk - freeSpace - totalDownloadSize;
    return Math.max(0, remaining);
  }, [totalDisk, freeSpace, totalDownloadSize]);

  // SVG Donut calculation
  const radius = 54;
  const strokeWidth = 14;
  const circumference = 2 * Math.PI * radius;

  const { musicStroke, otherStroke } = useMemo(() => {
    const total = totalDisk || totalDownloadSize + freeSpace || 1;
    const musicPct = Math.min(1, Math.max(0.02, totalDownloadSize / total));
    const otherPct = Math.min(
      1 - musicPct,
      Math.max(0.04, otherAppData / total),
    );

    return {
      musicStroke: circumference * musicPct,
      otherStroke: circumference * otherPct,
    };
  }, [totalDisk, totalDownloadSize, freeSpace, otherAppData, circumference]);

  const handleConfirmClear = async () => {
    setIsClearing(true);
    try {
      await clearAllDownloads();
      toast.show({
        placement: "top",
        duration: TOAST_DURATION.default,
        render: () => (
          <Toast action="success">
            <ToastTitle>{t("app.shared.toastSuccessTitle")}</ToastTitle>
            <ToastDescription>
              All downloaded music has been deleted.
            </ToastDescription>
          </Toast>
        ),
      });
      setShowClearConfirm(false);
    } catch {
      toast.show({
        placement: "top",
        duration: TOAST_DURATION.default,
        render: () => (
          <Toast action="error">
            <ToastTitle>{t("app.shared.toastErrorTitle")}</ToastTitle>
            <ToastDescription>
              Failed to clear downloaded music.
            </ToastDescription>
          </Toast>
        ),
      });
    } finally {
      setIsClearing(false);
    }
  };

  return (
    <Box className="h-full bg-[#0A0A0C]">
      {/* Header */}
      <HStack
        className="items-center justify-between px-6 mb-6"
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
          Downloaded storage
        </Heading>
        <Box className="w-10" />
      </HStack>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 60 }}
      >
        {/* Storage Chart & Legend Card */}
        <Box className="bg-white/[0.04] border border-white/[0.08] rounded-3xl p-6 mb-6">
          <HStack className="items-center justify-between">
            {/* Donut Chart */}
            <Box className="relative w-36 h-36 items-center justify-center">
              <Svg width="144" height="144" viewBox="0 0 144 144">
                <G rotation="-90" origin="72, 72">
                  {/* Background / Free track */}
                  <Circle
                    cx="72"
                    cy="72"
                    r={radius}
                    stroke="#27272A"
                    strokeWidth={strokeWidth}
                    fill="transparent"
                  />
                  {/* Other app data */}
                  <Circle
                    cx="72"
                    cy="72"
                    r={radius}
                    stroke="#A78BFA"
                    strokeWidth={strokeWidth}
                    fill="transparent"
                    strokeDasharray={`${otherStroke} ${circumference}`}
                    strokeDashoffset={-musicStroke}
                    strokeLinecap="round"
                  />
                  {/* Downloaded music */}
                  <Circle
                    cx="72"
                    cy="72"
                    r={radius}
                    stroke="#8B5CF6"
                    strokeWidth={strokeWidth}
                    fill="transparent"
                    strokeDasharray={`${musicStroke} ${circumference}`}
                    strokeDashoffset={0}
                    strokeLinecap="round"
                  />
                </G>
              </Svg>
              <VStack className="absolute items-center justify-center">
                <Text className="text-white text-xl font-bold text-center">
                  {niceBytes(totalDownloadSize)}
                </Text>
                <Text className="text-zinc-400 text-xs text-center font-medium mt-0.5">
                  Downloaded
                </Text>
              </VStack>
            </Box>

            {/* Legend */}
            <VStack className="flex-1 ml-5 gap-y-3">
              <HStack className="items-center justify-between">
                <HStack className="items-center">
                  <Box className="w-3 h-3 rounded-full bg-[#8B5CF6] mr-2" />
                  <Text className="text-zinc-300 text-xs font-medium">
                    Downloaded music
                  </Text>
                </HStack>
                <Text className="text-white text-xs font-bold">
                  {niceBytes(totalDownloadSize)}
                </Text>
              </HStack>

              <HStack className="items-center justify-between">
                <HStack className="items-center">
                  <Box className="w-3 h-3 rounded-full bg-[#A78BFA] mr-2" />
                  <Text className="text-zinc-300 text-xs font-medium">
                    Other app data
                  </Text>
                </HStack>
                <Text className="text-zinc-400 text-xs font-bold">
                  {niceBytes(otherAppData)}
                </Text>
              </HStack>

              <HStack className="items-center justify-between">
                <HStack className="items-center">
                  <Box className="w-3 h-3 rounded-full bg-[#27272A] mr-2" />
                  <Text className="text-zinc-400 text-xs font-medium">
                    Free space
                  </Text>
                </HStack>
                <Text className="text-zinc-400 text-xs font-bold">
                  {niceBytes(freeSpace)}
                </Text>
              </HStack>
            </VStack>
          </HStack>
        </Box>

        {/* Count Stat */}
        <Text className="text-purple-400 font-semibold text-sm mb-4 px-1">
          {downloadedCount} downloaded{" "}
          {downloadedCount === 1 ? "song" : "songs"}
        </Text>

        {/* Action 1: Clear all downloads */}
        <FadeOutScaleDown
          onPress={() => setShowClearConfirm(true)}
          className="bg-red-500/[0.08] border border-red-500/20 rounded-2xl p-4 flex-row items-center justify-between mb-3.5 active:bg-red-500/15"
        >
          <HStack className="items-center flex-1 mr-3">
            <Box className="w-10 h-10 rounded-xl bg-red-500/15 border border-red-500/25 items-center justify-center mr-3.5">
              <Trash size={20} color="#EF4444" />
            </Box>
            <VStack className="flex-1">
              <Text className="text-red-400 font-bold text-base">
                Clear all downloads
              </Text>
              <Text className="text-red-400/70 text-xs mt-0.5">
                Free {niceBytes(totalDownloadSize)}
              </Text>
            </VStack>
          </HStack>
        </FadeOutScaleDown>

        {/* Action 2: Manage downloads */}
        <FadeOutScaleDown
          onPress={() => router.navigate("/offline-downloads")}
          className="bg-white/[0.04] border border-white/[0.08] rounded-2xl p-4 flex-row items-center justify-between active:bg-white/[0.08]"
        >
          <HStack className="items-center flex-1 mr-3">
            <Box className="w-10 h-10 rounded-xl bg-purple-500/10 border border-purple-500/20 items-center justify-center mr-3.5">
              <FolderDown size={20} color="#8B5CF6" />
            </Box>
            <VStack className="flex-1">
              <Text className="text-white font-bold text-base">
                Manage downloads
              </Text>
              <Text className="text-zinc-400 text-xs mt-0.5">
                View and delete individual downloads
              </Text>
            </VStack>
          </HStack>
          <ChevronRight size={18} color="#71717A" />
        </FadeOutScaleDown>
      </ScrollView>

      {/* Confirmation Dialog */}
      <ConfirmActionDialog
        isOpen={showClearConfirm}
        onClose={() => setShowClearConfirm(false)}
        title="Clear all downloads?"
        description={`Are you sure you want to delete all ${downloadedCount} downloaded tracks? This will free ${niceBytes(totalDownloadSize)}.`}
        confirmLabel={isClearing ? "Clearing..." : "Clear all"}
        cancelLabel="Cancel"
        confirmVariant="danger"
        onConfirm={handleConfirmClear}
      />
    </Box>
  );
}
