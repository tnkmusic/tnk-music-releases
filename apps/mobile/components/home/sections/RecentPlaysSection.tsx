import type { Href } from "expo-router";
import { memo, useMemo } from "react";
import HomeShortcut, {
  type QuickAccessItem,
} from "@/components/home/HomeShortcut";
import { Box } from "@/components/ui/box";
import { HStack } from "@/components/ui/hstack";
import { Text } from "@/components/ui/text";
import { VStack } from "@/components/ui/vstack";
import { useAlbumList2, useStarred2 } from "@/hooks/backend/useLists";
import { usePlaylists } from "@/hooks/backend/usePlaylists";
import { useAuthBase } from "@/stores/auth";
import { useCurrentMusicFolderId } from "@/stores/musicFolders";
import useRecentPlays, { type RecentPlay } from "@/stores/recentPlays";

function hrefForRecentPlay(item: RecentPlay): Href {
  if (item.type === "artist") {
    return `/artists/${item.id}`;
  }
  if (item.type === "album") {
    return `/albums/${item.id}`;
  }
  if (item.type === "playlist") {
    return `/playlists/${item.id}`;
  }
  if (item.type === "favorites") {
    return "/favorites";
  }
  if (item.type === "internetRadioStation") {
    return {
      pathname: "/internet-radio-stations/[id]",
      params: {
        id: item.id,
        homePageUrl: item.homePageUrl,
        streamUrl: item.streamUrl,
        name: item.title,
        imageUrl: item.coverArt,
      },
    };
  }
  return "/(app)/(tabs)/(home)";
}

const PRESET_FALLBACKS: QuickAccessItem[] = [
  {
    id: "preset-cinematic",
    title: "Cinematic Hits",
    subtitle: "Playlist",
    href: "/(app)/(tabs)/(home)",
  },
  {
    id: "preset-roadtrip",
    title: "Road Trip Mix",
    subtitle: "Playlist",
    href: "/(app)/(tabs)/(home)",
  },
  {
    id: "preset-romantic",
    title: "Romantic Vibes",
    subtitle: "Playlist",
    href: "/(app)/(tabs)/(home)",
  },
  {
    id: "preset-mood",
    title: "Mood Booster",
    subtitle: "Playlist",
    href: "/(app)/(tabs)/(home)",
  },
  {
    id: "preset-rock",
    title: "Rock Essentials",
    subtitle: "Playlist",
    href: "/(app)/(tabs)/(home)",
  },
];

export function getTimeGreeting(date: Date = new Date()): string {
  const hour = date.getHours();
  if (hour >= 5 && hour < 12) {
    return "Good morning";
  }
  if (hour >= 12 && hour < 17) {
    return "Good afternoon";
  }
  if (hour >= 17 && hour < 21) {
    return "Good evening";
  }
  return "Good night";
}

