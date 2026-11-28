import AudioLines from "lucide-react-native/dist/esm/icons/audio-lines.mjs";
import EllipsisVertical from "lucide-react-native/dist/esm/icons/ellipsis-vertical.mjs";
import Play from "lucide-react-native/dist/esm/icons/play.mjs";
import { memo, useCallback } from "react";
import { Pressable } from "react-native";
import FadeOutScaleDown from "@/components/FadeOutScaleDown";
import ImageWithFallback from "@/components/ImageWithFallback";
import { useTrackActions } from "@/components/tracks/TrackActionsProvider";
import { Box } from "@/components/ui/box";
import { HStack } from "@/components/ui/hstack";
import { Text } from "@/components/ui/text";
import { VStack } from "@/components/ui/vstack";
import { useIsTrackAvailableOffline } from "@/hooks/offline";
import { useIsCurrentTrack } from "@/hooks/player";
import { useIsOnline } from "@/hooks/useIsOnline";
import type { Child } from "@/services/openSubsonic/types";
import { playTracks } from "@/services/player";
import type { QueueSource } from "@/stores/queue";
import { artworkUrl } from "@/utils/artwork";
import { childToTrack } from "@/utils/childToTrack";
import { formatSeconds } from "@/utils/date";
import { cn } from "@/utils/tailwind";

interface HomeTrackItemProps {
  track: Child;
  trackList: Child[];
  index: number;
  rightAction?: "menu" | "play";
  queueSource?: QueueSource;
}

function HomeTrackItem({
  track,
  trackList,
  index,
  rightAction = "menu",
  queueSource,
}: HomeTrackItemProps) {
  const isOnline = useIsOnline();
  const isTrackDownloaded = useIsTrackAvailableOffline(track.id);
  const isUnavailableOffline = !isOnline && !isTrackDownloaded;
  const isCurrentTrack = useIsCurrentTrack(track.id);
  const trackActions = useTrackActions();

  const handlePress = useCallback(() => {
    playTracks(
      trackList.map(childToTrack),
      index,
      queueSource ? { source: queueSource } : undefined,
    );
  }, [trackList, index, queueSource]);

  const handleMenuPress = useCallback(() => {
    trackActions.open(track);
  }, [trackActions, track]);

  const formattedDuration =
    typeof track.duration === "number" ? formatSeconds(track.duration) : null;
  const subtitle = [track.artist, formattedDuration]
    .filter(Boolean)
    .join(" • ");

  return (
    <FadeOutScaleDown
      onPress={handlePress}
      disabled={isUnavailableOffline}
      className="w-full"
    >
      <HStack className="items-center justify-between py-1 flex-row">
        <HStack className="items-center flex-1 min-w-0 mr-3">
          <Box className="relative mr-3.5">
            <ImageWithFallback
              source={
                track.coverArt
                  ? { uri: artworkUrl(track.coverArt, 180) }
                  : undefined
              }
              className="w-14 h-14 rounded-xl aspect-square overflow-hidden"
              alt={track.title}
              fallback={
                <Box className="w-14 h-14 rounded-xl bg-purple-950/60 border border-purple-500/20 items-center justify-center aspect-square">
                  <AudioLines size={24} color="#A78BFA" />
                </Box>
              }
            />
          </Box>

          <VStack className="flex-1 min-w-0 justify-center">
            <Text
              numberOfLines={1}
              className={cn(
                "font-semibold text-sm leading-snug",
                isCurrentTrack ? "text-[#A78BFA]" : "text-white",
              )}
            >
              {track.title}
            </Text>
            {subtitle ? (
              <Text
                numberOfLines={1}
                className="text-zinc-400 text-xs mt-0.5 leading-tight"
              >
                {subtitle}
              </Text>
            ) : null}
          </VStack>
        </HStack>

        {rightAction === "menu" ? (
          <Pressable
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel="Track options"
            onPress={handleMenuPress}
            className="p-2 rounded-full active:bg-white/[0.08]"
          >
            <EllipsisVertical size={18} color="#A1A1AA" />
          </Pressable>
        ) : (
          <Pressable
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel={`Play ${track.title}`}
            onPress={handlePress}
            className="w-8 h-8 rounded-full bg-[#8B5CF6] items-center justify-center active:bg-[#7C3AED]"
          >
            <Play size={13} color="white" fill="white" className="ml-0.5" />
          </Pressable>
        )}
      </HStack>
    </FadeOutScaleDown>
  );
}

export default memo(HomeTrackItem);
