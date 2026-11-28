import type { BottomSheetModal } from "@gorhom/bottom-sheet";
import { LegendList } from "@legendapp/list/react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import ArrowDown from "lucide-react-native/dist/esm/icons/arrow-down.mjs";
import AudioLines from "lucide-react-native/dist/esm/icons/audio-lines.mjs";
import Check from "lucide-react-native/dist/esm/icons/check.mjs";
import ChevronRight from "lucide-react-native/dist/esm/icons/chevron-right.mjs";
import Folder from "lucide-react-native/dist/esm/icons/folder.mjs";
import Heart from "lucide-react-native/dist/esm/icons/heart.mjs";
import LibraryBig from "lucide-react-native/dist/esm/icons/library-big.mjs";
import Plus from "lucide-react-native/dist/esm/icons/plus.mjs";
import Search from "lucide-react-native/dist/esm/icons/search.mjs";
import Users from "lucide-react-native/dist/esm/icons/users.mjs";
import { useCallback, useMemo, useRef, useState } from "react";
import { Pressable, RefreshControl, ScrollView } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import AddBottomSheet from "@/components/AddBottomSheet";
import FadeOutScaleDown from "@/components/FadeOutScaleDown";
import LibraryListItem, {
  type Favorites,
  type LibraryAllAlbums,
  type LibraryAllArtists,
  type LibraryAllTracks,
  type LibraryDownloaded,
  type LibraryFolder,
  type LibraryPodcast,
  type LibraryRadioStation,
} from "@/components/library/LibraryListItem";
import LibraryListItemSkeleton from "@/components/library/LibraryListItemSkeleton";
import { Box } from "@/components/ui/box";
import { HStack } from "@/components/ui/hstack";
import { Text } from "@/components/ui/text";
import { VStack } from "@/components/ui/vstack";
import { useArtists, useMusicFolders } from "@/hooks/backend/useBrowsing";
import { useAlbumList2, useStarred2 } from "@/hooks/backend/useLists";
import { useGetScanStatus } from "@/hooks/backend/useMediaLibraryScanning";
import { usePlaylists } from "@/hooks/backend/usePlaylists";
import {
  useDownloadedCollections,
  useDownloadedTracksCount,
  useOfflineAlbums,
  useOfflineArtists,
  useOfflineTracks,
  useTotalDownloadSize,
} from "@/hooks/offline";
import { useCapabilities } from "@/hooks/useCapabilities";
import { useIsOnline } from "@/hooks/useIsOnline";
import {
  useScopedPodcastFavorites,
  useSyncServerPodcastFavorites,
} from "@/hooks/usePodcastFavorites";
import { useSyncServerRadioFavorites } from "@/hooks/useRadioFavorites";
import { useScreenBottomPadding } from "@/hooks/useScreenBottomPadding";
import type {
  AlbumID3,
  ArtistID3,
  Playlist,
} from "@/services/openSubsonic/types";
import useAuth from "@/stores/auth";
import { useCurrentMusicFolderId } from "@/stores/musicFolders";
import usePodcasts from "@/stores/podcasts";
import { niceBytes } from "@/utils/fileSize";
import { loadingData } from "@/utils/loadingData";
import { cn } from "@/utils/tailwind";

export type LibraryCategory = "playlists" | "albums" | "artists" | "podcasts";
export type LibraryLayout = "list" | "grid";

