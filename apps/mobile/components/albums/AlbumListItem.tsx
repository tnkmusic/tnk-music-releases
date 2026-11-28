import Check from "lucide-react-native/dist/esm/icons/check.mjs";
import Disc3 from "lucide-react-native/dist/esm/icons/disc-3.mjs";
import EllipsisVertical from "lucide-react-native/dist/esm/icons/ellipsis-vertical.mjs";
import { memo } from "react";
import { useTranslation } from "react-i18next";
import FadeOutScaleDown from "@/components/FadeOutScaleDown";
import ImageWithFallback from "@/components/ImageWithFallback";
import { Box } from "@/components/ui/box";
import { Heading } from "@/components/ui/heading";
import { HStack } from "@/components/ui/hstack";
import { Text } from "@/components/ui/text";
import { VStack } from "@/components/ui/vstack";
import {
  useIsCollectionAvailableOffline,
  useIsDetailCached,
} from "@/hooks/offline";
import type { AlbumID3 } from "@/services/openSubsonic/types";
import { artworkUrl } from "@/utils/artwork";
import { formatReleaseTypes } from "@/utils/releaseTypes";
import { cn } from "@/utils/tailwind";

interface AlbumListItemProps {
  album: AlbumID3;
  index: number;
  // "vertical" = single-column row, "horizontal" = fixed-width carousel card,
  // "grid" = responsive multi-column card. Grid cells use symmetric horizontal
  // padding so every column has the same content width (the parent list offsets
  // its own paddingHorizontal by that amount to keep the outer edge aligned).
  layout?: "vertical" | "horizontal" | "grid";
  className?: string;
}

// Rendered in album grids/rows app-wide — memoized so a parent re-render
// doesn't re-render all visible rows.
function AlbumListItem({
  album,
  index,
  layout = "vertical",
  className = "",
}: AlbumListItemProps) {
  const { t } = useTranslation();
  const isDetailCached = useIsDetailCached(["album", album.id]);
  const isDownloaded = useIsCollectionAvailableOffline("album", album.id);
  const artworkSize = layout === "vertical" ? 240 : 360;
  return (
    <FadeOutScaleDown
      href={`/albums/${album.id}`}
      disabled={!isDetailCached && !isDownloaded}
      className={cn(className, {
        "mt-0": layout === "vertical" && index === 0,
        "pt-4": layout === "vertical" && index !== 0,
        "px-6": layout === "vertical",
        "mr-3.5": layout === "horizontal",
        "mb-4 px-2": layout === "grid",
      })}
    >
      <VStack
        className={cn("transition duration-100 gap-y-1.5", {
          "w-36": layout === "horizontal",
          "flex-row items-center": layout === "vertical",
        })}
      >
        <Box className="relative">
          <ImageWithFallback
            source={
              album.coverArt
                ? { uri: artworkUrl(album.coverArt, artworkSize) }
                : undefined
            }
            // size="none" in grid so the Image's default md size (h-20 w-20)
            // isn't injected — the grid cell sizes purely off w-full +
            // aspect-square, and a stray h-20 would shrink cover art below the
            // square fallback box.
            size={layout === "grid" ? "none" : "md"}
            className={cn("rounded-2xl aspect-square overflow-hidden", {
              "w-36 h-36": layout === "horizontal",
              "w-24 h-24 rounded-md": layout === "vertical",
              "w-full": layout === "grid",
            })}
            alt="Album cover"
            fallback={
              <Box
                className={cn(
                  "rounded-2xl bg-purple-950/60 border border-purple-500/20 items-center justify-center aspect-square",
                  {
                    "w-36 h-36": layout === "horizontal",
                    "w-24 h-24 rounded-md": layout === "vertical",
                    "w-full": layout === "grid",
                  },
                )}
              >
                <Disc3 size={48} color="white" />
              </Box>
            }
          />
          {isDownloaded && (
            <Box className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-[#8B5CF6] items-center justify-center shadow-md">
              <Check size={11} color="white" strokeWidth={3} />
            </Box>
          )}
        </Box>
        <VStack
          className={cn({
            "flex-col ml-4 flex-1": layout === "vertical",
            "w-full mt-1": layout === "horizontal",
          })}
        >
          {layout !== "horizontal" &&
            (album.releaseTypes && album.releaseTypes.length > 0 ? (
              <Text numberOfLines={1} className="text-md text-primary-100">
                {formatReleaseTypes(album.releaseTypes, t)}
              </Text>
            ) : (
              <Text className="text-md text-primary-100" numberOfLines={1}>
                {" "}
              </Text>
            ))}
          <HStack className="items-center justify-between gap-x-1">
            <Heading
              size={layout === "vertical" ? "lg" : "sm"}
              className="text-white font-bold flex-1"
              numberOfLines={layout === "grid" ? 2 : 1}
            >
              {album.name}
            </Heading>
            {layout === "horizontal" && (
              <EllipsisVertical size={16} color="#A1A1AA" />
            )}
          </HStack>
          <Text
            numberOfLines={1}
            className={cn({
              "text-md text-primary-100": layout === "vertical",
              "text-xs text-zinc-400 mt-0.5": layout === "horizontal",
              "text-xs text-primary-100": layout === "grid",
            })}
          >
            {layout === "vertical"
              ? album.year
              : album.artist || t("app.shared.unknownArtist")}
          </Text>
        </VStack>
      </VStack>
    </FadeOutScaleDown>
  );
}

export default memo(AlbumListItem);
