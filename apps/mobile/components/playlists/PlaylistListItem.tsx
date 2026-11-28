import Check from "lucide-react-native/dist/esm/icons/check.mjs";
import Disc3 from "lucide-react-native/dist/esm/icons/disc-3.mjs";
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
import type { Playlist } from "@/services/openSubsonic/types";
import { artworkUrl } from "@/utils/artwork";
import { cn } from "@/utils/tailwind";

interface PlaylistListItemProps {
  playlist: Playlist;
  index: number;
  layout?: "vertical" | "horizontal";
  className?: string;
}

function PlaylistListItem({
  playlist,
  index,
  layout = "vertical",
  className = "",
}: PlaylistListItemProps) {
  const { t } = useTranslation();
  const isDetailCached = useIsDetailCached(["playlist", playlist.id]);
  const isDownloaded = useIsCollectionAvailableOffline("playlist", playlist.id);
  return (
    <FadeOutScaleDown
      href={`/playlists/${playlist.id}`}
      disabled={!isDetailCached && !isDownloaded}
      className={cn(className, {
        "mt-0": layout === "vertical" && index === 0,
        "pt-4": layout === "vertical" && index !== 0,
        "px-6": layout === "vertical",
        "mr-3.5": layout === "horizontal",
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
              playlist.coverArt
                ? {
                    uri: artworkUrl(
                      playlist.coverArt,
                      layout === "vertical" ? 240 : 360,
                    ),
                  }
                : undefined
            }
            className={cn("rounded-2xl aspect-square overflow-hidden", {
              "w-36 h-36": layout === "horizontal",
              "w-24 h-24 rounded-md": layout === "vertical",
            })}
            alt="Playlist cover"
            fallback={
              <Box
                className={cn(
                  "rounded-2xl bg-purple-950/60 border border-purple-500/20 items-center justify-center aspect-square",
                  {
                    "w-36 h-36": layout === "horizontal",
                    "w-24 h-24 rounded-md": layout === "vertical",
                  },
                )}
              >
                <Disc3
                  size={layout === "horizontal" ? 36 : 48}
                  color="#A78BFA"
                />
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
          <HStack className="items-center gap-x-1.5">
            <Heading
              size={layout === "horizontal" ? "sm" : "lg"}
              className="text-white font-bold flex-1"
              numberOfLines={1}
            >
              {playlist.name}
            </Heading>
          </HStack>
          <Text
            numberOfLines={1}
            className={cn({
              "text-md text-primary-100": layout === "vertical",
              "text-xs text-zinc-400 mt-0.5": layout === "horizontal",
            })}
          >
            {t("app.shared.songCount", { count: playlist.songCount })}
          </Text>
        </VStack>
      </VStack>
    </FadeOutScaleDown>
  );
}

export default memo(PlaylistListItem);
