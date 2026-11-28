import {
  type BottomSheetModal,
  BottomSheetScrollView,
} from "@gorhom/bottom-sheet";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import ArrowLeft from "lucide-react-native/dist/esm/icons/arrow-left.mjs";
import ArrowUpDown from "lucide-react-native/dist/esm/icons/arrow-up-down.mjs";
import Check from "lucide-react-native/dist/esm/icons/check.mjs";
import CircleCheck from "lucide-react-native/dist/esm/icons/circle-check.mjs";
import EllipsisVertical from "lucide-react-native/dist/esm/icons/ellipsis-vertical.mjs";
import Info from "lucide-react-native/dist/esm/icons/info.mjs";
import LayoutGrid from "lucide-react-native/dist/esm/icons/layout-grid.mjs";
import List from "lucide-react-native/dist/esm/icons/list.mjs";
import ListEnd from "lucide-react-native/dist/esm/icons/list-end.mjs";
import ListPlus from "lucide-react-native/dist/esm/icons/list-plus.mjs";
import Music from "lucide-react-native/dist/esm/icons/music.mjs";
import Play from "lucide-react-native/dist/esm/icons/play.mjs";
import Search from "lucide-react-native/dist/esm/icons/search.mjs";
import Trash from "lucide-react-native/dist/esm/icons/trash.mjs";
import X from "lucide-react-native/dist/esm/icons/x.mjs";
import { memo, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Dimensions,
  Pressable,
  ScrollView,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import CenteredBottomSheetModal from "@/components/CenteredBottomSheetModal";
import FadeOutScaleDown from "@/components/FadeOutScaleDown";
import ImageWithFallback from "@/components/ImageWithFallback";
import ConfirmActionDialog from "@/components/settings/ConfirmActionDialog";
import { Box } from "@/components/ui/box";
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
  useDownloadActions,
  useSettledDownloadedTracks,
} from "@/hooks/offline";
import { useScreenBottomPadding } from "@/hooks/useScreenBottomPadding";
import { offlineTrackToChild } from "@/services/offline/collections";
import { playTracks } from "@/services/player";
import useApp from "@/stores/app";
import type { OfflineTrack } from "@/stores/offline";
import useQueue from "@/stores/queue";
import { artworkUrl } from "@/utils/artwork";
import { childToTrack } from "@/utils/childToTrack";
import { formatSeconds } from "@/utils/date";
import { niceBytes } from "@/utils/fileSize";
import { goBackOrHome } from "@/utils/navigation";
import { cn } from "@/utils/tailwind";
import { TOAST_DURATION } from "@/utils/toastDuration";

type SortOption = "recent" | "added" | "title" | "artist" | "duration";

const SORT_LABELS: Record<SortOption, string> = {
  recent: "Recently Downloaded",
  added: "Recently Added",
  title: "Title A–Z",
  artist: "Artist A–Z",
  duration: "Duration",
};

function DownloadedSongsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const screenBottomPadding = useScreenBottomPadding();

  const settledTracks = useSettledDownloadedTracks();
  const allTracks = useMemo(
    () => Object.values(settledTracks),
    [settledTracks],
  );
  const { removeDownloadedTrack } = useDownloadActions();
  const confirmDeleteDownloads = useApp((s) => s.confirmDeleteDownloads);

  // Search & view states
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [viewMode, setViewMode] = useState<"list" | "grid">("list");
  const [activeSort, setActiveSort] = useState<SortOption>("recent");

  // Track overflow action sheets
  const trackActionsModalRef = useRef<BottomSheetModal>(null);
  const trackInfoModalRef = useRef<BottomSheetModal>(null);
  const sortSheetRef = useRef<BottomSheetModal>(null);

  const [selectedTrack, setSelectedTrack] = useState<OfflineTrack | null>(null);
  const [trackToDelete, setTrackToDelete] = useState<OfflineTrack | null>(null);

  // Filtered & sorted tracks
  const filteredTracks = useMemo(() => {
    let result = allTracks;

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      result = result.filter(
        (t) =>
          t.title.toLowerCase().includes(q) ||
          t.artist?.toLowerCase().includes(q) ||
          t.album?.toLowerCase().includes(q),
      );
    }

    return [...result].sort((a, b) => {
      switch (activeSort) {
        case "recent": {
          const timeA = a.downloadedAt ? new Date(a.downloadedAt).getTime() : 0;
          const timeB = b.downloadedAt ? new Date(b.downloadedAt).getTime() : 0;
          return timeB - timeA;
        }
        case "added": {
          const yearA = a.year ?? 0;
          const yearB = b.year ?? 0;
          if (yearB !== yearA) return yearB - yearA;
          const timeA = a.downloadedAt ? new Date(a.downloadedAt).getTime() : 0;
          const timeB = b.downloadedAt ? new Date(b.downloadedAt).getTime() : 0;
          return timeB - timeA;
        }
        case "title":
          return (a.title || "").localeCompare(b.title || "");
        case "artist":
          return (a.artist || "").localeCompare(b.artist || "");
        case "duration":
          return (b.duration || 0) - (a.duration || 0);
        default:
          return 0;
      }
    });
  }, [allTracks, searchQuery, activeSort]);

  // Playback handlers
  const handlePlayTrack = (track: OfflineTrack) => {
    const allChildren = filteredTracks.map(offlineTrackToChild);
    const allQueueTracks = allChildren.map(childToTrack);
    const index = filteredTracks.findIndex((t) => t.id === track.id);
    playTracks(allQueueTracks, Math.max(0, index));
  };

  const handleOpenTrackMenu = (track: OfflineTrack) => {
    setSelectedTrack(track);
    trackActionsModalRef.current?.present();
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

  const handleShowInfo = () => {
    trackActionsModalRef.current?.dismiss();
    setTimeout(() => {
      trackInfoModalRef.current?.present();
    }, 150);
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

  const screenWidth = Dimensions.get("window").width;
  const gridItemWidth = (screenWidth - 48) / 2;

  return (
    <Box className="flex-1 bg-[#08080B]">
      {/* Top Ambient Purple Glow */}
      <LinearGradient
        colors={["rgba(139,92,246,0.22)", "rgba(8,8,11,0.92)", "#08080B"]}
        locations={[0, 0.45, 1]}
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          height: 300,
        }}
        pointerEvents="none"
      />

      {/* Top Header */}
      <Box
        style={{ paddingTop: insets.top + 6 }}
        className="px-4 pb-3 border-b border-white/[0.06] bg-[#0F0B18]/60"
      >
        <HStack className="items-center justify-between">
          {/* Back button & Title */}
          <HStack className="items-center gap-x-3 flex-1">
            <FadeOutScaleDown
              onPress={() => goBackOrHome(router)}
              className="p-1 -ml-1 rounded-full active:bg-white/10"
            >
              <ArrowLeft size={22} color="white" />
            </FadeOutScaleDown>
            <Text
              numberOfLines={1}
              className="text-white font-bold text-xl tracking-tight flex-1"
            >
              Downloaded Songs
            </Text>
          </HStack>

          {/* Right Action Icons: Search toggle & Overflow Menu */}
          <HStack className="items-center gap-x-1.5">
            <FadeOutScaleDown
              onPress={() => setIsSearchOpen((prev) => !prev)}
              className={cn(
                "w-9 h-9 rounded-full items-center justify-center active:bg-white/10",
                isSearchOpen ? "bg-[#8B5CF6]/20" : "bg-transparent",
              )}
            >
              <Search size={20} color={isSearchOpen ? "#A78BFA" : "white"} />
            </FadeOutScaleDown>

            <FadeOutScaleDown
              onPress={() => sortSheetRef.current?.present()}
              className="w-9 h-9 rounded-full items-center justify-center active:bg-white/10"
            >
              <EllipsisVertical size={20} color="white" />
            </FadeOutScaleDown>
          </HStack>
        </HStack>

        {/* Expandable Search Input Bar */}
        {isSearchOpen && (
          <Box className="mt-2.5 flex-row items-center bg-[#171226] border border-white/[0.12] rounded-xl px-3 py-2">
            <Search size={16} color="#A1A1AA" />
            <TextInput
              autoFocus
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Search downloaded songs..."
              placeholderTextColor="#71717A"
              className="flex-1 ml-2 text-white text-sm py-0"
              selectionColor="#8B5CF6"
            />
            {searchQuery.length > 0 && (
              <Pressable
                onPress={() => setSearchQuery("")}
                hitSlop={8}
                className="p-1 rounded-full active:bg-white/10"
              >
                <X size={15} color="#A1A1AA" />
              </Pressable>
            )}
          </Box>
        )}
      </Box>

      {/* Subheader: Track count & Sort/View toggles */}
      <HStack className="px-5 pt-3 pb-2 items-center justify-between">
        <Text className="text-zinc-400 text-sm font-medium">
          {filteredTracks.length}{" "}
          {filteredTracks.length === 1 ? "song" : "songs"}
        </Text>

        <HStack className="items-center gap-x-3">
          {/* Sort button */}
          <FadeOutScaleDown
            onPress={() => sortSheetRef.current?.present()}
            className="flex-row items-center gap-x-1.5 py-1 px-2 rounded-lg active:bg-white/10"
          >
            <ArrowUpDown size={14} color="white" />
            <Text className="text-white text-xs font-semibold">Sort</Text>
          </FadeOutScaleDown>

          {/* View mode toggle: List vs Grid */}
          <FadeOutScaleDown
            onPress={() =>
              setViewMode((prev) => (prev === "list" ? "grid" : "list"))
            }
            className="p-1 rounded-lg active:bg-white/10"
          >
            {viewMode === "list" ? (
              <LayoutGrid size={18} color="white" />
            ) : (
              <List size={18} color="white" />
            )}
          </FadeOutScaleDown>
        </HStack>
      </HStack>

      {/* Songs Scroll View */}
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingHorizontal: 20,
          paddingTop: 4,
          paddingBottom: screenBottomPadding + 28,
        }}
      >
        {filteredTracks.length > 0 ? (
          viewMode === "list" ? (
            /* List Mode */
            <VStack className="gap-y-1">
              {filteredTracks.map((track) => (
                <Pressable
                  key={track.id}
                  onPress={() => handlePlayTrack(track)}
                  className="flex-row items-center py-2.5 px-1 rounded-xl active:bg-white/[0.05]"
                >
                  {/* Artwork with subtle purple checkmark badge */}
                  <Box className="relative">
                    <ImageWithFallback
                      source={
                        track.coverArt
                          ? { uri: artworkUrl(track.coverArt) }
                          : undefined
                      }
                      fallback={
                        <Box className="w-[52px] h-[52px] rounded-xl bg-[#181126] items-center justify-center">
                          <Music size={22} color="#8B5CF6" />
                        </Box>
                      }
                      className="w-[52px] h-[52px] rounded-xl"
                    />
                  </Box>

                  {/* Track Info */}
                  <VStack className="flex-1 ml-3.5 mr-2">
                    <Text
                      numberOfLines={1}
                      className="text-white font-bold text-sm leading-tight"
                    >
                      {track.title}
                    </Text>
                    <Text
                      numberOfLines={1}
                      className="text-zinc-400 text-xs mt-0.5"
                    >
                      {track.artist || "Unknown Artist"}
                    </Text>

                    {/* Meta row: Checkmark • Duration • File Size */}
                    <HStack className="items-center mt-1 gap-x-1.5">
                      <CircleCheck size={13} color="#8B5CF6" />
                      <Text className="text-zinc-400 text-xs">
                        {formatSeconds(track.duration)}
                      </Text>
                      <Text className="text-zinc-500 text-xs">•</Text>
                      <Text className="text-zinc-400 text-xs">
                        {niceBytes(track.size)}
                      </Text>
                    </HStack>
                  </VStack>

                  {/* Three-dot overflow menu */}
                  <FadeOutScaleDown
                    onPress={() => handleOpenTrackMenu(track)}
                    className="p-2 -mr-1"
                  >
                    <EllipsisVertical size={18} color="#A1A1AA" />
                  </FadeOutScaleDown>
                </Pressable>
              ))}
            </VStack>
          ) : (
            /* Grid Mode */
            <View className="flex-row flex-wrap justify-between gap-y-4">
              {filteredTracks.map((track) => (
                <FadeOutScaleDown
                  key={track.id}
                  onPress={() => handlePlayTrack(track)}
                  style={{ width: gridItemWidth }}
                  className="gap-y-1.5 bg-[#13101E]/80 border border-white/[0.08] p-2.5 rounded-2xl"
                >
                  <Box className="relative">
                    <ImageWithFallback
                      source={
                        track.coverArt
                          ? { uri: artworkUrl(track.coverArt) }
                          : undefined
                      }
                      fallback={
                        <Box
                          style={{
                            width: gridItemWidth - 20,
                            height: gridItemWidth - 20,
                          }}
                          className="rounded-xl bg-[#181126] items-center justify-center"
                        >
                          <Music size={28} color="#8B5CF6" />
                        </Box>
                      }
                      style={{
                        width: gridItemWidth - 20,
                        height: gridItemWidth - 20,
                      }}
                      className="rounded-xl"
                    />
                  </Box>

                  <HStack className="items-center justify-between mt-1">
                    <Text
                      numberOfLines={1}
                      className="text-white font-bold text-xs flex-1 mr-1 leading-tight"
                    >
                      {track.title}
                    </Text>
                    <FadeOutScaleDown
                      onPress={() => handleOpenTrackMenu(track)}
                      className="p-0.5"
                    >
                      <EllipsisVertical size={16} color="#A1A1AA" />
                    </FadeOutScaleDown>
                  </HStack>

                  <Text numberOfLines={1} className="text-zinc-400 text-[11px]">
                    {track.artist || "Unknown Artist"}
                  </Text>

                  <HStack className="items-center gap-x-1">
                    <CircleCheck size={11} color="#8B5CF6" />
                    <Text className="text-zinc-400 text-[10px]">
                      {formatSeconds(track.duration)} • {niceBytes(track.size)}
                    </Text>
                  </HStack>
                </FadeOutScaleDown>
              ))}
            </View>
          )
        ) : (
          /* Empty state */
          <Box className="items-center justify-center py-16 px-6">
            <Box className="w-16 h-16 rounded-full bg-[#8B5CF6]/15 border border-[#8B5CF6]/30 items-center justify-center mb-4">
              <Music size={28} color="#8B5CF6" />
            </Box>
            <Text className="text-white font-bold text-base text-center mb-1">
              {searchQuery.length > 0
                ? "No songs found"
                : "No downloaded songs"}
            </Text>
            <Text className="text-zinc-400 text-xs text-center max-w-xs">
              {searchQuery.length > 0
                ? `No downloads match "${searchQuery}"`
                : "Songs you download will appear here for offline playback"}
            </Text>
          </Box>
        )}
      </ScrollView>

      {/* Track Actions Overflow Bottom Sheet (Dark Purple Glass - Panel 3) */}
      <CenteredBottomSheetModal
        ref={trackActionsModalRef}
        snapPoints={["44%"]}
        enableDynamicSizing={false}
        backgroundStyle={{
          backgroundColor: "#17121F",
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
        <BottomSheetScrollView contentContainerStyle={{ padding: 22 }}>
          {selectedTrack && (
            <VStack className="gap-y-1">
              {/* Header: Track Artwork, Title, Artist, Status line */}
              <HStack className="items-center pb-3 mb-1 border-b border-white/[0.08]">
                <ImageWithFallback
                  source={
                    selectedTrack.coverArt
                      ? { uri: artworkUrl(selectedTrack.coverArt) }
                      : undefined
                  }
                  fallback={
                    <Box className="w-12 h-12 rounded-xl bg-[#231A33] items-center justify-center">
                      <Music size={22} color="#8B5CF6" />
                    </Box>
                  }
                  className="w-12 h-12 rounded-xl"
                />
                <VStack className="flex-1 ml-3 mr-1">
                  <Text
                    numberOfLines={1}
                    className="text-white font-bold text-base leading-tight"
                  >
                    {selectedTrack.title}
                  </Text>
                  <Text
                    numberOfLines={1}
                    className="text-zinc-400 text-xs mt-0.5"
                  >
                    {selectedTrack.artist || "Unknown Artist"}
                  </Text>
                  <HStack className="items-center mt-1 gap-x-1.5">
                    <Box className="w-4 h-4 rounded-full bg-[#8B5CF6] items-center justify-center">
                      <Check size={10} color="white" strokeWidth={3} />
                    </Box>
                    <Text className="text-zinc-300 text-xs font-medium">
                      {formatSeconds(selectedTrack.duration)} •{" "}
                      {niceBytes(selectedTrack.size)}
                    </Text>
                  </HStack>
                </VStack>
              </HStack>

              {/* 1. Play */}
              <FadeOutScaleDown
                onPress={() => {
                  trackActionsModalRef.current?.dismiss();
                  if (selectedTrack) handlePlayTrack(selectedTrack);
                }}
                className="py-3 flex-row items-center gap-x-3.5 active:opacity-75"
              >
                <Play size={20} color="#A78BFA" />
                <Text className="text-white font-medium text-[15px]">Play</Text>
              </FadeOutScaleDown>

              {/* 2. Add to queue */}
              <FadeOutScaleDown
                onPress={handleAddToQueue}
                className="py-3 flex-row items-center gap-x-3.5 active:opacity-75"
              >
                <ListEnd size={20} color="#A78BFA" />
                <Text className="text-white font-medium text-[15px]">
                  Add to queue
                </Text>
              </FadeOutScaleDown>

              {/* 3. Add to playlist */}
              <FadeOutScaleDown
                onPress={() => {
                  trackActionsModalRef.current?.dismiss();
                  if (selectedTrack) {
                    router.navigate({
                      pathname: "/playlists/add-to-playlist",
                      params: { ids: [selectedTrack.id] },
                    });
                  }
                }}
                className="py-3 flex-row items-center gap-x-3.5 active:opacity-75"
              >
                <ListPlus size={20} color="#A78BFA" />
                <Text className="text-white font-medium text-[15px]">
                  Add to playlist
                </Text>
              </FadeOutScaleDown>

              {/* 4. Track information */}
              <FadeOutScaleDown
                onPress={handleShowInfo}
                className="py-3 flex-row items-center gap-x-3.5 active:opacity-75"
              >
                <Info size={20} color="#A78BFA" />
                <Text className="text-white font-medium text-[15px]">
                  Track information
                </Text>
              </FadeOutScaleDown>

              {/* Subtle divider */}
              <Box className="my-1 border-t border-white/[0.08]" />

              {/* 5. Remove download */}
              <FadeOutScaleDown
                onPress={() =>
                  selectedTrack && handleDeleteTrack(selectedTrack)
                }
                className="py-3 flex-row items-center gap-x-3.5 active:opacity-75"
              >
                <Trash size={20} color="#EF4444" />
                <Text className="text-[#EF4444] font-medium text-[15px]">
                  Remove download ({niceBytes(selectedTrack.size)})
                </Text>
              </FadeOutScaleDown>
            </VStack>
          )}
        </BottomSheetScrollView>
      </CenteredBottomSheetModal>

      {/* Track Information Bottom Sheet */}
      <CenteredBottomSheetModal
        ref={trackInfoModalRef}
        snapPoints={["44%"]}
        enableDynamicSizing={false}
        backgroundStyle={{
          backgroundColor: "#17121F",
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
        <BottomSheetScrollView contentContainerStyle={{ padding: 24 }}>
          {selectedTrack && (
            <VStack className="gap-y-3">
              <Text className="text-white font-bold text-lg mb-2">
                Track details
              </Text>
              <InfoRow label="Title" value={selectedTrack.title} />
              <InfoRow
                label="Artist"
                value={selectedTrack.artist || "Unknown Artist"}
              />
              <InfoRow
                label="Album"
                value={selectedTrack.album || "Unknown Album"}
              />
              <InfoRow
                label="Duration"
                value={formatSeconds(selectedTrack.duration)}
              />
              <InfoRow
                label="File size"
                value={niceBytes(selectedTrack.size)}
              />
              <InfoRow
                label="Format"
                value={selectedTrack.fileSuffix?.toUpperCase() || "MP3"}
              />
              <InfoRow
                label="Downloaded"
                value={
                  selectedTrack.downloadedAt
                    ? new Date(selectedTrack.downloadedAt).toLocaleDateString()
                    : "Unknown"
                }
              />
            </VStack>
          )}
        </BottomSheetScrollView>
      </CenteredBottomSheetModal>

      {/* Sort Sheet */}
      <CenteredBottomSheetModal
        ref={sortSheetRef}
        snapPoints={["40%"]}
        enableDynamicSizing={false}
        backgroundStyle={{
          backgroundColor: "#17121F",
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
        <BottomSheetScrollView contentContainerStyle={{ padding: 24 }}>
          <Text className="text-white font-bold text-lg mb-4">
            Sort songs by
          </Text>
          <VStack className="gap-y-2">
            {(Object.keys(SORT_LABELS) as SortOption[]).map((key) => {
              const isSelected = activeSort === key;
              return (
                <FadeOutScaleDown
                  key={key}
                  onPress={() => {
                    setActiveSort(key);
                    sortSheetRef.current?.dismiss();
                  }}
                  className="py-3 px-4 rounded-xl flex-row items-center justify-between bg-white/[0.04] active:bg-white/[0.08]"
                >
                  <Text
                    className={cn(
                      "text-sm font-semibold",
                      isSelected ? "text-[#8B5CF6]" : "text-white",
                    )}
                  >
                    {SORT_LABELS[key]}
                  </Text>
                  {isSelected && <Check size={18} color="#8B5CF6" />}
                </FadeOutScaleDown>
              );
            })}
          </VStack>
        </BottomSheetScrollView>
      </CenteredBottomSheetModal>

      {/* Confirm Track Delete Dialog */}
      <ConfirmActionDialog
        isOpen={Boolean(trackToDelete)}
        title="Remove download"
        description={`Remove "${trackToDelete?.title}" from your offline downloads?`}
        confirmLabel="Remove"
        confirmVariant="danger"
        cancelLabel="Cancel"
        onConfirm={() => {
          if (trackToDelete) executeDeleteTrack(trackToDelete.id);
        }}
        onClose={() => setTrackToDelete(null)}
      />
    </Box>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <HStack className="items-center justify-between py-1.5 border-b border-white/[0.04]">
      <Text className="text-zinc-400 text-xs">{label}</Text>
      <Text
        numberOfLines={1}
        className="text-white font-medium text-xs max-w-[200px]"
      >
        {value}
      </Text>
    </HStack>
  );
}

export default memo(DownloadedSongsScreen);
