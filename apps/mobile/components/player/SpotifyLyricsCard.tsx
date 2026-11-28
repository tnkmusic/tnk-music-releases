import { LinearGradient } from "expo-linear-gradient";
import ChevronUp from "lucide-react-native/dist/esm/icons/chevron-up.mjs";
import { useEffect, useMemo, useState } from "react";
import {
  Pressable,
  type StyleProp,
  StyleSheet,
  Text,
  View,
  type ViewStyle,
} from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import { scheduleOnRN } from "react-native-worklets";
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
import { hexToRgb } from "@/utils/palette";
import { cn } from "@/utils/tailwind";

export interface SpotifyLyricsCardProps {
  lyrics: StructuredLyrics | null;
  isLoading?: boolean;
  onPress: () => void;
  accentColor?: string;
  className?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export default function SpotifyLyricsCard({
  lyrics,
  isLoading = false,
  onPress,
  accentColor,
  className,
  style,
  testID = "player-bottom-lyrics-card",
}: SpotifyLyricsCardProps) {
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

  const previewLineText = useMemo(() => {
    if (!hasContent || lines.length === 0) return null;
    if (synced && currentIndex >= 0 && currentIndex < lines.length) {
      return lines[currentIndex]?.value?.trim() || null;
    }
    return lines[0]?.value?.trim() || null;
  }, [hasContent, lines, synced, currentIndex]);

  const panGesture = useMemo(
    () =>
      Gesture.Pan()
        .activeOffsetY([-12, 12])
        .failOffsetX([-25, 25])
        .onEnd((e) => {
          if (e.translationY < -25 || e.velocityY < -250) {
            scheduleOnRN(onPress);
          }
        }),
    [onPress],
  );

  const glassColors = useMemo<[string, string]>(() => {
    if (accentColor) {
      const rgb = hexToRgb(accentColor);
      if (rgb) {
        return [
          `rgba(${Math.min(255, rgb.r + 20)}, ${Math.floor(rgb.g * 0.4)}, ${Math.max(60, rgb.b)}, 0.50)`,
          `rgba(${Math.floor(rgb.r * 0.25)}, ${Math.floor(rgb.g * 0.15)}, ${Math.floor(rgb.b * 0.45)}, 0.72)`,
        ];
      }
    }
    return ["rgba(54, 23, 90, 0.55)", "rgba(25, 11, 45, 0.75)"];
  }, [accentColor]);

  return (
    <GestureDetector gesture={panGesture}>
      <Pressable
        testID={testID}
        onPress={onPress}
        className={cn(
          "w-full overflow-hidden rounded-[28px] active:opacity-95",
          className,
        )}
        style={[styles.container, style]}
        accessibilityRole="button"
        accessibilityLabel="Lyrics. Swipe up or tap to open full screen lyrics"
        accessibilityHint="Opens full screen lyrics"
      >
        <LinearGradient
          colors={glassColors}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.gradient}
        >
          {/* Centered drag handle bar */}
          <View style={styles.dragHandle} />

          {/* Header Row: "LYRICS" + Upward Chevron */}
          <View style={styles.headerRow}>
            <Text style={styles.headingText}>LYRICS</Text>
            <ChevronUp size={16} color="#C4B5FD" />
          </View>

          {/* Current line preview */}
          {isLoading ? (
            <Text style={styles.stateText}>Loading lyrics...</Text>
          ) : !hasContent ? (
            <Text style={styles.stateText}>Lyrics unavailable</Text>
          ) : (
            <Text
              numberOfLines={2}
              ellipsizeMode="tail"
              style={styles.lineText}
              testID="bottom-lyrics-card-current-line"
            >
              {previewLineText || " "}
            </Text>
          )}
        </LinearGradient>
      </Pressable>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: 28,
    backgroundColor: "rgba(20, 10, 32, 0.55)",
    borderWidth: 1,
    borderColor: "rgba(167, 139, 250, 0.20)",
    borderTopColor: "rgba(196, 181, 253, 0.32)",
    overflow: "hidden",
  },
  gradient: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 14,
  },
  dragHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: "rgba(196, 181, 253, 0.40)",
    alignSelf: "center",
    marginBottom: 6,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  headingText: {
    color: "#C4B5FD",
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1.5,
  },
  lineText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "600",
    lineHeight: 22,
    marginTop: 4,
  },
  stateText: {
    color: "rgba(255, 255, 255, 0.55)",
    fontSize: 13,
    fontWeight: "500",
    lineHeight: 18,
    marginTop: 4,
  },
});
