import { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import FadeOut from "@/components/FadeOut";
import KaraokeLine from "@/components/player/KaraokeLine";
import { Box } from "@/components/ui/box";
import { Text } from "@/components/ui/text";
import { useIsPlaying } from "@/hooks/player";
import {
  getPlaybackSnapshot,
  subscribePlaybackProgress,
} from "@/hooks/player/playbackSnapshot";
import type { StructuredLyrics } from "@/services/openSubsonic/types";
import useApp from "@/stores/app";
import { findCurrentLineIndex, getCueLineForLine } from "@/utils/lyrics";

const HIT_SLOP = { top: 12, bottom: 12, left: 16, right: 16 };

function AnimatedWaveformBars({ isPlaying = true }: { isPlaying?: boolean }) {
  const bar1 = useSharedValue(5);
  const bar2 = useSharedValue(11);
  const bar3 = useSharedValue(7);
  const bar4 = useSharedValue(13);

  useEffect(() => {
    if (!isPlaying) {
      bar1.value = withTiming(4, { duration: 200 });
      bar2.value = withTiming(4, { duration: 200 });
      bar3.value = withTiming(4, { duration: 200 });
      bar4.value = withTiming(4, { duration: 200 });
      return;
    }

    bar1.value = withRepeat(
      withSequence(
        withTiming(14, { duration: 380 }),
        withTiming(4, { duration: 380 }),
      ),
      -1,
      true,
    );
    bar2.value = withRepeat(
      withSequence(
        withTiming(5, { duration: 280 }),
        withTiming(16, { duration: 320 }),
      ),
      -1,
      true,
    );
    bar3.value = withRepeat(
      withSequence(
        withTiming(15, { duration: 440 }),
        withTiming(5, { duration: 410 }),
      ),
      -1,
      true,
    );
    bar4.value = withRepeat(
      withSequence(
        withTiming(4, { duration: 340 }),
        withTiming(13, { duration: 360 }),
      ),
      -1,
      true,
    );
  }, [isPlaying, bar1, bar2, bar3, bar4]);

  const style1 = useAnimatedStyle(() => ({ height: bar1.value }));
  const style2 = useAnimatedStyle(() => ({ height: bar2.value }));
  const style3 = useAnimatedStyle(() => ({ height: bar3.value }));
  const style4 = useAnimatedStyle(() => ({ height: bar4.value }));

  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 2,
        height: 16,
        paddingHorizontal: 2,
      }}
    >
      <Animated.View
        style={[
          { width: 2.5, backgroundColor: "#A78BFA", borderRadius: 1.5 },
          style1,
        ]}
      />
      <Animated.View
        style={[
          { width: 2.5, backgroundColor: "#A78BFA", borderRadius: 1.5 },
          style2,
        ]}
      />
      <Animated.View
        style={[
          { width: 2.5, backgroundColor: "#A78BFA", borderRadius: 1.5 },
          style3,
        ]}
      />
      <Animated.View
        style={[
          { width: 2.5, backgroundColor: "#A78BFA", borderRadius: 1.5 },
          style4,
        ]}
      />
    </View>
  );
}

export default function CurrentLyricLine({
  lyrics,
  onPress,
}: {
  lyrics: StructuredLyrics | null;
  onPress?: () => void;
}) {
  // Subscribe to the raw progress channel and only re-render when the active
  // line *index* changes — not on every ~4 Hz tick. findCurrentLineIndex still
  // runs per tick (cheap, JS thread), but the setState bails out via referential
  // equality unless the line actually advances.
  const [currentIndex, setCurrentIndex] = useState(-1);
  const karaokeEnabled = useApp((s) => s.karaokeEnabled);
  const isPlaying = useIsPlaying();

  useEffect(() => {
    const update = () => {
      const { currentTime } = getPlaybackSnapshot();
      const positionMs = (currentTime ?? 0) * 1000 + (lyrics?.offset ?? 0);
      const next = lyrics ? findCurrentLineIndex(lyrics.line, positionMs) : -1;
      setCurrentIndex((prev) => (prev === next ? prev : next));
    };
    update();
    return subscribePlaybackProgress(update);
  }, [lyrics]);

  const opacity = useSharedValue(0);
  const translateY = useSharedValue(8);
  const lastIndexRef = useRef<number>(-2);

  useEffect(() => {
    if (currentIndex === lastIndexRef.current) return;
    lastIndexRef.current = currentIndex;
    opacity.value = 0;
    translateY.value = 8;
    opacity.value = withTiming(1, { duration: 250 });
    translateY.value = withTiming(0, { duration: 250 });
  }, [currentIndex, opacity, translateY]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }],
  }));

  // Always reserve the slot's height so the surrounding layout doesn't shift
  // when there's no active line yet, during instrumental pauses (empty line
  // value), or for tracks without lyrics at all. Only the text fades in/out.
  const value =
    lyrics && currentIndex >= 0
      ? lyrics.line[currentIndex]?.value?.trim()
      : undefined;

  if (!value) {
    if (lyrics && lyrics.line && lyrics.line.length > 0 && onPress) {
      return (
        <Box className="px-6 h-12 items-center justify-center">
          <FadeOut
            testID="player-waveform-lyrics-indicator"
            onPress={onPress}
            hitSlop={HIT_SLOP}
            className="flex-row items-center gap-x-2 px-3 py-1 rounded-full bg-purple-950/40 border border-purple-500/40 active:opacity-70"
          >
            <AnimatedWaveformBars isPlaying={isPlaying} />
            <Text className="text-purple-300 text-xs font-semibold tracking-wide">
              Lyrics
            </Text>
          </FadeOut>
        </Box>
      );
    }
    return <Box className="px-6 h-12 items-center justify-center" />;
  }

  const cueLine = karaokeEnabled
    ? getCueLineForLine(lyrics, currentIndex)
    : undefined;

  const line = cueLine?.cue?.length ? (
    <Animated.View style={animatedStyle}>
      <KaraokeLine
        cueLine={cueLine}
        offsetMs={lyrics?.offset ?? 0}
        numberOfLines={2}
        textClassName="text-white/80 text-center italic font-medium text-sm"
      />
    </Animated.View>
  ) : (
    <Animated.Text
      numberOfLines={2}
      style={animatedStyle}
      className="text-white/80 text-center italic font-medium text-sm"
    >
      {value}
    </Animated.Text>
  );

  const lineContent = (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
      }}
    >
      <AnimatedWaveformBars isPlaying={isPlaying} />
      <View style={{ flexShrink: 1 }}>{line}</View>
    </View>
  );

  return (
    <Box className="px-6 h-12 items-center justify-center">
      {onPress ? (
        <FadeOut
          testID="player-waveform-lyrics-indicator"
          onPress={onPress}
          hitSlop={HIT_SLOP}
          className="active:opacity-75"
        >
          {lineContent}
        </FadeOut>
      ) : (
        lineContent
      )}
    </Box>
  );
}
