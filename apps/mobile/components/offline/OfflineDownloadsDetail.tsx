import {
  type BottomSheetModal,
  BottomSheetScrollView,
} from "@gorhom/bottom-sheet";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import ArrowLeft from "lucide-react-native/dist/esm/icons/arrow-left.mjs";
import Check from "lucide-react-native/dist/esm/icons/check.mjs";
import EllipsisVertical from "lucide-react-native/dist/esm/icons/ellipsis-vertical.mjs";
import HardDrive from "lucide-react-native/dist/esm/icons/hard-drive.mjs";
import ListEnd from "lucide-react-native/dist/esm/icons/list-end.mjs";
import ListPlus from "lucide-react-native/dist/esm/icons/list-plus.mjs";
import Pause from "lucide-react-native/dist/esm/icons/pause.mjs";
import Play from "lucide-react-native/dist/esm/icons/play.mjs";
import RotateCcw from "lucide-react-native/dist/esm/icons/rotate-ccw.mjs";
import Search from "lucide-react-native/dist/esm/icons/search.mjs";
import Settings from "lucide-react-native/dist/esm/icons/settings.mjs";
import Trash from "lucide-react-native/dist/esm/icons/trash.mjs";
import X from "lucide-react-native/dist/esm/icons/x.mjs";
import { useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, TextInput } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle as SvgCircle } from "react-native-svg";
import CenteredBottomSheetModal from "@/components/CenteredBottomSheetModal";
import EmptyDisplay from "@/components/EmptyDisplay";
import FadeOutScaleDown from "@/components/FadeOutScaleDown";
import OfflineDownloadItem from "@/components/offline/OfflineDownloadItem";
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
  useSettledDownloadedTracks,
  useTotalDownloadSize,
} from "@/hooks/offline";
import { useScreenBottomPadding } from "@/hooks/useScreenBottomPadding";
import { offlineTrackToChild } from "@/services/offline/collections";
import { playTracks } from "@/services/player";
import useApp from "@/stores/app";
import useOffline, { type OfflineTrack } from "@/stores/offline";
import useQueue from "@/stores/queue";
import { childToTrack } from "@/utils/childToTrack";
import { niceBytes } from "@/utils/fileSize";
import { goBackOrHome } from "@/utils/navigation";
import { cn } from "@/utils/tailwind";
import { TOAST_DURATION } from "@/utils/toastDuration";

type FilterTab = "all" | "downloading" | "queued" | "completed" | "failed";