function RecentPlaysSection() {
  const rawUsername = useAuthBase((store) => store.username);
  const username = rawUsername?.trim() || "";
  const timeGreeting = getTimeGreeting();
  const avatarInitial = username ? username.charAt(0).toUpperCase() : "T";
  const recentPlays = useRecentPlays((store) => store.recentPlays);
  const musicFolderId = useCurrentMusicFolderId();

  const { data: playlistsData } = usePlaylists({});
  const { data: frequentAlbumsData } = useAlbumList2({
    type: "frequent",
    size: 6,
    musicFolderId,
  });
  const { data: recentAlbumsData } = useAlbumList2({
    type: "recent",
    size: 6,
    musicFolderId,
  });
  const { data: starredData } = useStarred2({ musicFolderId });

  const items = useMemo<QuickAccessItem[]>(() => {
    const list: QuickAccessItem[] = [];
    const seen = new Set<string>();

    // 1. Slot 0 is ALWAYS Favorites
    const songCount = starredData?.starred2?.song?.length ?? 0;
    list.push({
      id: "favorites",
      title: "Favorites",
      subtitle:
        songCount > 0
          ? `${songCount} ${songCount === 1 ? "song" : "songs"}`
          : "Your liked songs",
      type: "favorites",
      href: "/favorites",
    });
    seen.add("favorites");

    // 2. Add real items from recentPlays
    for (const r of recentPlays) {
      if (list.length >= 6) break;
      if (seen.has(r.id)) continue;
      seen.add(r.id);
      list.push({
        id: r.id,
        title: r.title,
        subtitle:
          r.type === "artist"
            ? "Artist"
            : r.type === "playlist"
              ? "Playlist"
              : "Album",
        coverArt: r.coverArt,
        type: r.type,
        href: hrefForRecentPlay(r),
      });
    }

    // 3. Supplement from playlists
    const playlists = playlistsData?.playlists?.playlist ?? [];
    for (const p of playlists) {
      if (list.length >= 6) break;
      if (seen.has(p.id)) continue;
      seen.add(p.id);
      list.push({
        id: p.id,
        title: p.name,
        subtitle: "Playlist",
        coverArt: p.coverArt,
        type: "playlist",
        href: `/playlists/${p.id}`,
      });
    }

    // 4. Supplement from frequent / recent albums
    const albums = [
      ...(frequentAlbumsData?.albumList2?.album ?? []),
      ...(recentAlbumsData?.albumList2?.album ?? []),
    ];
    for (const a of albums) {
      if (list.length >= 6) break;
      if (seen.has(a.id)) continue;
      seen.add(a.id);
      list.push({
        id: a.id,
        title: a.name,
        subtitle: "Album",
        coverArt: a.coverArt,
        type: "album",
        href: `/albums/${a.id}`,
      });
    }

    // 5. If fewer than 6, pad with reference presets
    for (const preset of PRESET_FALLBACKS) {
      if (list.length >= 6) break;
      list.push(preset);
    }

    return list.slice(0, 6);
  }, [
    recentPlays,
    playlistsData?.playlists?.playlist,
    frequentAlbumsData?.albumList2?.album,
    recentAlbumsData?.albumList2?.album,
    starredData?.starred2?.song,
  ]);

  const rows = useMemo(() => {
    const out: [QuickAccessItem, QuickAccessItem?][] = [];
    for (let i = 0; i < items.length; i += 2) {
      out.push([items[i], items[i + 1]]);
    }
    return out;
  }, [items]);

  return (
    <Box className="px-5 mb-6 mt-1">
      {/* Personalized 2-Line Greeting Card with Initial Avatar */}
      <Box
        style={{
          backgroundColor: "rgba(18, 14, 28, 0.58)",
          borderRadius: 20,
          borderWidth: 1,
          borderColor: "rgba(255, 255, 255, 0.08)",
          paddingHorizontal: 16,
          paddingVertical: 12,
          marginBottom: 16,
        }}
        testID="home-personalized-greeting-card"
      >
        <HStack className="items-center" style={{ gap: 14 }}>
          {/* Circular Initial Avatar */}
          <Box
            style={{
              width: 44,
              height: 44,
              borderRadius: 22,
              backgroundColor: "#7C3AED",
              alignItems: "center",
              justifyContent: "center",
            }}
            testID="home-greeting-avatar"
            accessibilityRole="image"
            accessibilityLabel={`User avatar: ${avatarInitial}`}
          >
            <Text
              style={{
                color: "#F4F4F5",
                fontSize: 19,
                fontWeight: "700",
              }}
              testID="home-greeting-avatar-initial"
            >
              {avatarInitial}
            </Text>
          </Box>

          {/* Exactly 2-Line Greeting: Time Greeting + Raw Username */}
          <VStack style={{ justifyContent: "center", gap: 1 }}>
            <Text
              style={{
                color: "#FFFFFF",
                fontSize: 15,
                fontWeight: "700",
                letterSpacing: -0.2,
              }}
              numberOfLines={1}
              testID="home-greeting-line-1"
            >
              {username ? `${timeGreeting},` : timeGreeting}
            </Text>
            {username ? (
              <Text
                style={{
                  color: "#A78BFA",
                  fontSize: 18,
                  fontWeight: "700",
                  letterSpacing: -0.3,
                }}
                numberOfLines={1}
                testID="home-greeting-line-2"
              >
                {username}
              </Text>
            ) : null}
          </VStack>
        </HStack>
      </Box>
      <VStack className="gap-y-2">
        {rows.map(([a, b]) => (
          <HStack
            key={`quick-row-${a.id}-${b?.id ?? "end"}`}
            className="gap-x-2.5"
          >
            <HomeShortcut recentPlay={a} />
            {b ? <HomeShortcut recentPlay={b} /> : <Box className="flex-1" />}
          </HStack>
        ))}
      </VStack>
    </Box>
  );
}

export default memo(RecentPlaysSection);