export default function LibraryScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const screenBottomPadding = useScreenBottomPadding();

  const username = useAuth((store) => store.username);
  const musicFolderId = useCurrentMusicFolderId();
  const isOnline = useIsOnline();
  const capabilities = useCapabilities();

  // Active Category Filter
  const [activeCategory, setActiveCategory] =
    useState<LibraryCategory>("playlists");

  // Podcast capability
  const taddyPodcastsApiKey = usePodcasts((store) => store.taddyPodcastsApiKey);
  const taddyPodcastsUserId = usePodcasts((store) => store.taddyPodcastsUserId);
  const favoritePodcasts = useScopedPodcastFavorites();
  const podcastsEnabled = Boolean(taddyPodcastsApiKey && taddyPodcastsUserId);
  const showPodcasts = podcastsEnabled || capabilities.podcasts;

  useSyncServerRadioFavorites();
  useSyncServerPodcastFavorites();

  // Downloads data
  const downloadedCollections = useDownloadedCollections();
  const downloadedCount = useDownloadedTracksCount();
  const totalDownloadSize = useTotalDownloadSize();

  // Backend queries
  const {
    data: starredData,
    isRefetching: isRefetchingStarred,
    refetch: refetchStarred,
  } = useStarred2({ musicFolderId });

  const {
    data: playlistsData,
    isLoading: isLoadingPlaylists,
    isRefetching: isRefetchingPlaylists,
    refetch: refetchPlaylists,
  } = usePlaylists({});

  const {
    data: albumListData,
    isLoading: isLoadingAlbums,
    isRefetching: isRefetchingAlbums,
    refetch: refetchAlbums,
  } = useAlbumList2(
    { type: "alphabeticalByName", size: 100, musicFolderId },
    { enabled: isOnline },
  );

  const {
    data: musicFoldersData,
    isRefetching: isRefetchingFolders,
    refetch: refetchMusicFolders,
  } = useMusicFolders();

  const {
    data: artistsData,
    isLoading: isLoadingArtists,
    refetch: refetchArtists,
  } = useArtists({ musicFolderId }, { enabled: isOnline });

  const { data: scanStatusData, refetch: refetchScanStatus } =
    useGetScanStatus();

  // Offline fallback datasets
  const offlineAlbums = useOfflineAlbums(!isOnline);
  const offlineArtists = useOfflineArtists(!isOnline);
  const offlineTracks = useOfflineTracks(!isOnline);

  const offlineArtistCount = useMemo(() => {
    return (
      offlineArtists?.artists?.index?.reduce(
        (acc, idx) => acc + (idx.artist?.length || 0),
        0,
      ) || 0
    );
  }, [offlineArtists]);

  // Deriving real application counts for the 6 cards:
  const favoriteCount = starredData?.starred2?.song?.length || 0;

  const totalAlbums = useMemo(() => {
    if (!isOnline) return offlineAlbums?.length || 0;
    const fromList = albumListData?.albumList2?.album?.length || 0;
    const fromArtists =
      artistsData?.artists?.index?.reduce(
        (acc, idx) =>
          acc +
          (idx.artist?.reduce((a, art) => a + (art.albumCount || 0), 0) || 0),
        0,
      ) || 0;
    return Math.max(fromList, fromArtists, offlineAlbums?.length || 0);
  }, [albumListData, artistsData, isOnline, offlineAlbums]);

  const totalArtists = useMemo(() => {
    if (!isOnline) return offlineArtistCount;
    const count =
      artistsData?.artists?.index?.reduce(
        (acc, idx) => acc + (idx.artist?.length || 0),
        0,
      ) || 0;
    return count > 0 ? count : offlineArtistCount;
  }, [artistsData, isOnline, offlineArtistCount]);

  const totalSongs =
    scanStatusData?.scanStatus?.count ?? offlineTracks?.length ?? 0;

  const folderCount =
    musicFoldersData?.musicFolders?.musicFolder?.length ||
    scanStatusData?.scanStatus?.folderCount ||
    1;

  // Category filter items
  const categoryFilters: { id: LibraryCategory; label: string }[] =
    useMemo(() => {
      const list: { id: LibraryCategory; label: string }[] = [
        { id: "playlists", label: "Playlists" },
        { id: "albums", label: "Albums" },
        { id: "artists", label: "Artists" },
      ];
      if (showPodcasts) {
        list.push({ id: "podcasts", label: "Podcasts" });
      }
      return list;
    }, [showPodcasts]);

  // Bottom Sheet Ref for Add (+)
  const bottomSheetModalRef = useRef<BottomSheetModal>(null);
  const handlePresentModalPress = useCallback(() => {
    bottomSheetModalRef.current?.present();
  }, []);

  // Search action: opens the existing music search screen
  const handleSearchPress = useCallback(() => {
    router.navigate("/(app)/(tabs)/(search)");
  }, [router]);

  // Profile action: opens user profile or servers screen
  const handleProfilePress = useCallback(() => {
    if (username) {
      router.navigate({
        pathname: "/profile/[username]",
        params: { username },
      });
    } else {
      router.navigate("/servers");
    }
  }, [username, router]);

  const isRefreshing =
    isRefetchingPlaylists ||
    isRefetchingStarred ||
    isRefetchingFolders ||
    isRefetchingAlbums;

  const handleRefresh = useCallback(() => {
    refetchPlaylists();
    refetchStarred();
    refetchAlbums();
    refetchMusicFolders();
    refetchArtists();
    refetchScanStatus();
  }, [
    refetchPlaylists,
    refetchStarred,
    refetchAlbums,
    refetchMusicFolders,
    refetchArtists,
    refetchScanStatus,
  ]);

  // Merge offline collections
  const mergeOffline = useCallback(
    <T extends { id: string }>(
      serverItems: T[],
      kind: "playlist" | "album",
    ): T[] => {
      if (isOnline) return serverItems;
      const ids = new Set(serverItems.map((item) => item.id));
      const offlineItems = downloadedCollections
        .filter((c) => c.kind === kind && !ids.has(c.id))
        .map((c) =>
          kind === "playlist"
            ? {
                id: c.id,
                name: c.name,
                songCount: c.songCount,
                coverArt: c.coverArt,
                owner: c.owner,
                created: c.savedAt,
              }
            : {
                id: c.id,
                name: c.name,
                songCount: c.songCount,
                coverArt: c.coverArt,
                artist: c.artist,
                artistId: c.artistId,
                year: c.year,
                created: c.savedAt,
              },
        ) as unknown as T[];
      return [...serverItems, ...offlineItems];
    },
    [isOnline, downloadedCollections],
  );

  const artistsList = useMemo(() => {
    if (isOnline) {
      return (
        artistsData?.artists?.index?.flatMap((idx) => idx.artist ?? []) ?? []
      );
    }
    return (
      offlineArtists?.artists?.index?.flatMap((idx) => idx.artist ?? []) ?? []
    );
  }, [isOnline, artistsData, offlineArtists]);

  // Content items for the active category
  const dynamicItems = useMemo(() => {
    switch (activeCategory) {
      case "playlists": {
        const raw = playlistsData?.playlists?.playlist ?? [];
        return mergeOffline(raw, "playlist");
      }
      case "albums": {
        const raw = isOnline
          ? (albumListData?.albumList2?.album ?? [])
          : (offlineAlbums ?? []);
        return mergeOffline(raw, "album");
      }
      case "artists": {
        return artistsList;
      }
      case "podcasts": {
        return favoritePodcasts.map((p) => ({
          id: p.uuid,
          name: p.name,
          isPodcast: true,
          imageUrl: p.imageUrl,
          authorName: p.authorName,
          dateAdded: p.dateAdded,
          podcastSource: p.source,
          coverArt: p.coverArt,
          url: p.url,
        }));
      }
      default:
        return [];
    }
  }, [
    activeCategory,
    playlistsData,
    albumListData,
    offlineAlbums,
    artistsList,
    favoritePodcasts,
    isOnline,
    mergeOffline,
  ]);

  const isLoading =
    (activeCategory === "playlists" && isLoadingPlaylists) ||
    (activeCategory === "albums" && isLoadingAlbums) ||
    (activeCategory === "artists" && isLoadingArtists);

  const handleTabPress = (catId: LibraryCategory) => {
    if (activeCategory === catId) {
      switch (catId) {
        case "playlists":
          router.navigate("/playlists/new");
          break;
        case "albums":
          router.navigate("/(app)/(tabs)/(library)/albums");
          break;
        case "artists":
          router.navigate("/(app)/(tabs)/(library)/artists");
          break;
        case "podcasts":
          if (showPodcasts) {
            router.navigate("/(app)/(tabs)/(home)/favorite-podcasts");
          }
          break;
      }
      return;
    }
    setActiveCategory(catId);
  };

  // Header Component containing "Your Library" and the 6 cards
  const renderHeader = () => (
    <VStack className="pt-2">
      <Text className="text-white font-bold text-xl px-6 mb-3.5">
        Your Library
      </Text>

      {/* 1. All albums */}
      <FadeOutScaleDown
        onPress={() => router.navigate("/(app)/(tabs)/(library)/albums")}
        className="bg-[#13111C] border border-white/[0.06] rounded-2xl p-3.5 flex-row items-center justify-between mx-6 mb-3 active:bg-[#1A1724]"
      >
        <HStack className="items-center flex-1 mr-3">
          <Box className="w-14 h-14 rounded-2xl bg-[#201D2A] items-center justify-center mr-3.5">
            <LibraryBig size={26} color="white" />
          </Box>
          <VStack className="flex-1">
            <Text className="text-white font-semibold text-base leading-tight">
              All albums
            </Text>
            <Text className="text-zinc-400 text-xs mt-1 leading-tight">
              {totalAlbums > 0
                ? `${totalAlbums.toLocaleString()} albums`
                : "0 albums"}
            </Text>
          </VStack>
        </HStack>
        <ChevronRight size={20} color="#71717A" />
      </FadeOutScaleDown>

      {/* 2. All artists */}
      <FadeOutScaleDown
        onPress={() => router.navigate("/(app)/(tabs)/(library)/artists")}
        className="bg-[#13111C] border border-white/[0.06] rounded-2xl p-3.5 flex-row items-center justify-between mx-6 mb-3 active:bg-[#1A1724]"
      >
        <HStack className="items-center flex-1 mr-3">
          <Box className="w-14 h-14 rounded-2xl bg-[#201D2A] items-center justify-center mr-3.5">
            <Users size={26} color="white" />
          </Box>
          <VStack className="flex-1">
            <Text className="text-white font-semibold text-base leading-tight">
              All artists
            </Text>
            <Text className="text-zinc-400 text-xs mt-1 leading-tight">
              {totalArtists > 0
                ? `${totalArtists.toLocaleString()} artists`
                : "0 artists"}
            </Text>
          </VStack>
        </HStack>
        <ChevronRight size={20} color="#71717A" />
      </FadeOutScaleDown>

      {/* 3. Favorites */}
      <FadeOutScaleDown
        onPress={() => router.navigate("/(app)/(tabs)/(library)/favorites")}
        className="bg-[#13111C] border border-white/[0.06] rounded-2xl p-3.5 flex-row items-center justify-between mx-6 mb-3 active:bg-[#1A1724]"
      >
        <HStack className="items-center flex-1 mr-3">
          <Box className="w-14 h-14 rounded-2xl overflow-hidden mr-3.5 items-center justify-center">
            <LinearGradient
              colors={["#3B82F6", "#8B5CF6"]}
              style={{
                width: "100%",
                height: "100%",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Heart size={26} color="white" fill="white" />
            </LinearGradient>
          </Box>
          <VStack className="flex-1">
            <Text className="text-white font-semibold text-base leading-tight">
              Favorites
            </Text>
            <Text className="text-zinc-400 text-xs mt-1 leading-tight">
              {favoriteCount} {favoriteCount === 1 ? "song" : "songs"}
            </Text>
          </VStack>
        </HStack>
        <ChevronRight size={20} color="#71717A" />
      </FadeOutScaleDown>

      {/* 4. Downloads */}
      <FadeOutScaleDown
        onPress={() =>
          router.navigate("/(app)/(tabs)/(library)/offline-downloads")
        }
        className="bg-[#13111C] border border-white/[0.06] rounded-2xl p-3.5 flex-row items-center justify-between mx-6 mb-3 active:bg-[#1E1733] active:border-[#8B5CF6]/40"
      >
        <HStack className="items-center flex-1 mr-3">
          <Box className="w-14 h-14 rounded-2xl overflow-hidden mr-3.5 items-center justify-center">
            <LinearGradient
              colors={["#8B5CF6", "#7C3AED"]}
              style={{
                width: "100%",
                height: "100%",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <ArrowDown size={26} color="white" />
            </LinearGradient>
          </Box>
          <VStack className="flex-1">
            <Text className="text-white font-semibold text-base leading-tight">
              Downloads
            </Text>
            <Text className="text-zinc-400 text-xs mt-1 leading-tight">
              {downloadedCount} {downloadedCount === 1 ? "song" : "songs"} •{" "}
              {niceBytes(totalDownloadSize)}
            </Text>
          </VStack>
        </HStack>
        <HStack className="items-center gap-x-2">
          {downloadedCount > 0 && (
            <Box className="w-5 h-5 rounded-full bg-[#22C55E] items-center justify-center">
              <Check size={12} color="#000000" strokeWidth={3} />
            </Box>
          )}
          <ChevronRight size={20} color="#71717A" />
        </HStack>
      </FadeOutScaleDown>

      {/* 5. All tracks */}
      <FadeOutScaleDown
        onPress={() => router.navigate("/(app)/(tabs)/(library)/tracks")}
        className="bg-[#13111C] border border-white/[0.06] rounded-2xl p-3.5 flex-row items-center justify-between mx-6 mb-3 active:bg-[#1A1724]"
      >
        <HStack className="items-center flex-1 mr-3">
          <Box className="w-14 h-14 rounded-2xl bg-[#201D2A] items-center justify-center mr-3.5">
            <AudioLines size={26} color="white" />
          </Box>
          <VStack className="flex-1">
            <Text className="text-white font-semibold text-base leading-tight">
              All tracks
            </Text>
            <Text className="text-zinc-400 text-xs mt-1 leading-tight">
              {totalSongs > 0
                ? `${totalSongs.toLocaleString()} songs`
                : "0 songs"}
            </Text>
          </VStack>
        </HStack>
        <ChevronRight size={20} color="#71717A" />
      </FadeOutScaleDown>

      {/* 6. Music Library */}
      <FadeOutScaleDown
        onPress={() => router.navigate("/(app)/(tabs)/(library)/libraries")}
        className="bg-[#13111C] border border-white/[0.06] rounded-2xl p-3.5 flex-row items-center justify-between mx-6 mb-3 active:bg-[#1A1724]"
      >
        <HStack className="items-center flex-1 mr-3">
          <Box className="w-14 h-14 rounded-2xl bg-[#201D2A] items-center justify-center mr-3.5">
            <Folder size={26} color="white" />
          </Box>
          <VStack className="flex-1">
            <Text className="text-white font-semibold text-base leading-tight">
              Music Library
            </Text>
            <Text className="text-zinc-400 text-xs mt-1 leading-tight">
              {folderCount} {folderCount === 1 ? "folder" : "folders"}
            </Text>
          </VStack>
        </HStack>
        <ChevronRight size={20} color="#71717A" />
      </FadeOutScaleDown>

      {/* Category Section Header with See All Navigation */}
      <HStack className="items-center justify-between px-6 mt-5 mb-2.5">
        <Text className="text-white font-bold text-xl capitalize">
          {activeCategory}
        </Text>
        {(activeCategory === "albums" ||
          activeCategory === "artists" ||
          activeCategory === "playlists") && (
          <FadeOutScaleDown
            onPress={() => {
              if (activeCategory === "albums") {
                router.navigate("/(app)/(tabs)/(library)/albums");
              } else if (activeCategory === "artists") {
                router.navigate("/(app)/(tabs)/(library)/artists");
              } else if (activeCategory === "playlists") {
                router.navigate("/(app)/(tabs)/(home)/playlists");
              }
            }}
          >
            <HStack className="items-center gap-x-1">
              <Text className="text-[#8B5CF6] font-semibold text-sm">
                See all
              </Text>
              <ChevronRight size={14} color="#8B5CF6" />
            </HStack>
          </FadeOutScaleDown>
        )}
      </HStack>

      {dynamicItems.length === 0 && !isLoading && (
        <Box className="px-6 py-6 items-center justify-center">
          <Text className="text-zinc-400 text-sm text-center">
            {activeCategory === "playlists"
              ? "No playlists found. Tap + to create one."
              : activeCategory === "albums"
                ? "No albums found in your library."
                : activeCategory === "artists"
                  ? "No artists found in your library."
                  : "No favorite podcasts yet."}
          </Text>
        </Box>
      )}
    </VStack>
  );

  return (
    <Box className="h-full bg-[#08070B]">
      {/* Top Ambient Purple Gradient */}
      <LinearGradient
        colors={["rgba(139,92,246,0.22)", "rgba(8,7,11,0.85)", "#08070B"]}
        locations={[0, 0.45, 1]}
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          height: 280,
        }}
        pointerEvents="none"
      />

      {/* Sticky Header with Avatar, Title, Search and Plus */}
      <VStack
        style={{
          paddingTop: Math.max(insets.top, 12) + 4,
          paddingHorizontal: 16,
          paddingBottom: 8,
        }}
      >
        <Box
          style={{
            backgroundColor: "rgba(18, 14, 28, 0.58)",
            borderRadius: 24,
            borderWidth: 1,
            borderColor: "rgba(255, 255, 255, 0.08)",
            paddingHorizontal: 16,
            paddingVertical: 10,
            elevation: 4,
            shadowColor: "#000",
            shadowOffset: { width: 0, height: 4 },
            shadowOpacity: 0.25,
            shadowRadius: 10,
            marginBottom: 10,
          }}
        >
          <HStack className="items-center justify-between">
            <HStack className="items-center flex-1 mr-4">
              {/* User Avatar with Electric Purple Border */}
              <Pressable
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="User profile"
                onPress={handleProfilePress}
                className="active:opacity-75"
              >
                <Box className="w-8 h-8 rounded-full border-2 border-[#8B5CF6] items-center justify-center bg-[#1E1B2E]">
                  <Text className="text-white font-bold text-sm">
                    {username?.[0]?.toUpperCase() || "T"}
                  </Text>
                </Box>
              </Pressable>
              <Text className="text-white text-xl font-bold ml-2.5">
                Library
              </Text>
            </HStack>

            {/* Action Icons */}
            <HStack className="items-center gap-x-2">
              <Pressable
                hitSlop={12}
                accessibilityRole="button"
                accessibilityLabel="Search music"
                onPress={handleSearchPress}
                className="p-1 rounded-full items-center justify-center active:bg-white/[0.08]"
              >
                <Search size={20} color="white" />
              </Pressable>
              <Pressable
                hitSlop={12}
                accessibilityRole="button"
                accessibilityLabel="Add to library"
                onPress={handlePresentModalPress}
                className="p-1 rounded-full items-center justify-center active:bg-white/[0.08]"
              >
                <Plus size={22} color="white" />
              </Pressable>
            </HStack>
          </HStack>
        </Box>

        {/* Horizontally Scrollable Category Filter Pills */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 24, gap: 10 }}
        >
          {categoryFilters.map((cat) => {
            const isActive = activeCategory === cat.id;
            return (
              <Pressable
                key={cat.id}
                onPress={() => handleTabPress(cat.id)}
                className={cn(
                  "rounded-full px-5 py-2",
                  isActive
                    ? "bg-[#8B5CF6]"
                    : "bg-[#181524] border border-white/[0.08] active:bg-[#252038]",
                )}
              >
                <Text
                  className={cn(
                    "text-sm font-semibold",
                    isActive ? "text-white" : "text-zinc-300",
                  )}
                >
                  {cat.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </VStack>

      {/* Main Content with "Your Library" and dynamic items */}
      <LegendList
        recycleItems
        data={
          (isLoading ? loadingData(6) : dynamicItems) as Array<
            Playlist &
              AlbumID3 &
              ArtistID3 &
              Favorites &
              LibraryPodcast &
              LibraryFolder &
              LibraryRadioStation &
              LibraryAllAlbums &
              LibraryAllArtists &
              LibraryAllTracks &
              LibraryDownloaded
          >
        }
        keyExtractor={(item) => item.id}
        ListHeaderComponent={renderHeader}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={handleRefresh}
            tintColor="#8B5CF6"
            colors={["#8B5CF6"]}
          />
        }
        contentContainerStyle={{
          paddingBottom: screenBottomPadding + 28,
        }}
        renderItem={({ item }) =>
          isLoading ? (
            <Box className="px-6">
              <LibraryListItemSkeleton layout="list" />
            </Box>
          ) : (
            <Box className="px-6">
              <LibraryListItem item={item} layout="list" key={item.id} />
            </Box>
          )
        }
        showsVerticalScrollIndicator={false}
      />

      {/* Add Bottom Sheet */}
      <AddBottomSheet ref={bottomSheetModalRef} />
    </Box>
  );
}
