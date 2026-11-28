import { LinearGradient } from "expo-linear-gradient";
import Disc3 from "lucide-react-native/dist/esm/icons/disc-3.mjs";
import Heart from "lucide-react-native/dist/esm/icons/heart.mjs";
import { memo } from "react";
import FadeOutScaleDown from "@/components/FadeOutScaleDown";
import ImageWithFallback from "@/components/ImageWithFallback";
import { Box } from "@/components/ui/box";
import { HStack } from "@/components/ui/hstack";
import { Text } from "@/components/ui/text";
import { VStack } from "@/components/ui/vstack";
import type { RecentPlay } from "@/stores/recentPlays";
import { artworkUrl } from "@/utils/artwork";

export interface QuickAccessItem {
  id: string;
  title: string;
  subtitle?: string;
  type?: RecentPlay["type"];
  coverArt?: string;
  // biome-ignore lint/suspicious/noExplicitAny: avoid expo-router Href union explosion
  href?: any;
}

interface HomeShortcutProps {
  recentPlay: QuickAccessItem;
}

function HomeShortcut({ recentPlay }: HomeShortcutProps) {
  const isFavorites =
    recentPlay.type === "favorites" || recentPlay.id === "favorites";
  const href = recentPlay.href ?? "/(app)/(tabs)/(home)";

  return (
    <FadeOutScaleDown href={href} className="flex-1 min-w-0">
      <HStack className="h-[52px] bg-[#16141F] border border-white/[0.07] rounded-xl items-center px-2 py-1 gap-x-2.5 active:border-purple-500/40 active:bg-white/[0.08]">
        {isFavorites ? (
          <LinearGradient
            colors={["#3B82F6", "#8B5CF6"]}
            className="w-10 h-10 rounded-lg items-center justify-center aspect-square"
          >
            <Heart size={18} color="white" fill="white" />
          </LinearGradient>
        ) : (
          <ImageWithFallback
            size="none"
            source={
              recentPlay.coverArt
                ? {
                    uri:
                      recentPlay.type === "internetRadioStation"
                        ? recentPlay.coverArt
                        : artworkUrl(recentPlay.coverArt, 120),
                  }
                : undefined
            }
            className="w-10 h-10 rounded-lg aspect-square"
            alt={recentPlay.title}
            fallback={
              <Box className="w-10 h-10 rounded-lg bg-purple-950/60 border border-purple-500/20 items-center justify-center aspect-square">
                <Disc3 size={18} color="#A78BFA" />
              </Box>
            }
          />
        )}

        <VStack className="flex-1 min-w-0 justify-center">
          <Text
            numberOfLines={1}
            className="text-white font-bold text-xs leading-tight"
          >
            {recentPlay.title}
          </Text>
          {recentPlay.subtitle ? (
            <Text
              numberOfLines={1}
              className="text-zinc-400 text-[10px] mt-0.5 leading-tight"
            >
              {recentPlay.subtitle}
            </Text>
          ) : null}
        </VStack>
      </HStack>
    </FadeOutScaleDown>
  );
}

export default memo(HomeShortcut);
