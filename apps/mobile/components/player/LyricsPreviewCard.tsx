import { LinearGradient } from "expo-linear-gradient";
import { useEffect, useMemo, useState } from "react";
import {
  Pressable,
  type StyleProp,
  StyleSheet,
  Text,
  View,
  type ViewStyle,
} from "react-native";
import {
  getPlaybackSnapshot,
  subscribePlaybackProgress,
} from "@/hooks/player/playbackSnapshot";
import type { StructuredLyrics } from "@/services/openSubsonic/types";
import {
  findCurrentLineIndex,
  hasLyricContent,
  isSyncedLyrics,
} from "@/utils/lyrics";
import { cn } from "@/utils/tailwind";

const TARGET_PREVIEW_LINES = 4;

export interface LyricsPreviewCardProps {
  lyrics: StructuredLyrics | null;
  isLoading?: boolean;
  onShowLyrics: () => void;
  className?: string;
  style?: StyleProp<ViewStyle>;
}

export default function LyricsPreviewCard({
  lyrics,
  isLoading = false,
  onShowLyrics,
  className,
  style,
}: LyricsPreviewCardProps) {
  const synced = isSyncedLyrics(lyrics);
  const [currentIndex, setCurrentIndex] = useState(-1);

  useEffect(() => {
    if (!synced || !lyrics) {
      setCurrentIndex(-1);
      return;
    }
    const update = () => {
      const { currentTime } = getPlaybackSnapshot();
      const positionMs = (currentTime ?? 0) * 1000 + (lyrics.offset ?? 0);
      const next = findCurrentLineIndex(lyrics.line, positionMs);
      setCurrentIndex((prev) => (prev === next ? prev : next));
    };
    update();
    return subscribePlaybackProgress(update);
  }, [lyrics, synced]);

  const hasContent = hasLyricContent(lyrics);
  const lines = lyrics?.line ?? [];

  // Compute the 3-5 line window to display
  const { previewLines, activePreviewIdx } = useMemo(() => {
    if (!hasContent || lines.length === 0) {
      return { previewLines: [], activePreviewIdx: -1 };
    }

    if (synced && currentIndex >= 0) {
      // Position the active line at index 2 (line 3 of 4) when possible
      const startIdx = Math.max(
        0,
        Math.min(currentIndex - 2, lines.length - TARGET_PREVIEW_LINES),
      );
      const slice = lines.slice(startIdx, startIdx + TARGET_PREVIEW_LINES);
      const activeIdxInSlice = currentIndex - startIdx;
      return {
        previewLines: slice,
        activePreviewIdx:
          activeIdxInSlice >= 0 && activeIdxInSlice < slice.length
            ? activeIdxInSlice
            : -1,
      };
    }

    // Unsynchronized or playback hasn't started first line: show top lines
    const slice = lines.slice(0, TARGET_PREVIEW_LINES);
    return {
      previewLines: slice,
      activePreviewIdx: -1,
    };
  }, [hasContent, lines, synced, currentIndex]);

  return (
    <Pressable
      testID="player-lyrics-preview-card"
      onPress={onShowLyrics}
      className={cn("w-full overflow-hidden rounded-[24px]", className)}
      style={style}
      accessibilityRole="button"
      accessibilityLabel="Lyrics preview. Tap to open full screen lyrics"
    >
      <LinearGradient
        colors={["#A30F16", "#7D1717"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.gradient}
      >
        <Text className="text-white font-bold text-base mb-3 tracking-wide">
          Lyrics preview
        </Text>

        {isLoading ? (
          <View className="py-4 justify-center">
            <Text className="text-white/60 text-sm font-medium">
              Loading lyrics...
            </Text>
          </View>
        ) : !hasContent || previewLines.length === 0 ? (
          <View className="py-4 justify-center">
            <Text className="text-white/70 text-sm font-medium">
              Lyrics aren't available for this song
            </Text>
          </View>
        ) : (
          <View style={styles.linesContainer}>
            {previewLines.map((line, idx) => {
              const isActive = idx === activePreviewIdx;
              const lineKey = `${line.value}-${line.start ?? idx}`;
              return (
                <Text
                  key={lineKey}
                  numberOfLines={2}
                  className={cn(
                    "tracking-normal",
                    isActive
                      ? "text-white font-bold text-[20px] leading-7"
                      : "text-[#FFD1D5]/80 font-medium text-[16px] leading-6",
                  )}
                >
                  {line.value.trim()}
                </Text>
              );
            })}
          </View>
        )}

        {hasContent && (
          <Pressable
            testID="player-show-lyrics-button"
            onPress={onShowLyrics}
            className="self-start bg-white px-5 py-2.5 rounded-full mt-4 active:bg-white/80"
            accessibilityRole="button"
            accessibilityLabel="Show lyrics"
          >
            <Text className="text-black font-bold text-[14px]">
              Show lyrics
            </Text>
          </Pressable>
        )}
      </LinearGradient>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  gradient: {
    borderRadius: 24,
    padding: 20,
  },
  linesContainer: {
    gap: 8,
  },
});
