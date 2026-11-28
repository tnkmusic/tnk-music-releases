import {
  type BottomSheetModal,
  BottomSheetScrollView,
} from "@gorhom/bottom-sheet";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import Check from "lucide-react-native/dist/esm/icons/check.mjs";
import ChevronRight from "lucide-react-native/dist/esm/icons/chevron-right.mjs";
import CircleCheck from "lucide-react-native/dist/esm/icons/circle-check.mjs";
import Database from "lucide-react-native/dist/esm/icons/database.mjs";
import Disc3 from "lucide-react-native/dist/esm/icons/disc-3.mjs";
import EllipsisVertical from "lucide-react-native/dist/esm/icons/ellipsis-vertical.mjs";
import Info from "lucide-react-native/dist/esm/icons/info.mjs";
import ListEnd from "lucide-react-native/dist/esm/icons/list-end.mjs";
import ListMusic from "lucide-react-native/dist/esm/icons/list-music.mjs";
import ListPlus from "lucide-react-native/dist/esm/icons/list-plus.mjs";
import Music from "lucide-react-native/dist/esm/icons/music.mjs";
import Play from "lucide-react-native/dist/esm/icons/play.mjs";
import Search from "lucide-react-native/dist/esm/icons/search.mjs";
import SlidersHorizontal from "lucide-react-native/dist/esm/icons/sliders-horizontal.mjs";
import Trash from "lucide-react-native/dist/esm/icons/trash.mjs";
import User from "lucide-react-native/dist/esm/icons/user.mjs";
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
import Svg, {
  Defs,
  Path,
  Stop,
  LinearGradient as SvgLinearGradient,
} from "react-native-svg";
import CenteredBottomSheetModal from "@/components/CenteredBottomSheetModal";
import FadeOutScaleDown from "@/components/FadeOutScaleDown";
import ImageWithFallback from "@/components/ImageWithFallback";
import OfflineHeader from "@/components/offline/OfflineHeader";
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
  useDiskStorage,
  useDownloadActions,
  useDownloadedTracksCount,
  useOfflineAlbums,
  useSettledDownloadedTracks,
  useTotalDownloadSize,
} from "@/hooks/offline";
import { useScreenBottomPadding } from "@/hooks/useScreenBottomPadding";
import { offlineTrackToChild } from "@/services/offline/collections";
import type {
  AlbumID3,
  ArtistID3,
  Playlist,
} from "@/services/openSubsonic/types";
import { playTracks } from "@/services/player";
import useApp from "@/stores/app";
import useOffline, { type OfflineTrack } from "@/stores/offline";
import useQueue from "@/stores/queue";
import { artworkUrl } from "@/utils/artwork";
import { childToTrack } from "@/utils/childToTrack";
import { formatSeconds } from "@/utils/date";
import { niceBytes } from "@/utils/fileSize";
import { cn } from "@/utils/tailwind";
import { TOAST_DURATION } from "@/utils/toastDuration";

type CategoryFilter = "songs" | "albums" | "artists" | "playlists";
type SortOption = "recent" | "added" | "title" | "artist" | "duration";

const SORT_LABELS: Record<SortOption, string> = {
  recent: "Recently Downloaded",
  added: "Recently Added",
  title: "Title A–Z",
  artist: "Artist A–Z",
  duration: "Duration",
};

function OfflineScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const screenBottomPadding = useScreenBottomPadding();

  // Downloads data from real store
  const downloadedCount = useDownloadedTracksCount();
  const totalDownloadSize = useTotalDownloadSize();
  const settledTracks = useSettledDownloadedTracks();
  const downloadedCollections = useOffline((s) => s.downloadedCollections);
  const confirmDeleteDownloads = useApp((s) => s.confirmDeleteDownloads);

  const { removeDownloadedTrack } = useDownloadActions();

  // Disk space
  const diskStats = useDiskStorage();
  const totalDisk = diskStats?.total ?? 0;

  // Active Category & Sort
  const [activeCategory, setActiveCategory] = useState<CategoryFilter>("songs");
  const [searchQuery, setSearchQuery] = useState("");
  const [activeSort, setActiveSort] = useState<SortOption>("recent");

  // Modals
  const trackActionsModalRef = useRef<BottomSheetModal>(null);
  const trackInfoModalRef = useRef<BottomSheetModal>(null);
  const sortSheetRef = useRef<BottomSheetModal>(null);
  const [selectedTrack, setSelectedTrack] = useState<OfflineTrack | null>(null);
  const [trackToDelete, setTrackToDelete] = useState<OfflineTrack | null>(null);

  // All downloaded tracks
  const allTracks = useMemo(() => {
    return Object.values(settledTracks);
  }, [settledTracks]);

  // Derived playlists from collections
  const allPlaylists = useMemo<Playlist[]>(() => {
    return Object.values(downloadedCollections)
      .filter((c) => c.kind === "playlist")
      .map((c) => ({
        id: c.id,
        name: c.name,
        songCount: c.songCount,
        duration: 0,
        created: new Date(c.savedAt),
        changed: new Date(c.savedAt),
        coverArt: c.coverArt,
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [downloadedCollections]);

  // Derived albums from offline hook and tracks
  const hookAlbums = useOfflineAlbums();
  const allAlbums = useMemo<AlbumID3[]>(() => {
    const albumMap = new Map<string, AlbumID3>();
    if (hookAlbums) {
      for (const a of hookAlbums) {
        albumMap.set(a.id, a);
      }
    }
    for (const t of allTracks) {
      const albumKey = t.albumId || t.album;
      if (albumKey && !albumMap.has(albumKey)) {
        albumMap.set(albumKey, {
          id: t.albumId || albumKey,
          name: t.album || "Unknown Album",
          artist: t.artist || "Unknown Artist",
          coverArt: t.coverArt,
          songCount: 1,
          duration: t.duration,
          created: new Date(t.downloadedAt),
        });
      }
    }
    return Array.from(albumMap.values()).sort((a, b) =>
      a.name.localeCompare(b.name),
    );
  }, [hookAlbums, allTracks]);

  // Derived artists from tracks
  const allArtists = useMemo<ArtistID3[]>(() => {
    const artistMap = new Map<string, ArtistID3>();
    for (const t of allTracks) {
      const name = t.artist || "Unknown Artist";
      if (!artistMap.has(name)) {
        artistMap.set(name, {
          id: name,
          name: name,
          albumCount: 1,
          coverArt: t.coverArt,
        });
      }
    }
    return Array.from(artistMap.values()).sort((a, b) =>
      a.name.localeCompare(b.name),
    );
  }, [allTracks]);

  // Filtered & sorted tracks
  const filteredTracks = useMemo(() => {
    let result = allTracks;

    // Search filter across title, artist, and album
    if (searchQuery.trim().length > 0) {
      const q = searchQuery.toLowerCase().trim();
      result = result.filter(
        (t) =>
          t.title?.toLowerCase().includes(q) ||
          t.artist?.toLowerCase().includes(q) ||
          t.album?.toLowerCase().includes(q),
      );
    }

    // Sort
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

  // Recently downloaded tracks (first 10 sorted by downloadedAt descending)
  const recentlyDownloadedTracks = useMemo(() => {
    return [...allTracks]
      .sort((a, b) => {
        const timeA = a.downloadedAt ? new Date(a.downloadedAt).getTime() : 0;
        const timeB = b.downloadedAt ? new Date(b.downloadedAt).getTime() : 0;
        return timeB - timeA;
      })
      .slice(0, 10);
  }, [allTracks]);

  // Filtered albums
  const filteredAlbums = useMemo(() => {
    if (!searchQuery.trim()) return allAlbums;
    const q = searchQuery.toLowerCase().trim();
    return allAlbums.filter(
      (a) =>
        a.name.toLowerCase().includes(q) ||
        (a.artist?.toLowerCase().includes(q) ?? false),
    );
  }, [allAlbums, searchQuery]);

  // Filtered artists
  const filteredArtists = useMemo(() => {
    if (!searchQuery.trim()) return allArtists;
    const q = searchQuery.toLowerCase().trim();
    return allArtists.filter((a) => a.name.toLowerCase().includes(q));
  }, [allArtists, searchQuery]);

  // Filtered playlists
  const filteredPlaylists = useMemo(() => {
    if (!searchQuery.trim()) return allPlaylists;
    const q = searchQuery.toLowerCase().trim();
    return allPlaylists.filter((p) => p.name.toLowerCase().includes(q));
  }, [allPlaylists, searchQuery]);

  // Playback handlers
  const handlePlayTrack = (track: OfflineTrack, queueList = filteredTracks) => {
    const allChildren = queueList.map(offlineTrackToChild);
    const allQueueTracks = allChildren.map(childToTrack);
    const index = queueList.findIndex((t) => t.id === track.id);
    playTracks(allQueueTracks, Math.max(0, index));
  };

  // Track actions menu handlers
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

  // Storage calculation
  const usageRatio = totalDisk > 0 ? totalDownloadSize / totalDisk : 0;
  const usagePercent = totalDisk > 0 ? (usageRatio * 100).toFixed(1) : "0.0";

  const screenWidth = Dimensions.get("window").width;
  const albumCardWidth = (screenWidth - 48) / 2;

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
          height: 340,
        }}
        pointerEvents="none"
      />

      {/* Decorative Wave Ribbon behind introduction (matching reference) */}
      <Svg
        style={{
          position: "absolute",
          top: 30,
          right: -20,
          width: 320,
          height: 180,
        }}
        viewBox="0 0 320 180"
        pointerEvents="none"
      >
        <Defs>
          <SvgLinearGradient
            id="heroWaveGradient"
            x1="0%"
            y1="0%"
            x2="100%"
            y2="100%"
          >
            <Stop offset="0%" stopColor="#8B5CF6" stopOpacity="0.0" />
            <Stop offset="50%" stopColor="#8B5CF6" stopOpacity="0.4" />
            <Stop offset="100%" stopColor="#A78BFA" stopOpacity="0.65" />
          </SvgLinearGradient>
        </Defs>
        <Path
          d="M0 70 C 100 20, 180 130, 320 40"
          fill="none"
          stroke="url(#heroWaveGradient)"
          strokeWidth="2.5"
        />
        <Path
          d="M20 95 C 120 45, 190 150, 320 70"
          fill="none"
          stroke="url(#heroWaveGradient)"
          strokeWidth="1.2"
          strokeOpacity="0.4"
        />
      </Svg>

      {/* 1. Header — Translucent Glass Header */}
      <OfflineHeader />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingBottom: screenBottomPadding + 28,
        }}
      >
        {/* 2. Offline Library Introduction */}
        <VStack className="px-5 pt-1 pb-2">
          <Text className="text-white font-bold text-2xl tracking-tight">
            Your Offline Library
          </Text>
        </VStack>

        {/* 3. Download Statistics Cards (Side-by-Side) */}
        <HStack className="px-5 gap-x-3 mb-3.5">
          {/* Card 1: Downloaded songs (Clickable -> DownloadedSongsScreen) */}
          <FadeOutScaleDown
            onPress={() => {
              setActiveCategory("songs");
              router.push("/downloaded-songs");
            }}
            className="flex-1 rounded-2xl bg-[#13101E]/90 border border-white/[0.08] p-3.5 justify-between active:bg-[#1a1528]"
          >
            <HStack className="items-center gap-x-3">
              <Box className="w-11 h-11 rounded-xl bg-[#8B5CF6]/15 items-center justify-center">
                <Music size={22} color="#8B5CF6" />
              </Box>
              <VStack className="flex-1">
                <Text className="text-white font-bold text-2xl leading-none">
                  {downloadedCount}
                </Text>
                <Text className="text-zinc-400 text-xs mt-1 font-medium">
                  Downloaded songs
                </Text>
              </VStack>
            </HStack>
          </FadeOutScaleDown>

          {/* Card 2: Storage used */}
          <FadeOutScaleDown
            onPress={() => router.push("/downloaded-storage")}
            className="flex-1 rounded-2xl bg-[#13101E]/90 border border-white/[0.08] p-3.5"
          >
            <HStack className="items-center gap-x-3">
              <Box className="w-11 h-11 rounded-xl bg-[#8B5CF6]/15 items-center justify-center">
                <Database size={22} color="#8B5CF6" />
              </Box>
              <VStack className="flex-1">
                <Text className="text-white font-bold text-lg leading-tight">
                  {niceBytes(totalDownloadSize)}
                </Text>
                <Text className="text-zinc-400 text-xs mt-0.5">
                  Used of {totalDisk > 0 ? niceBytes(totalDisk) : "device"}
                </Text>
              </VStack>
            </HStack>

            {/* Storage Progress Bar */}
            <HStack className="items-center mt-2.5">
              <Box className="flex-1 h-1.5 rounded-full bg-white/10 mr-2 overflow-hidden">
                <Box
                  style={{
                    width: `${Math.min(100, Math.max(1, usageRatio * 100))}%`,
                  }}
                  className="h-full rounded-full bg-[#8B5CF6]"
                />
              </Box>
              <Text className="text-zinc-400 text-[11px] font-medium">
                {usagePercent}%
              </Text>
            </HStack>
          </FadeOutScaleDown>
        </HStack>

        {/* 4. Category Shortcuts — 2x2 Grid (Songs, Albums, Artists, Playlists) */}
        <VStack className="px-5 gap-y-2.5 mb-4">
          {/* Row 1: Songs & Albums */}
          <HStack className="gap-x-2.5">
            {/* Songs — Electric Purple */}
            <FadeOutScaleDown
              onPress={() => {
                setActiveCategory("songs");
                router.push("/downloaded-songs");
              }}
              className={cn(
                "flex-1 p-3 rounded-2xl flex-row items-center justify-between bg-[#13101E]/90 border",
                activeCategory === "songs"
                  ? "border-[#8B5CF6] bg-[#8B5CF6]/10"
                  : "border-[#8B5CF6]/30",
              )}
            >
              <HStack className="items-center gap-x-2.5 flex-1 mr-1">
                <Box className="w-9 h-9 rounded-xl bg-[#8B5CF6]/20 items-center justify-center">
                  <Play size={16} color="#8B5CF6" fill="#8B5CF6" />
                </Box>
                <VStack className="flex-1">
                  <Text className="text-white font-bold text-sm">Songs</Text>
                  <Text className="text-zinc-400 text-[11px] mt-0.5">
                    {allTracks.length}{" "}
                    {allTracks.length === 1 ? "track" : "tracks"}
                  </Text>
                </VStack>
              </HStack>
              <ChevronRight
                size={18}
                color={activeCategory === "songs" ? "#8B5CF6" : "#A1A1AA"}
              />
            </FadeOutScaleDown>

            {/* Albums — Blue */}
            <FadeOutScaleDown
              onPress={() => setActiveCategory("albums")}
              className={cn(
                "flex-1 p-3 rounded-2xl flex-row items-center justify-between bg-[#13101E]/90 border",
                activeCategory === "albums"
                  ? "border-[#3B82F6] bg-[#3B82F6]/10"
                  : "border-[#3B82F6]/30",
              )}
            >
              <HStack className="items-center gap-x-2.5 flex-1 mr-1">
                <Box className="w-9 h-9 rounded-xl bg-[#3B82F6]/20 items-center justify-center">
                  <Disc3 size={16} color="#3B82F6" />
                </Box>
                <VStack className="flex-1">
                  <Text className="text-white font-bold text-sm">Albums</Text>
                  <Text className="text-zinc-400 text-[11px] mt-0.5">
                    {allAlbums.length}{" "}
                    {allAlbums.length === 1 ? "album" : "albums"}
                  </Text>
                </VStack>
              </HStack>
              <ChevronRight
                size={18}
                color={activeCategory === "albums" ? "#3B82F6" : "#A1A1AA"}
              />
            </FadeOutScaleDown>
          </HStack>

          {/* Row 2: Artists & Playlists */}
          <HStack className="gap-x-2.5">
            {/* Artists — Pink */}
            <FadeOutScaleDown
              onPress={() => setActiveCategory("artists")}
              className={cn(
                "flex-1 p-3 rounded-2xl flex-row items-center justify-between bg-[#13101E]/90 border",
                activeCategory === "artists"
                  ? "border-[#EC4899] bg-[#EC4899]/10"
                  : "border-[#EC4899]/30",
              )}
            >
              <HStack className="items-center gap-x-2.5 flex-1 mr-1">
                <Box className="w-9 h-9 rounded-xl bg-[#EC4899]/20 items-center justify-center">
                  <User size={16} color="#EC4899" />
                </Box>
                <VStack className="flex-1">
                  <Text className="text-white font-bold text-sm">Artists</Text>
                  <Text className="text-zinc-400 text-[11px] mt-0.5">
                    {allArtists.length}{" "}
                    {allArtists.length === 1 ? "artist" : "artists"}
                  </Text>
                </VStack>
              </HStack>
              <ChevronRight
                size={18}
                color={activeCategory === "artists" ? "#EC4899" : "#A1A1AA"}
              />
            </FadeOutScaleDown>

            {/* Playlists — Teal */}
            <FadeOutScaleDown
              onPress={() => setActiveCategory("playlists")}
              className={cn(
                "flex-1 p-3 rounded-2xl flex-row items-center justify-between bg-[#13101E]/90 border",
                activeCategory === "playlists"
                  ? "border-[#14B8A6] bg-[#14B8A6]/10"
                  : "border-[#14B8A6]/30",
              )}
            >
              <HStack className="items-center gap-x-2.5 flex-1 mr-1">
                <Box className="w-9 h-9 rounded-xl bg-[#14B8A6]/20 items-center justify-center">
                  <ListMusic size={16} color="#14B8A6" />
                </Box>
                <VStack className="flex-1">
                  <Text className="text-white font-bold text-sm">
                    Playlists
                  </Text>
                  <Text className="text-zinc-400 text-[11px] mt-0.5">
                    {allPlaylists.length}{" "}
                    {allPlaylists.length === 1 ? "playlist" : "playlists"}
                  </Text>
                </VStack>
              </HStack>
              <ChevronRight
                size={18}
                color={activeCategory === "playlists" ? "#14B8A6" : "#A1A1AA"}
              />
            </FadeOutScaleDown>
          </HStack>
        </VStack>

        {/* 5. Offline Search Field */}
        <Box className="px-5 mb-3.5">
          <Box className="flex-row items-center bg-[#13101E]/90 border border-white/[0.08] rounded-2xl px-4 py-3">
            <Search size={18} color="#A1A1AA" />
            <TextInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Search offline music..."
              placeholderTextColor="#71717A"
              className="flex-1 ml-2.5 text-white text-sm py-0"
              selectionColor="#8B5CF6"
            />
            {searchQuery.length > 0 && (
              <Pressable
                onPress={() => setSearchQuery("")}
                hitSlop={8}
                className="p-1 rounded-full active:bg-white/[0.1]"
              >
                <X size={16} color="#A1A1AA" />
              </Pressable>
            )}
          </Box>
        </Box>

        {/* 6. Sorting and Filtering Controls */}
        <HStack className="px-5 mb-5 items-center justify-between">
          <HStack className="gap-x-2 flex-1 mr-2">
            {/* Pill 1: Recently Downloaded */}
            <FadeOutScaleDown
              onPress={() => setActiveSort("recent")}
              className={cn(
                "px-3.5 py-2 rounded-full",
                activeSort === "recent"
                  ? "bg-[#8B5CF6]"
                  : "bg-[#13101E]/80 border border-white/[0.08]",
              )}
            >
              <Text
                className={cn(
                  "text-xs font-semibold",
                  activeSort === "recent" ? "text-white" : "text-zinc-400",
                )}
              >
                Recently Downloaded
              </Text>
            </FadeOutScaleDown>

            {/* Pill 2: Recently Added */}
            <FadeOutScaleDown
              onPress={() => setActiveSort("added")}
              className={cn(
                "px-3.5 py-2 rounded-full",
                activeSort === "added"
                  ? "bg-[#8B5CF6]"
                  : "bg-[#13101E]/80 border border-white/[0.08]",
              )}
            >
              <Text
                className={cn(
                  "text-xs font-semibold",
                  activeSort === "added" ? "text-white" : "text-zinc-400",
                )}
              >
                Recently Added
              </Text>
            </FadeOutScaleDown>

            {/* Pill 3: A–Z */}
            <FadeOutScaleDown
              onPress={() => setActiveSort("title")}
              className={cn(
                "px-3.5 py-2 rounded-full",
                activeSort === "title"
                  ? "bg-[#8B5CF6]"
                  : "bg-[#13101E]/80 border border-white/[0.08]",
              )}
            >
              <Text
                className={cn(
                  "text-xs font-semibold",
                  activeSort === "title" ? "text-white" : "text-zinc-400",
                )}
              >
                A–Z
              </Text>
            </FadeOutScaleDown>
          </HStack>

          {/* Pill 4: Sort/Filter options dialog button */}
          <FadeOutScaleDown
            onPress={() => sortSheetRef.current?.present()}
            className="p-2.5 rounded-full bg-[#13101E]/80 border border-white/[0.08] items-center justify-center active:bg-white/[0.12]"
          >
            <SlidersHorizontal size={16} color="white" />
          </FadeOutScaleDown>
        </HStack>

        {/* Dynamic Category Views */}
        {activeCategory === "songs" && (
          <VStack>
            {/* 7. Recently Downloaded Section (Horizontal Carousel) */}
            {recentlyDownloadedTracks.length > 0 &&
              searchQuery.length === 0 && (
                <VStack className="mb-6">
                  <HStack className="items-center justify-between px-5 mb-3">
                    <Text className="text-white font-bold text-lg">
                      Recently downloaded
                    </Text>
                    <FadeOutScaleDown
                      onPress={() => setActiveCategory("songs")}
                      className="flex-row items-center"
                    >
                      <Text className="text-[#A78BFA] text-sm font-semibold">
                        See all
                      </Text>
                      <ChevronRight size={16} color="#A78BFA" />
                    </FadeOutScaleDown>
                  </HStack>

                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={{
                      paddingHorizontal: 20,
                      gap: 14,
                    }}
                  >
                    {recentlyDownloadedTracks.map((track) => (
                      <FadeOutScaleDown
                        key={`recent-${track.id}`}
                        onPress={() =>
                          handlePlayTrack(track, recentlyDownloadedTracks)
                        }
                        style={{ width: 132 }}
                      >
                        <Box className="relative w-[132px] h-[132px] rounded-2xl overflow-hidden bg-[#181126]">
                          <ImageWithFallback
                            source={
                              track.coverArt
                                ? { uri: artworkUrl(track.coverArt) }
                                : undefined
                            }
                            fallback={
                              <Box className="w-full h-full items-center justify-center bg-[#181126]">
                                <Music size={32} color="#8B5CF6" />
                              </Box>
                            }
                            className="w-full h-full"
                          />
                        </Box>

                        {/* Title & Three-dot menu */}
                        <HStack className="items-center justify-between mt-2">
                          <Text
                            numberOfLines={1}
                            className="flex-1 text-white font-bold text-sm mr-1 leading-tight"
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

                        {/* Artist */}
                        <Text
                          numberOfLines={1}
                          className="text-zinc-400 text-xs mt-0.5"
                        >
                          {track.artist || "Unknown Artist"}
                        </Text>
                      </FadeOutScaleDown>
                    ))}
                  </ScrollView>
                </VStack>
              )}

            {/* 8. All Downloaded Songs Section */}
            <VStack className="px-5">
              <HStack className="items-center justify-between mb-3">
                <Text className="text-white font-bold text-lg">
                  All downloaded songs
                </Text>
                <FadeOutScaleDown
                  onPress={() => router.push("/downloaded-songs")}
                  className="flex-row items-center"
                >
                  <Text className="text-[#A78BFA] text-sm font-semibold">
                    See all ›
                  </Text>
                </FadeOutScaleDown>
              </HStack>

              {filteredTracks.length > 0 ? (
                <VStack className="gap-y-1">
                  {filteredTracks.map((track) => (
                    <Pressable
                      key={track.id}
                      onPress={() => handlePlayTrack(track)}
                      className="flex-row items-center py-2.5 px-1 rounded-xl active:bg-white/[0.05]"
                    >
                      {/* Album Artwork Thumbnail */}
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
                <EmptyOfflineView
                  icon={Music}
                  title={
                    searchQuery.length > 0
                      ? "No songs found"
                      : "No downloaded songs"
                  }
                  subtitle={
                    searchQuery.length > 0
                      ? `No downloads match "${searchQuery}"`
                      : "Download your favorite songs to listen offline"
                  }
                />
              )}
            </VStack>
          </VStack>
        )}

        {/* Albums View */}
        {activeCategory === "albums" && (
          <VStack className="px-5">
            <HStack className="items-center justify-between mb-3">
              <Text className="text-white font-bold text-lg">
                Downloaded albums ({filteredAlbums.length})
              </Text>
            </HStack>

            {filteredAlbums.length > 0 ? (
              <View className="flex-row flex-wrap justify-between gap-y-4">
                {filteredAlbums.map((album) => (
                  <FadeOutScaleDown
                    key={album.id}
                    onPress={() => router.push(`/albums/${album.id}`)}
                    style={{ width: albumCardWidth }}
                    className="gap-y-1.5"
                  >
                    <ImageWithFallback
                      source={
                        album.coverArt
                          ? { uri: artworkUrl(album.coverArt) }
                          : undefined
                      }
                      fallback={
                        <Box
                          style={{
                            width: albumCardWidth,
                            height: albumCardWidth,
                          }}
                          className="rounded-2xl bg-[#181126] items-center justify-center"
                        >
                          <Disc3 size={32} color="#3B82F6" />
                        </Box>
                      }
                      style={{ width: albumCardWidth, height: albumCardWidth }}
                      className="rounded-2xl"
                    />
                    <Text
                      numberOfLines={1}
                      className="text-white font-bold text-sm leading-tight mt-1"
                    >
                      {album.name}
                    </Text>
                    <Text numberOfLines={1} className="text-zinc-400 text-xs">
                      {album.artist || "Unknown Artist"}
                    </Text>
                    {album.songCount > 0 && (
                      <Text className="text-zinc-500 text-[11px]">
                        {album.songCount}{" "}
                        {album.songCount === 1 ? "song" : "songs"}
                      </Text>
                    )}
                  </FadeOutScaleDown>
                ))}
              </View>
            ) : (
              <EmptyOfflineView
                icon={Disc3}
                title={
                  searchQuery.length > 0
                    ? "No albums found"
                    : "No downloaded albums"
                }
                subtitle={
                  searchQuery.length > 0
                    ? `No albums match "${searchQuery}"`
                    : "Download entire albums for offline playback"
                }
              />
            )}
          </VStack>
        )}

        {/* Artists View */}
        {activeCategory === "artists" && (
          <VStack className="px-5 gap-y-1">
            <HStack className="items-center justify-between mb-3">
              <Text className="text-white font-bold text-lg">
                Downloaded artists ({filteredArtists.length})
              </Text>
            </HStack>

            {filteredArtists.length > 0 ? (
              filteredArtists.map((artist) => (
                <FadeOutScaleDown
                  key={artist.id}
                  onPress={() => router.push(`/artists/${artist.id}`)}
                  className="flex-row items-center p-2 rounded-xl active:bg-white/[0.06]"
                >
                  <ImageWithFallback
                    source={
                      artist.coverArt
                        ? { uri: artworkUrl(artist.coverArt) }
                        : undefined
                    }
                    fallback={
                      <Box className="w-12 h-12 rounded-full bg-[#181126] items-center justify-center">
                        <User size={20} color="#EC4899" />
                      </Box>
                    }
                    className="w-12 h-12 rounded-full"
                  />
                  <VStack className="flex-1 ml-3.5">
                    <Text
                      numberOfLines={1}
                      className="text-white font-bold text-sm leading-tight"
                    >
                      {artist.name}
                    </Text>
                    <Text className="text-zinc-400 text-xs mt-0.5">
                      Downloaded artist
                    </Text>
                  </VStack>
                </FadeOutScaleDown>
              ))
            ) : (
              <EmptyOfflineView
                icon={User}
                title={
                  searchQuery.length > 0
                    ? "No artists found"
                    : "No downloaded artists"
                }
                subtitle={
                  searchQuery.length > 0
                    ? `No artists match "${searchQuery}"`
                    : "Artists with downloaded songs will appear here"
                }
              />
            )}
          </VStack>
        )}

        {/* Playlists View */}
        {activeCategory === "playlists" && (
          <VStack className="px-5 gap-y-1">
            <HStack className="items-center justify-between mb-3">
              <Text className="text-white font-bold text-lg">
                Downloaded playlists ({filteredPlaylists.length})
              </Text>
            </HStack>

            {filteredPlaylists.length > 0 ? (
              filteredPlaylists.map((playlist) => (
                <FadeOutScaleDown
                  key={playlist.id}
                  onPress={() => router.push(`/playlists/${playlist.id}`)}
                  className="flex-row items-center p-2 rounded-xl active:bg-white/[0.06]"
                >
                  <ImageWithFallback
                    source={
                      playlist.coverArt
                        ? { uri: artworkUrl(playlist.coverArt) }
                        : undefined
                    }
                    fallback={
                      <Box className="w-12 h-12 rounded-xl bg-[#181126] items-center justify-center">
                        <ListMusic size={20} color="#14B8A6" />
                      </Box>
                    }
                    className="w-12 h-12 rounded-xl"
                  />
                  <VStack className="flex-1 ml-3.5">
                    <Text
                      numberOfLines={1}
                      className="text-white font-bold text-sm leading-tight"
                    >
                      {playlist.name}
                    </Text>
                    <Text className="text-zinc-400 text-xs mt-0.5">
                      {playlist.songCount}{" "}
                      {playlist.songCount === 1 ? "song" : "songs"}
                    </Text>
                  </VStack>
                </FadeOutScaleDown>
              ))
            ) : (
              <EmptyOfflineView
                icon={ListMusic}
                title={
                  searchQuery.length > 0
                    ? "No playlists found"
                    : "No downloaded playlists"
                }
                subtitle={
                  searchQuery.length > 0
                    ? `No playlists match "${searchQuery}"`
                    : "Save playlists for offline listening"
                }
              />
            )}
          </VStack>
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

interface EmptyOfflineViewProps {
  icon: typeof Music;
  title: string;
  subtitle: string;
}

function EmptyOfflineView({
  icon: Icon,
  title,
  subtitle,
}: EmptyOfflineViewProps) {
  return (
    <Box className="items-center justify-center py-12 px-6">
      <Box className="w-16 h-16 rounded-full bg-[#8B5CF6]/15 border border-[#8B5CF6]/30 items-center justify-center mb-4">
        <Icon size={28} color="#8B5CF6" />
      </Box>
      <Text className="text-white font-bold text-base text-center mb-1">
        {title}
      </Text>
      <Text className="text-zinc-400 text-xs text-center max-w-xs">
        {subtitle}
      </Text>
    </Box>
  );
}

export default memo(OfflineScreen);
