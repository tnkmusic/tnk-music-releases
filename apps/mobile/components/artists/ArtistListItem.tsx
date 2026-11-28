import User from "lucide-react-native/dist/esm/icons/user.mjs";
import { memo } from "react";
import { useTranslation } from "react-i18next";
import FadeOutScaleDown from "@/components/FadeOutScaleDown";
import ImageWithFallback from "@/components/ImageWithFallback";
import { Box } from "@/components/ui/box";
import { Heading } from "@/components/ui/heading";
import { Text } from "@/components/ui/text";
import { VStack } from "@/components/ui/vstack";
import {
  useIsArtistAvailableOffline,
  useIsDetailCached,
} from "@/hooks/offline";
import type { ArtistID3 } from "@/services/openSubsonic/types";
import { artworkUrl } from "@/utils/artwork";
import { cn } from "@/utils/tailwind";

interface ArtistListItemProps {
  artist: ArtistID3;
  index?: number;
  layout?: "vertical" | "horizontal";
  className?: string;
}

function ArtistListItem({
  artist,
  index = 0,
  layout = "horizontal",
  className = "",
}: ArtistListItemProps) {
  const { t } = useTranslation();
  const isReachableOffline = useIsDetailCached(["artist", artist.id]);
  // ArtistDetail also renders offline from downloaded album collections
  // (useOfflineArtist), so an extended-offline library keeps its artist rows
  // tappable without a cached detail query.
  const isAvailableFromCollections = useIsArtistAvailableOffline(artist.id);
  return (
    <FadeOutScaleDown
      href={`/artists/${artist.id}`}
      disabled={!isReachableOffline && !isAvailableFromCollections}
      className={cn(className, {
        "mt-0": layout === "vertical" && index === 0,
        "pt-4": layout === "vertical" && index !== 0,
        "px-6": layout === "vertical",
        "mr-4": layout === "horizontal",
      })}
    >
      <VStack
        className={cn("gap-y-1.5", {
          "w-22 items-center": layout === "horizontal",
          "flex-row items-center": layout === "vertical",
        })}
      >
        <ImageWithFallback
          source={
            artist.coverArt
              ? {
                  uri: artworkUrl(
                    artist.coverArt,
                    layout === "vertical" ? 200 : 180,
                  ),
                }
              : undefined
          }
          className={cn("rounded-full aspect-square overflow-hidden", {
            "w-22 h-22": layout === "horizontal",
            "w-24 h-24": layout === "vertical",
          })}
          alt={t("app.artists.coverAlt")}
          fallback={
            <Box
              className={cn(
                "rounded-full bg-purple-950/60 border border-purple-500/20 items-center justify-center aspect-square",
                {
                  "w-22 h-22": layout === "horizontal",
                  "w-24 h-24": layout === "vertical",
                },
              )}
            >
              <User size={layout === "horizontal" ? 28 : 48} color="#A78BFA" />
            </Box>
          }
        />
        <VStack
          className={cn({
            "items-center w-full mt-1": layout === "horizontal",
            "flex-col ml-4 flex-1": layout === "vertical",
          })}
        >
          <Heading
            size={layout === "horizontal" ? "sm" : "lg"}
            className={cn("text-white", {
              "text-center text-xs font-semibold": layout === "horizontal",
            })}
            numberOfLines={1}
          >
            {artist.name}
          </Heading>
          {layout === "vertical" && (
            <Text numberOfLines={2} className="text-md text-primary-100">
              {t("app.artists.label")}
            </Text>
          )}
        </VStack>
      </VStack>
    </FadeOutScaleDown>
  );
}

export default memo(ArtistListItem);
