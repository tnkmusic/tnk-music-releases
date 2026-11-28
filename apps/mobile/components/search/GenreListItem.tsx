import { LinearGradient } from "expo-linear-gradient";
import Tag from "lucide-react-native/dist/esm/icons/tag.mjs";
import { memo, useMemo } from "react";
import { useTranslation } from "react-i18next";
import FadeOutScaleDown from "@/components/FadeOutScaleDown";
import ImageWithFallback from "@/components/ImageWithFallback";
import { HStack } from "@/components/ui/hstack";
import { Text } from "@/components/ui/text";
import { VStack } from "@/components/ui/vstack";
import { useAlbumList2 } from "@/hooks/backend/useLists";
import type { Genre } from "@/services/openSubsonic/types";
import useAuth from "@/stores/auth";
import { artworkUrl } from "@/utils/artwork";
import { genreHref } from "@/utils/navigation";

interface GenreListItemProps {
  genre: Genre;
}

function GenreListItem({ genre }: GenreListItemProps) {
  const { t } = useTranslation();
  const serverType = useAuth((s) => s.serverType);
  const showCounts =
    serverType !== "jellyfin" &&
    genre.songCount != null &&
    genre.albumCount != null;

  const { data: albumData } = useAlbumList2({
    type: "byGenre",
    genre: genre.value,
    size: 1,
  });

  const coverArt = albumData?.albumList2?.album?.[0]?.coverArt;
  const coverUri = coverArt ? artworkUrl(coverArt, 140) : undefined;

  const href = useMemo(() => genreHref(genre.value), [genre.value]);

  return (
    <FadeOutScaleDown testID="genre-item" href={href} className="flex-1">
      <HStack className="h-18 bg-[#14131A] border border-white/[0.06] rounded-2xl p-2 items-center active:bg-white/[0.08] active:border-purple-500/40">
        <ImageWithFallback
          size="none"
          source={coverUri ? { uri: coverUri } : undefined}
          className="w-14 h-14 rounded-xl aspect-square"
          alt={genre.value}
          fallback={
            <LinearGradient
              colors={["#2E1065", "#1E1B4B"]}
              className="w-14 h-14 rounded-xl items-center justify-center aspect-square"
            >
              <Tag size={20} color="#A78BFA" />
            </LinearGradient>
          }
        />

        <VStack className="flex-1 justify-center ml-2.5">
          <Text
            numberOfLines={1}
            className="text-white font-bold text-[15px] leading-tight"
          >
            {genre.value}
          </Text>
          {showCounts && (
            <Text numberOfLines={1} className="text-zinc-400 text-xs mt-1">
              {t("app.shared.songCount", { count: genre.songCount })} •{" "}
              {t("app.shared.albumCount", { count: genre.albumCount })}
            </Text>
          )}
        </VStack>
      </HStack>
    </FadeOutScaleDown>
  );
}

export default memo(GenreListItem);
