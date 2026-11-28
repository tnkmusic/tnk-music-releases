import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import Heart from "lucide-react-native/dist/esm/icons/heart.mjs";
import { memo } from "react";
import { useTranslation } from "react-i18next";
import AlbumListItem from "@/components/albums/AlbumListItem";
import FadeOutScaleDown from "@/components/FadeOutScaleDown";
import { useSectionEnabled } from "@/components/home/enabledSections";
import HomeSection from "@/components/home/sections/HomeSection";
import SongCard from "@/components/home/sections/SongCard";
import { ALBUM_CAROUSEL_SKELETON } from "@/components/home/sections/skeletons";
import { Box } from "@/components/ui/box";
import { Text } from "@/components/ui/text";
import { useStarred2 } from "@/hooks/backend/useLists";
import { useCurrentMusicFolderId } from "@/stores/musicFolders";

interface StarredSectionProps {
  sectionIndex: number;
}

function StarredSection({ sectionIndex }: StarredSectionProps) {
  const router = useRouter();
  const enabled = useSectionEnabled(sectionIndex);
  const { t } = useTranslation();
  const musicFolderId = useCurrentMusicFolderId();
  const { data, isLoading, error } = useStarred2(
    { musicFolderId },
    { enabled },
  );
  const albums = data?.starred2?.album?.slice(0, 12);
  const songs = data?.starred2?.song?.slice(0, 12);
  const hasItems = !!(albums?.length || songs?.length);

  const customEmpty = (
    <Box className="mx-5 my-2 p-6 rounded-2xl bg-[#141318] border border-white/[0.06] items-center">
      <Box className="w-16 h-16 rounded-full bg-purple-950/40 border border-purple-500/30 items-center justify-center mb-3">
        <Heart size={28} color="#8B5CF6" />
      </Box>
      <Text className="text-white font-bold text-base text-center">
        No favorite songs yet
      </Text>
      <Text className="text-zinc-400 text-xs text-center mt-1 mb-4">
        Tap the ♡ on any song to add it to Favorites
      </Text>
      <FadeOutScaleDown
        onPress={() => router.navigate("/(app)/(tabs)/(search)")}
        className="rounded-full overflow-hidden"
      >
        <LinearGradient
          colors={["#8B5CF6", "#7C3AED"]}
          className="px-6 py-2.5 rounded-full items-center justify-center"
        >
          <Text className="text-white font-semibold text-sm">Browse music</Text>
        </LinearGradient>
      </FadeOutScaleDown>
    </Box>
  );

  return (
    <HomeSection
      title={t("app.home.starred")}
      seeAllHref="/favorites"
      isLoading={!enabled || isLoading}
      error={error}
      isEmpty={!hasItems}
      customEmpty={customEmpty}
      skeleton={ALBUM_CAROUSEL_SKELETON}
    >
      {albums && albums.length > 0
        ? albums.map((album, index) => (
            <AlbumListItem
              key={album.id}
              album={album}
              index={index}
              layout="horizontal"
            />
          ))
        : songs?.map((song, index) => (
            <SongCard
              key={song.id}
              track={song}
              trackList={songs}
              index={index}
            />
          ))}
    </HomeSection>
  );
}

export default memo(StarredSection);