export default function OfflineDownloadsDetail() {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const screenBottomPadding = useScreenBottomPadding();

  // Downloads data
  const downloadedCount = useDownloadedTracksCount();
  const totalDownloadSize = useTotalDownloadSize();
  const settledTracks = useSettledDownloadedTracks();
  const downloadQueue = useOffline((s) => s.downloadQueue);
  const downloadProgress = useOffline((s) => s.downloadProgress);
  const confirmDeleteDownloads = useApp((s) => s.confirmDeleteDownloads);

  const {
    removeDownloadedTrack,
    clearAllDownloads,
    pauseAll,
    resumeAll,
    cancelAll,
    retryFailed,
    pauseTrack,
    resumeTrack,
    cancelTrack,
    isQueuePaused,
  } = useDownloadActions();

  const diskStats = useDiskStorage();
  const freeSpace = diskStats?.free ?? 0;
  const totalDisk = diskStats?.total ?? 0;

  // Active filter tab & search state
  const [selectedTab, setSelectedTab] = useState<FilterTab>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [isSearchOpen, setIsSearchOpen] = useState(false);

  // Sorted downloaded tracks (newest first)
  const sortedDownloadedTracks = useMemo(() => {
    return Object.values(settledTracks).sort((a, b) => {
      const timeA = a.downloadedAt ? new Date(a.downloadedAt).getTime() : 0;
      const timeB = b.downloadedAt ? new Date(b.downloadedAt).getTime() : 0;
      return timeB - timeA;
    });
  }, [settledTracks]);

  // Actively downloading tracks (status downloading or paused)
  const activelyDownloadingTracks = useMemo(() => {
    return downloadQueue.filter(
      (t) =>
        downloadProgress[t.id]?.status === "downloading" ||
        downloadProgress[t.id]?.status === "paused",
    );
  }, [downloadQueue, downloadProgress]);

  // Queued tracks (waiting in line)
  const queuedTracks = useMemo(() => {
    return downloadQueue.filter(
      (t) =>
        downloadProgress[t.id]?.status !== "downloading" &&
        downloadProgress[t.id]?.status !== "paused" &&
        downloadProgress[t.id]?.status !== "failed",
    );
  }, [downloadQueue, downloadProgress]);

  const failedTracks = useMemo(() => {
    return downloadQueue.filter(
      (t) => downloadProgress[t.id]?.status === "failed",
    );
  }, [downloadQueue, downloadProgress]);

  const failedProgressCount = useMemo(() => {
    return Object.values(downloadProgress).filter((p) => p.status === "failed")
      .length;
  }, [downloadProgress]);

  const totalFailedCount = Math.max(failedTracks.length, failedProgressCount);
  const queueIsPaused = isQueuePaused();

  // Overall progress metrics for active transfers
  const overallMetrics = useMemo(() => {
    const activeItems = [...activelyDownloadingTracks, ...queuedTracks];
    let totalTarget = 0;
    let totalDownloaded = 0;
    let currentSpeed = 0;

    for (const item of activeItems) {
      const p = downloadProgress[item.id];
      const tBytes =
        p?.totalBytes || (item.size && item.size > 0 ? item.size : 0);
      const dBytes =
        p?.downloadedBytes ||
        (tBytes && p?.progress ? Math.round((tBytes * p.progress) / 100) : 0);
      totalTarget += tBytes;
      totalDownloaded += dBytes;
      if (p?.speed) currentSpeed += p.speed;
    }

    const percent =
      totalTarget > 0
        ? Math.min(99, Math.round((totalDownloaded / totalTarget) * 100))
        : activeItems.length > 0
          ? 0
          : 100;

    return {
      activeCount: activeItems.length,
      downloadingCount: activelyDownloadingTracks.length,
      queuedCount: queuedTracks.length,
      totalTarget,
      totalDownloaded,
      currentSpeed,
      percent,
    };
  }, [activelyDownloadingTracks, queuedTracks, downloadProgress]);

  const tabCounts = useMemo(() => {
    return {
      all:
        activelyDownloadingTracks.length +
        queuedTracks.length +
        sortedDownloadedTracks.length +
        totalFailedCount,
      downloading: activelyDownloadingTracks.length,
      queued: queuedTracks.length,
      completed: sortedDownloadedTracks.length,
      failed: totalFailedCount,
    };
  }, [
    activelyDownloadingTracks.length,
    queuedTracks.length,
    sortedDownloadedTracks.length,
    totalFailedCount,
  ]);

  function filterBySearch<T extends { title?: string; artist?: string }>(
    items: T[],
  ): T[] {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return items;
    return items.filter(
      (it) =>
        Boolean(it.title?.toLowerCase().includes(query)) ||
        Boolean(it.artist?.toLowerCase().includes(query)),
    );
  }

  // Modals and dialogs
  const headerMenuModalRef = useRef<BottomSheetModal>(null);
  const trackActionsModalRef = useRef<BottomSheetModal>(null);
  const [selectedTrack, setSelectedTrack] = useState<OfflineTrack | null>(null);
  const [trackToDelete, setTrackToDelete] = useState<OfflineTrack | null>(null);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [isClearing, setIsClearing] = useState(false);

  // Handlers
  const handlePlayDownloadedTrack = (track: OfflineTrack) => {
    const allChildren = sortedDownloadedTracks.map(offlineTrackToChild);
    const allQueueTracks = allChildren.map(childToTrack);
    const index = sortedDownloadedTracks.findIndex((t) => t.id === track.id);
    playTracks(allQueueTracks, Math.max(0, index));
  };

  const handleOpenTrackMenu = (track: OfflineTrack) => {
    setSelectedTrack(track);
    trackActionsModalRef.current?.present();
  };

  const handlePlayNext = () => {
    if (!selectedTrack) return;
    const child = offlineTrackToChild(selectedTrack);
    useQueue.getState().enqueueNext(childToTrack(child));
    trackActionsModalRef.current?.dismiss();
    toast.show({
      placement: "top",
      duration: TOAST_DURATION.short,
      render: () => (
        <Toast action="success">
          <ToastTitle>{t("app.shared.toastSuccessTitle")}</ToastTitle>
          <ToastDescription>Playing next</ToastDescription>
        </Toast>
      ),
    });
  };

  const handleAddToQueue = () => {
    if (!selectedTrack) return;
    const child = offlineTrackToChild(selectedTrack);
    useQueue.getState().addToQueue(childToTrack(child));
    trackActionsModalRef.current?.dismiss();
    toast.show({
      placement: "top",
      duration: TOAST_DURATION.short,
      render: () => (
        <Toast action="success">
          <ToastTitle>{t("app.shared.toastSuccessTitle")}</ToastTitle>
          <ToastDescription>Added to queue</ToastDescription>
        </Toast>
      ),
    });
  };

  const handleDeleteTrack = (track: OfflineTrack) => {
    trackActionsModalRef.current?.dismiss();
    if (confirmDeleteDownloads) {
      setTrackToDelete(track);
    } else {
      executeDeleteTrack(track.id);
    }
  };

  const executeDeleteTrack = async (trackId: string) => {
    try {
      await removeDownloadedTrack(trackId);
      toast.show({
        placement: "top",
        duration: TOAST_DURATION.default,
        render: () => (
          <Toast action="success">
            <ToastTitle>{t("app.shared.toastSuccessTitle")}</ToastTitle>
            <ToastDescription>Download removed</ToastDescription>
          </Toast>
        ),
      });
    } catch {
      toast.show({
        placement: "top",
        duration: TOAST_DURATION.default,
        render: () => (
          <Toast action="error">
            <ToastTitle>{t("app.shared.toastErrorTitle")}</ToastTitle>
            <ToastDescription>Failed to remove download</ToastDescription>
          </Toast>
        ),
      });
    } finally {
      setTrackToDelete(null);
    }
  };

  const handleConfirmClearAll = async () => {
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
              {t("app.settings.offlineSettings.clearDownloadsSuccessMessage")}
            </ToastDescription>
          </Toast>
        ),
      });
    } catch {
      toast.show({
        placement: "top",
        duration: TOAST_DURATION.default,
        render: () => (
          <Toast action="error">
            <ToastTitle>{t("app.shared.toastErrorTitle")}</ToastTitle>
            <ToastDescription>
              {t("app.settings.offlineSettings.clearDownloadsErrorMessage")}
            </ToastDescription>
          </Toast>
        ),
      });
    } finally {
      setIsClearing(false);
      setShowClearConfirm(false);
    }
  };

  const showBulkActions =
    selectedTab === "downloading" ||
    (activelyDownloadingTracks.length > 0 &&
      selectedTab !== "completed" &&
      selectedTab !== "failed");

  return (
    <Box className="h-full bg-[#0A0A0C]">
      {/* Ambient Top Glow */}
      <LinearGradient
        colors={["rgba(139,92,246,0.18)", "rgba(10,10,12,0.9)", "#0A0A0C"]}
        locations={[0, 0.45, 1]}
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          height: 320,
        }}
        pointerEvents="none"
      />

      {/* Screen Header */}
      <HStack
        className="items-center justify-between px-6 pb-3"
        style={{ paddingTop: insets.top + 8 }}
      >
        <FadeOutScaleDown
          onPress={() => goBackOrHome(router)}
          className="p-1 -ml-1"
        >
          <ArrowLeft size={24} color="white" />
        </FadeOutScaleDown>
        {isSearchOpen ? (
          <HStack className="flex-1 mx-3 items-center bg-[#181126] border border-[#8B5CF6]/30 rounded-xl px-3 py-1.5">
            <Search size={16} color="#A1A1AA" />
            <TextInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Search downloads..."
              placeholderTextColor="#71717A"
              className="flex-1 ml-2 text-white text-sm py-0"
              autoFocus
            />
            {searchQuery ? (
              <FadeOutScaleDown onPress={() => setSearchQuery("")}>
                <X size={14} color="#A1A1AA" />
              </FadeOutScaleDown>
            ) : null}
          </HStack>
        ) : (
          <Heading className="text-white font-bold text-xl">Downloads</Heading>
        )}
        <HStack className="items-center gap-x-3">
          <FadeOutScaleDown
            onPress={() => {
              setIsSearchOpen((prev) => !prev);
              if (isSearchOpen) setSearchQuery("");
            }}
            className="p-1"
          >
            {isSearchOpen ? (
              <X size={20} color="white" />
            ) : (
              <Search size={20} color="white" />
            )}
          </FadeOutScaleDown>
          <FadeOutScaleDown
            onPress={() => headerMenuModalRef.current?.present()}
            className="p-1 -mr-1"
          >
            <EllipsisVertical size={22} color="white" />
          </FadeOutScaleDown>
        </HStack>
      </HStack>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingBottom: screenBottomPadding + 24,
        }}
      >
        {/* Top Summary Card */}
        <Box className="mx-6 mb-4 mt-2 p-4 rounded-2xl bg-[#13111C] border border-[#8B5CF6]/25">
          <HStack className="items-center justify-between">
            <HStack className="items-center gap-x-3.5 flex-1 min-w-0 mr-3">
              {overallMetrics.activeCount > 0 ? (
                <Box className="w-12 h-12 items-center justify-center">
                  <Svg width={48} height={48} viewBox="0 0 48 48">
                    <SvgCircle
                      cx={24}
                      cy={24}
                      r={19}
                      stroke="rgba(139,92,246,0.25)"
                      strokeWidth={4}
                      fill="transparent"
                    />
                    <SvgCircle
                      cx={24}
                      cy={24}
                      r={19}
                      stroke="#8B5CF6"
                      strokeWidth={4}
                      fill="transparent"
                      strokeDasharray={119.38}
                      strokeDashoffset={
                        119.38 * (1 - overallMetrics.percent / 100)
                      }
                      strokeLinecap="round"
                      transform="rotate(-90 24 24)"
                    />
                  </Svg>
                  <Box className="absolute inset-0 items-center justify-center">
                    <Text className="text-white font-bold text-xs">
                      {overallMetrics.percent}%
                    </Text>
                  </Box>
                </Box>
              ) : (
                <Box className="w-12 h-12 rounded-full bg-[#8B5CF6]/20 border border-[#8B5CF6]/40 items-center justify-center">
                  <Check size={22} color="#8B5CF6" strokeWidth={3} />
                </Box>
              )}
              <VStack className="flex-1 min-w-0">
                <Text
                  className="text-white font-bold text-base leading-tight"
                  numberOfLines={1}
                >
                  {overallMetrics.activeCount > 0
                    ? queueIsPaused
                      ? `Paused • ${overallMetrics.activeCount} ${overallMetrics.activeCount === 1 ? "item" : "items"}`
                      : `Downloading ${overallMetrics.activeCount} ${overallMetrics.activeCount === 1 ? "item" : "items"}`
                    : "All downloads complete"}
                </Text>
                <Text
                  className="text-zinc-400 text-xs mt-1 leading-tight"
                  numberOfLines={1}
                >
                  {overallMetrics.activeCount > 0
                    ? `${niceBytes(overallMetrics.totalDownloaded)} / ${niceBytes(overallMetrics.totalTarget || 1)}${overallMetrics.currentSpeed > 0 ? ` • ${niceBytes(overallMetrics.currentSpeed)}/s` : ""}`
                    : `${downloadedCount} songs • ${niceBytes(totalDownloadSize)}`}
                </Text>
              </VStack>
            </HStack>
            {overallMetrics.activeCount > 0 ? (
              <FadeOutScaleDown
                onPress={queueIsPaused ? resumeAll : pauseAll}
                className="w-11 h-11 rounded-full bg-white/[0.08] border border-white/[0.12] items-center justify-center active:bg-white/[0.16]"
              >
                {queueIsPaused ? (
                  <Play
                    size={16}
                    color="white"
                    fill="white"
                    className="ml-0.5"
                  />
                ) : (
                  <Pause size={16} color="white" />
                )}
              </FadeOutScaleDown>
            ) : (
              <VStack className="items-end">
                <Text className="text-white font-semibold text-sm">
                  {freeSpace > 0 ? `${niceBytes(freeSpace)} free` : "Device"}
                </Text>
                <Text className="text-zinc-400 text-xs mt-0.5">
                  {totalDisk > 0 ? `of ${niceBytes(totalDisk)}` : "Storage"}
                </Text>
              </VStack>
            )}
          </HStack>
        </Box>

        {/* Filter Tabs */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 24 }}
          className="mb-4"
        >
          <HStack className="gap-x-2.5">
            <FadeOutScaleDown
              onPress={() => setSelectedTab("all")}
              className={cn(
                "px-4 py-2 rounded-full",
                selectedTab === "all"
                  ? "bg-[#8B5CF6]"
                  : "bg-[#181126]/60 border border-[#8B5CF6]/20",
              )}
            >
              <Text
                className={cn(
                  "text-sm font-semibold",
                  selectedTab === "all" ? "text-white" : "text-zinc-400",
                )}
              >
                All ({tabCounts.all})
              </Text>
            </FadeOutScaleDown>

            <FadeOutScaleDown
              onPress={() => setSelectedTab("downloading")}
              className={cn(
                "px-4 py-2 rounded-full",
                selectedTab === "downloading"
                  ? "bg-[#8B5CF6]"
                  : "bg-[#181126]/60 border border-[#8B5CF6]/20",
              )}
            >
              <Text
                className={cn(
                  "text-sm font-semibold",
                  selectedTab === "downloading"
                    ? "text-white"
                    : "text-zinc-400",
                )}
              >
                Downloading ({tabCounts.downloading})
              </Text>
            </FadeOutScaleDown>

            <FadeOutScaleDown
              onPress={() => setSelectedTab("queued")}
              className={cn(
                "px-4 py-2 rounded-full",
                selectedTab === "queued"
                  ? "bg-[#8B5CF6]"
                  : "bg-[#181126]/60 border border-[#8B5CF6]/20",
              )}
            >
              <Text
                className={cn(
                  "text-sm font-semibold",
                  selectedTab === "queued" ? "text-white" : "text-zinc-400",
                )}
              >
                Queued ({tabCounts.queued})
              </Text>
            </FadeOutScaleDown>

            <FadeOutScaleDown
              onPress={() => setSelectedTab("completed")}
              className={cn(
                "px-4 py-2 rounded-full",
                selectedTab === "completed"
                  ? "bg-[#8B5CF6]"
                  : "bg-[#181126]/60 border border-[#8B5CF6]/20",
              )}
            >
              <Text
                className={cn(
                  "text-sm font-semibold",
                  selectedTab === "completed" ? "text-white" : "text-zinc-400",
                )}
              >
                Completed ({tabCounts.completed})
              </Text>
            </FadeOutScaleDown>

            {totalFailedCount > 0 && (
              <FadeOutScaleDown
                onPress={() => setSelectedTab("failed")}
                className={cn(
                  "px-4 py-2 rounded-full",
                  selectedTab === "failed"
                    ? "bg-[#8B5CF6]"
                    : "bg-[#181126]/60 border border-[#8B5CF6]/20",
                )}
              >
                <Text
                  className={cn(
                    "text-sm font-semibold",
                    selectedTab === "failed" ? "text-white" : "text-zinc-400",
                  )}
                >
                  Failed ({tabCounts.failed})
                </Text>
              </FadeOutScaleDown>
            )}
          </HStack>
        </ScrollView>

        {/* Bulk Actions (Pause All / Cancel All or Retry All) */}
        {showBulkActions && (
          <HStack className="px-6 mb-4 gap-x-3">
            <FadeOutScaleDown
              onPress={queueIsPaused ? resumeAll : pauseAll}
              className="flex-1 py-2.5 px-4 rounded-xl flex-row items-center justify-center gap-x-2 bg-[#201538] border border-[#8B5CF6]/30 active:bg-[#2a1b4d]"
            >
              {queueIsPaused ? (
                <Play size={15} color="#C4B5FD" fill="#C4B5FD" />
              ) : (
                <Pause size={15} color="#C4B5FD" fill="#C4B5FD" />
              )}
              <Text className="text-[#C4B5FD] font-semibold text-sm">
                {queueIsPaused ? "Resume all" : "Pause all"}
              </Text>
            </FadeOutScaleDown>

            <FadeOutScaleDown
              onPress={cancelAll}
              className="flex-1 py-2.5 px-4 rounded-xl flex-row items-center justify-center gap-x-2 bg-[#201538] border border-[#8B5CF6]/30 active:bg-[#2a1b4d]"
            >
              <X size={15} color="#C4B5FD" />
              <Text className="text-[#C4B5FD] font-semibold text-sm">
                Cancel all
              </Text>
            </FadeOutScaleDown>
          </HStack>
        )}

        {selectedTab === "failed" && totalFailedCount > 0 && (
          <HStack className="px-6 mb-4">
            <FadeOutScaleDown
              onPress={retryFailed}
              className="flex-1 py-2.5 px-4 rounded-xl flex-row items-center justify-center gap-x-2 bg-[#201538] border border-[#8B5CF6]/30 active:bg-[#2a1b4d]"
            >
              <RotateCcw size={15} color="#C4B5FD" />
              <Text className="text-[#C4B5FD] font-semibold text-sm">
                Retry failed downloads
              </Text>
            </FadeOutScaleDown>
          </HStack>
        )}

        {/* List Content */}
        <Box className="px-6">
          {/* TAB: DOWNLOADING */}
          {selectedTab === "downloading" && (
            <VStack>
              {filterBySearch(activelyDownloadingTracks).length === 0 ? (
                <VStack className="py-16 items-center justify-center">
                  <Text className="text-zinc-400 text-center font-medium">
                    {searchQuery
                      ? "No matching downloads"
                      : "No active downloads"}
                  </Text>
                </VStack>
              ) : (
                filterBySearch(activelyDownloadingTracks).map((item) => {
                  const prog = downloadProgress[item.id];
                  const isPaused = prog?.status === "paused";
                  return (
                    <OfflineDownloadItem
                      key={item.id}
                      item={item}
                      isDownloading
                      onPauseResumePress={() =>
                        isPaused ? resumeTrack(item.id) : pauseTrack(item.id)
                      }
                      onMenuPress={() => cancelTrack(item.id)}
                    />
                  );
                })
              )}
            </VStack>
          )}

          {/* TAB: QUEUED */}
          {selectedTab === "queued" && (
            <VStack>
              {filterBySearch(queuedTracks).length === 0 ? (
                <VStack className="py-16 items-center justify-center">
                  <Text className="text-zinc-400 text-center font-medium">
                    {searchQuery ? "No matching downloads" : "Queue is empty"}
                  </Text>
                </VStack>
              ) : (
                filterBySearch(queuedTracks).map((item, idx) => (
                  <OfflineDownloadItem
                    key={item.id}
                    item={item}
                    queuePosition={idx + 1}
                    onMenuPress={() => cancelTrack(item.id)}
                  />
                ))
              )}
            </VStack>
          )}

          {/* TAB: FAILED */}
          {selectedTab === "failed" && (
            <VStack>
              {filterBySearch(failedTracks).length === 0 ? (
                <VStack className="py-16 items-center justify-center">
                  <Text className="text-zinc-400 text-center font-medium">
                    {searchQuery
                      ? "No matching downloads"
                      : "No failed downloads"}
                  </Text>
                </VStack>
              ) : (
                filterBySearch(failedTracks).map((item) => (
                  <OfflineDownloadItem
                    key={item.id}
                    item={item}
                    isFailed
                    onRetryPress={retryFailed}
                    onMenuPress={() => cancelTrack(item.id)}
                  />
                ))
              )}
            </VStack>
          )}

          {/* TAB: COMPLETED */}
          {selectedTab === "completed" && (
            <VStack>
              {filterBySearch(sortedDownloadedTracks).length === 0 ? (
                <VStack className="py-16 items-center justify-center">
                  <Text className="text-zinc-400 text-center font-medium">
                    {searchQuery
                      ? "No matching downloads"
                      : "No downloaded songs yet"}
                  </Text>
                </VStack>
              ) : (
                filterBySearch(sortedDownloadedTracks).map((track) => (
                  <OfflineDownloadItem
                    key={track.id}
                    item={track}
                    onPress={() => handlePlayDownloadedTrack(track)}
                    onMenuPress={() => handleOpenTrackMenu(track)}
                  />
                ))
              )}
            </VStack>
          )}

          {/* TAB: ALL */}
          {selectedTab === "all" && (
            <VStack>
              {filterBySearch(sortedDownloadedTracks).length === 0 &&
              filterBySearch(activelyDownloadingTracks).length === 0 &&
              filterBySearch(queuedTracks).length === 0 &&
              filterBySearch(failedTracks).length === 0 ? (
                <VStack className="py-16 items-center justify-center">
                  <EmptyDisplay />
                </VStack>
              ) : (
                <>
                  {/* Downloading now */}
                  {filterBySearch(activelyDownloadingTracks).length > 0 && (
                    <VStack className="mb-4">
                      <Text className="text-white font-bold text-lg mb-2">
                        Downloading
                      </Text>
                      {filterBySearch(activelyDownloadingTracks).map((item) => {
                        const prog = downloadProgress[item.id];
                        const isPaused = prog?.status === "paused";
                        return (
                          <OfflineDownloadItem
                            key={item.id}
                            item={item}
                            isDownloading
                            onPauseResumePress={() =>
                              isPaused
                                ? resumeTrack(item.id)
                                : pauseTrack(item.id)
                            }
                            onMenuPress={() => cancelTrack(item.id)}
                          />
                        );
                      })}
                    </VStack>
                  )}

                  {/* Queued */}
                  {filterBySearch(queuedTracks).length > 0 && (
                    <VStack className="mb-4">
                      <Text className="text-white font-bold text-lg mb-2">
                        Queued
                      </Text>
                      {filterBySearch(queuedTracks).map((item, idx) => (
                        <OfflineDownloadItem
                          key={item.id}
                          item={item}
                          queuePosition={idx + 1}
                          onMenuPress={() => cancelTrack(item.id)}
                        />
                      ))}
                    </VStack>
                  )}

                  {/* Completed downloads */}
                  {filterBySearch(sortedDownloadedTracks).length > 0 && (
                    <VStack className="mb-4">
                      <Text className="text-white font-bold text-lg mb-2">
                        Completed
                      </Text>
                      {filterBySearch(sortedDownloadedTracks).map((track) => (
                        <OfflineDownloadItem
                          key={track.id}
                          item={track}
                          onPress={() => handlePlayDownloadedTrack(track)}
                          onMenuPress={() => handleOpenTrackMenu(track)}
                        />
                      ))}
                    </VStack>
                  )}

                  {/* Failed */}
                  {filterBySearch(failedTracks).length > 0 && (
                    <VStack className="mb-4">
                      <Text className="text-red-400 font-bold text-lg mb-2">
                        Failed
                      </Text>
                      {filterBySearch(failedTracks).map((item) => (
                        <OfflineDownloadItem
                          key={item.id}
                          item={item}
                          isFailed
                          onRetryPress={retryFailed}
                          onMenuPress={() => cancelTrack(item.id)}
                        />
                      ))}
                    </VStack>
                  )}
                </>
              )}
            </VStack>
          )}
        </Box>
      </ScrollView>

      {/* Header Overflow Bottom Sheet */}
      <CenteredBottomSheetModal
        ref={headerMenuModalRef}
        backgroundStyle={{
          backgroundColor: "#14131A",
          borderTopLeftRadius: 24,
          borderTopRightRadius: 24,
        }}
        handleIndicatorStyle={{
          backgroundColor: "#8B5CF6",
          width: 40,
        }}
      >
        <BottomSheetScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 32 }}
        >
          <VStack className="p-6 gap-y-4">
            <Text className="text-white font-bold text-lg mb-2">
              Downloads options
            </Text>

            {/* Option 1: Download settings */}
            <FadeOutScaleDown
              onPress={() => {
                headerMenuModalRef.current?.dismiss();
                router.navigate("/download-settings");
              }}
              className="flex-row items-center py-3"
            >
              <Settings size={22} color="#8B5CF6" />
              <Text className="text-white text-base font-medium ml-4">
                Download settings
              </Text>
            </FadeOutScaleDown>

            {/* Option 2: Downloaded storage */}
            <FadeOutScaleDown
              onPress={() => {
                headerMenuModalRef.current?.dismiss();
                router.navigate("/downloaded-storage");
              }}
              className="flex-row items-center py-3"
            >
              <HardDrive size={22} color="#8B5CF6" />
              <Text className="text-white text-base font-medium ml-4">
                Downloaded storage
              </Text>
            </FadeOutScaleDown>

            {/* Option 3: Clear all downloads */}
            <FadeOutScaleDown
              onPress={() => {
                headerMenuModalRef.current?.dismiss();
                setShowClearConfirm(true);
              }}
              className="flex-row items-center py-3"
            >
              <Trash size={22} color="#EF4444" />
              <Text className="text-red-400 text-base font-medium ml-4">
                Clear all downloads
              </Text>
            </FadeOutScaleDown>
          </VStack>
        </BottomSheetScrollView>
      </CenteredBottomSheetModal>

      {/* Track Actions Bottom Sheet */}
      <CenteredBottomSheetModal
        ref={trackActionsModalRef}
        backgroundStyle={{
          backgroundColor: "#14131A",
          borderTopLeftRadius: 24,
          borderTopRightRadius: 24,
        }}
        handleIndicatorStyle={{
          backgroundColor: "#8B5CF6",
          width: 40,
        }}
      >
        <BottomSheetScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 32 }}
        >
          <VStack className="p-6 gap-y-4">
            {selectedTrack && (
              <VStack className="pb-3 border-b border-white/10 mb-2">
                <Text
                  className="text-white font-bold text-base"
                  numberOfLines={1}
                >
                  {selectedTrack.title}
                </Text>
                <Text
                  className="text-zinc-400 text-xs mt-0.5"
                  numberOfLines={1}
                >
                  {selectedTrack.artist || selectedTrack.album || "Track"}
                </Text>
              </VStack>
            )}

            {/* Play Next */}
            <FadeOutScaleDown
              onPress={handlePlayNext}
              className="flex-row items-center py-2.5"
            >
              <ListPlus size={22} color="#8B5CF6" />
              <Text className="text-white text-base font-medium ml-4">
                Play next
              </Text>
            </FadeOutScaleDown>

            {/* Add to Queue */}
            <FadeOutScaleDown
              onPress={handleAddToQueue}
              className="flex-row items-center py-2.5"
            >
              <ListEnd size={22} color="#8B5CF6" />
              <Text className="text-white text-base font-medium ml-4">
                Add to queue
              </Text>
            </FadeOutScaleDown>

            {/* Delete Download */}
            <FadeOutScaleDown
              onPress={() => {
                if (selectedTrack) handleDeleteTrack(selectedTrack);
              }}
              className="flex-row items-center py-2.5"
            >
              <Trash size={22} color="#EF4444" />
              <Text className="text-red-400 text-base font-medium ml-4">
                Delete download
              </Text>
            </FadeOutScaleDown>
          </VStack>
        </BottomSheetScrollView>
      </CenteredBottomSheetModal>

      {/* Single Track Delete Confirmation Dialog */}
      <ConfirmActionDialog
        isOpen={trackToDelete !== null}
        onClose={() => setTrackToDelete(null)}
        title="Delete downloaded song?"
        description={`Are you sure you want to delete "${trackToDelete?.title}" from offline storage?`}
        confirmLabel="Delete"
        cancelLabel="Cancel"
        confirmVariant="danger"
        onConfirm={() => {
          if (trackToDelete) executeDeleteTrack(trackToDelete.id);
        }}
      />

      {/* Clear All Downloads Confirmation Dialog */}
      <ConfirmActionDialog
        isOpen={showClearConfirm}
        onClose={() => setShowClearConfirm(false)}
        title="Clear all downloads?"
        description={`Are you sure you want to delete all ${downloadedCount} downloaded tracks? This will free ${niceBytes(totalDownloadSize)}.`}
        confirmLabel={isClearing ? "Clearing..." : "Clear all"}
        cancelLabel="Cancel"
        confirmVariant="danger"
        onConfirm={handleConfirmClearAll}
      />
    </Box>
  );
}
