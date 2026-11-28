import AudioLines from "lucide-react-native/dist/esm/icons/audio-lines.mjs";
import { memo, useCallback } from "react";
import FadeOutScaleDown from "@/components/FadeOutScaleDown";
import ImageWithFallback from "@/components/ImageWithFallback";
import { Box } from "@/components/ui/box";
import { Heading } from "@/components/ui/heading";
import { Text } from "@/components/ui/text";
import { VStack } from "@/components/ui/vstack";
import { useIsTrackAvailableOffline } from "@/hooks/offline";
import { useIsOnline } from "@/hooks/useIsOnline";
import type { Child } from "@/services/openSubsonic/types";
import { playTracks } from "@/services/player";
import { artworkUrl } from "@/utils/artwork";
import { childToTrack } from "@/utils/childToTrack";

interface SongCardProps {
  track: Child;
  trackList: Child[];
  index: number;
}

function SongCard({ track, trackList, index }: SongCardProps) {
  const isTrackDownloaded = useIsTrackAvailableOffline(track.id);
  const isOnline = useIsOnline();
  const isUnavailableOffline = !isOnline && !isTrackDownloaded;
  const handlePress = useCallback(() => {
    playTracks(trackList.map(childToTrack), index);
  }, [trackList, index]);
  return (
    <FadeOutScaleDown
      onPress={handlePress}
      disabled={isUnavailableOffline}
      className="mr-3.5"
    >
      <VStack className="w-36 gap-y-1.5">
        <Box className="relative w-36 h-36 rounded-2xl aspect-square overflow-hidden">
          <ImageWithFallback
            source={
              track.coverArt
                ? { uri: artworkUrl(track.coverArt, 360) }
                : undefined
            }
            className="w-full h-full"
            alt="Track cover"
            fallback={
              <Box className="w-full h-full bg-purple-950/60 border border-purple-500/20 items-center justify-center">
                <AudioLines size={36} color="#A78BFA" />
              </Box>
            }
          />
        </Box>
        <Heading size="sm" className="text-white font-bold" numberOfLines={1}>
          {track.title}
        </Heading>
        <Text numberOfLines={1} className="text-xs text-zinc-400 mt-0.5">
          {track.artist}
        </Text>
      </VStack>
    </FadeOutScaleDown>
  );
}

export default memo(SongCard);
