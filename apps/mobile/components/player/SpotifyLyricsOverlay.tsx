import type { BottomSheetModal } from "@gorhom/bottom-sheet";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import AudioLines from "lucide-react-native/dist/esm/icons/audio-lines.mjs";
import ChevronDown from "lucide-react-native/dist/esm/icons/chevron-down.mjs";
import EllipsisVertical from "lucide-react-native/dist/esm/icons/ellipsis-vertical.mjs";
import Languages from "lucide-react-native/dist/esm/icons/languages.mjs";
import Maximize2 from "lucide-react-native/dist/esm/icons/maximize-2.mjs";
import SkipBack from "lucide-react-native/dist/esm/icons/skip-back.mjs";
import SkipForward from "lucide-react-native/dist/esm/icons/skip-forward.mjs";
import type React from "react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  BackHandler,
  Platform,
  Pressable,
  StyleSheet,
  ToastAndroid,
  useWindowDimensions,
  View,
} from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  Easing,
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { scheduleOnRN } from "react-native-worklets";
import FadeOut from "@/components/FadeOut";
import FadeOutScaleDown from "@/components/FadeOutScaleDown";
import PlayPauseButton from "@/components/PlayPauseButton";
import LyricsBody, { type LyricLayers } from "@/components/player/LyricsBody";
import PlaybackSlider from "@/components/player/PlaybackSlider";
import { Box } from "@/components/ui/box";
import { HStack } from "@/components/ui/hstack";
import { Text } from "@/components/ui/text";
import { Toast, ToastTitle, useToast } from "@/components/ui/toast";
import { VStack } from "@/components/ui/vstack";
import { useIsPlaying } from "@/hooks/player";
import { useKeepScreenAwake } from "@/hooks/useKeepScreenAwake";
import { useTrackArtwork } from "@/hooks/useTrackArtwork";
import type { StructuredLyrics } from "@/services/openSubsonic/types";
import { skipNext, skipPrevious, togglePlayPause } from "@/services/player";
import useApp from "@/stores/app";
import useQueue, { type QueueTrack } from "@/stores/queue";
import { cn } from "@/utils/tailwind";

const ICON_HIT_SLOP = { top: 16, bottom: 16, left: 16, right: 16 };

export interface SpotifyLyricsOverlayProps {
  isExpanded: boolean;
  onClose: () => void;
  playingTrack: QueueTrack | null | undefined;
  lyrics: StructuredLyrics | null;
  layers: LyricLayers;
  isLoading?: boolean;
  hasKaraoke?: boolean;
  actionsSheetRef?: React.RefObject<BottomSheetModal | null>;
  mode?: "peek" | "full";
  onModeChange?: (mode: "peek" | "full") => void;
}

export default function SpotifyLyricsOverlay({
  isExpanded,
  onClose,
  playingTrack,
  lyrics,
  layers,
  isLoading = false,
  actionsSheetRef,
  mode,
  onModeChange,
}: SpotifyLyricsOverlayProps) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const toast = useToast();
  const isPlaying = useIsPlaying();
  const lyricsKeepScreenOn = useApp((s) => s.lyricsKeepScreenOn);
  const playingArtwork = useTrackArtwork(playingTrack);
  const repeatMode = useQueue((s) => s.repeatMode);
  const currentIndex = useQueue((s) => s.currentIndex);
  const queueLength = useQueue((s) => s.queue.length);

  const [internalMode, setInternalMode] = useState<"peek" | "full">(
    mode ?? "full",
  );

  useEffect(() => {
    if (mode) {
      setInternalMode(mode);
    }
  }, [mode]);

  const currentMode = mode ?? internalMode;

  const [activeTab, setActiveTab] = useState<"lyrics" | "translations">(
    "lyrics",
  );

  const canSkipNext =
    repeatMode !== "off" ||
    (currentIndex != null && currentIndex < queueLength - 1);
  const canSkipPrevious =
    repeatMode !== "off" || (currentIndex != null && currentIndex > 0);

  useKeepScreenAwake(lyricsKeepScreenOn && isPlaying && isExpanded, "lyrics");

  const progress = useSharedValue(isExpanded ? 1 : 0);
  const fullProgress = useSharedValue(currentMode === "full" ? 1 : 0);

  useEffect(() => {
    if (isExpanded) {
      progress.value = withTiming(1, {
        duration: 320,
        easing: Easing.out(Easing.cubic),
      });
    } else {
      progress.value = withTiming(0, {
        duration: 260,
        easing: Easing.in(Easing.cubic),
      });
    }
  }, [isExpanded, progress]);

  useEffect(() => {
    if (currentMode === "full") {
      fullProgress.value = withTiming(1, {
        duration: 300,
        easing: Easing.out(Easing.cubic),
      });
    } else {
      fullProgress.value = withTiming(0, {
        duration: 300,
        easing: Easing.out(Easing.cubic),
      });
    }
  }, [currentMode, fullProgress]);

  const handleExpandToFull = useCallback(() => {
    if (onModeChange) {
      onModeChange("full");
    } else {
      setInternalMode("full");
    }
  }, [onModeChange]);

  const handleCollapse = useCallback(() => {
    if (onModeChange) {
      onModeChange("peek");
    } else {
      setInternalMode("peek");
      onClose();
    }
  }, [onModeChange, onClose]);

  // Handle Android hardware back button
  useEffect(() => {
    if (!isExpanded) return;
    const onBackPress = () => {
      if (currentMode === "full") {
        handleCollapse();
      } else {
        onClose();
      }
      return true;
    };
    const sub = BackHandler.addEventListener("hardwareBackPress", onBackPress);
    return () => sub.remove();
  }, [isExpanded, currentMode, handleCollapse, onClose]);

  // Gestures for peek mode (half-sheet)
  const peekPanGesture = useMemo(
    () =>
      Gesture.Pan()
        .activeOffsetY([-12, 12])
        .failOffsetX([-25, 25])
        .onEnd((e) => {
          if (e.translationY < -30 || e.velocityY < -250) {
            scheduleOnRN(handleExpandToFull);
          } else if (e.translationY > 35 || e.velocityY > 250) {
            scheduleOnRN(onClose);
          }
        }),
    [handleExpandToFull, onClose],
  );

  // Swipe down gesture in full-screen mode to collapse back to peek
  const fullPanGesture = useMemo(
    () =>
      Gesture.Pan()
        .activeOffsetY([12, 12])
        .failOffsetX([-30, 30])
        .onEnd((e) => {
          if (e.translationY > 40 || e.velocityY > 350) {
            scheduleOnRN(handleCollapse);
          }
        }),
    [handleCollapse],
  );

  const animatedContainerStyle = useAnimatedStyle(() => {
    const targetHeight = interpolate(
      fullProgress.value,
      [0, 1],
      [windowHeight * 0.58, windowHeight],
      Extrapolation.CLAMP,
    );
    const translateY = interpolate(
      progress.value,
      [0, 1],
      [windowHeight, 0],
      Extrapolation.CLAMP,
    );
    const borderRadius = interpolate(
      fullProgress.value,
      [0, 0.8, 1],
      [32, 20, 0],
      Extrapolation.CLAMP,
    );

    return {
      height: targetHeight,
      borderTopLeftRadius: borderRadius,
      borderTopRightRadius: borderRadius,
      transform: [{ translateY }],
    };
  });

  const backdropAnimatedStyle = useAnimatedStyle(() => {
    const opacity = interpolate(
      progress.value,
      [0, 1],
      [0, 0.5],
      Extrapolation.CLAMP,
    );
    const hideOnFull = interpolate(
      fullProgress.value,
      [0, 0.8, 1],
      [1, 0.2, 0],
      Extrapolation.CLAMP,
    );
    return {
      opacity: opacity * hideOnFull,
    };
  });

  const handleTranslationsTabPress = useCallback(() => {
    if (layers.translations && layers.translations.length > 0) {
      setActiveTab("translations");
    } else {
      const msg = "No translations available for this track";
      if (Platform.OS === "android") {
        ToastAndroid.show(msg, ToastAndroid.SHORT);
      } else {
        toast.show({
          placement: "top",
          render: ({ id }) => (
            <Toast nativeID={`toast-${id}`} action="info">
              <ToastTitle>{msg}</ToastTitle>
            </Toast>
          ),
        });
      }
    }
  }, [layers.translations, toast]);

  if (!isExpanded && progress.value === 0) {
    return null;
  }

  const headerTextShadow = {
    textShadowColor: "rgba(0,0,0,0.4)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  } as const;

  return (
    <>
      {/* Dimmed backdrop in peek mode */}
      {isExpanded && currentMode === "peek" && (
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            {
              backgroundColor: "#000000",
              zIndex: 9998,
            },
            backdropAnimatedStyle,
          ]}
        >
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="Close lyrics preview"
          />
        </Animated.View>
      )}

      {/* Main Lyrics Sheet / Screen */}
      <Animated.View
        style={[
          styles.container,
          {
            position: "absolute",
            left: 0,
            right: 0,
            bottom: 0,
            zIndex: 9999,
            backgroundColor: "#2C0305",
            overflow: "hidden",
          },
          animatedContainerStyle,
        ]}
        pointerEvents={isExpanded ? "auto" : "none"}
      >
        {/* Deep rich wine-red gradient matching Spotify reference */}
        <LinearGradient
          colors={["#5A0A10", "#3E060B", "#1E0205"]}
          locations={[0, 0.45, 1]}
          style={StyleSheet.absoluteFill}
        />

        {currentMode === "peek" ? (
          /* Step 2: Half-Sheet Lyrics Card (Peek mode) */
          <GestureDetector gesture={peekPanGesture}>
            <VStack
              className="flex-1"
              style={{
                paddingTop: 8,
                paddingBottom: insets.bottom + 8,
                paddingLeft: insets.left,
                paddingRight: insets.right,
              }}
            >
              {/* Centered drag handle */}
              <View style={styles.dragHandle} />

              {/* Header row: "LYRICS" + Maximize2 icon */}
              <HStack className="items-center justify-between px-5 pt-1 pb-2">
                <Text style={styles.peekHeadingText}>LYRICS</Text>
                <FadeOutScaleDown
                  testID="lyrics-peek-expand-button"
                  onPress={handleExpandToFull}
                  className="w-8 h-8 rounded-full bg-white/10 active:bg-white/20 items-center justify-center"
                >
                  <Maximize2 size={16} color="white" />
                </FadeOutScaleDown>
              </HStack>

              {/* Lyrics list in peek mode */}
              <View className="flex-1">
                <LyricsBody
                  lyrics={lyrics}
                  layers={layers}
                  isLoading={isLoading}
                  variant="spotify"
                  onDismiss={onClose}
                  showTranslations={false}
                />
              </View>
            </VStack>
          </GestureDetector>
        ) : (
          /* Step 3: Full-Screen Lyrics */
          <VStack
            className="flex-1"
            style={{
              paddingTop: insets.top,
              paddingBottom: insets.bottom,
              paddingLeft: insets.left,
              paddingRight: insets.right,
            }}
          >
            {/* Top Header: Down-chevron, Artwork Thumbnail + Title/Artist, 3-dots */}
            <GestureDetector gesture={fullPanGesture}>
              <HStack className="items-center justify-between px-5 pt-2 pb-1.5">
                <FadeOutScaleDown
                  testID="lyrics-close-button"
                  onPress={handleCollapse}
                  className="w-10 h-10 rounded-full bg-white/10 active:bg-white/20 items-center justify-center"
                >
                  <ChevronDown size={22} color="white" />
                </FadeOutScaleDown>

                <HStack className="items-center flex-1 mx-3 overflow-hidden">
                  {playingArtwork ? (
                    <Image
                      source={{ uri: playingArtwork }}
                      style={{ width: 40, height: 40, borderRadius: 8 }}
                      contentFit="cover"
                      transition={200}
                    />
                  ) : (
                    <Box className="w-10 h-10 rounded-lg bg-black/40 items-center justify-center">
                      <AudioLines size={20} color="white" />
                    </Box>
                  )}
                  <VStack className="ml-3 flex-1 justify-center">
                    <Text
                      className="text-white font-bold text-[15px] leading-5"
                      numberOfLines={1}
                      style={headerTextShadow}
                    >
                      {playingTrack?.title || t("app.player.unknownTitle")}
                    </Text>
                    <Text
                      className="text-white/70 text-xs font-medium leading-4 mt-0.5"
                      numberOfLines={1}
                      style={headerTextShadow}
                    >
                      {playingTrack?.artist || t("app.shared.unknownArtist")}
                    </Text>
                  </VStack>
                </HStack>

                <FadeOutScaleDown
                  testID="lyrics-menu-button"
                  onPress={() => actionsSheetRef?.current?.present()}
                  className="w-10 h-10 rounded-full bg-white/10 active:bg-white/20 items-center justify-center"
                >
                  <EllipsisVertical size={20} color="white" />
                </FadeOutScaleDown>
              </HStack>
            </GestureDetector>

            {/* Tab Switcher: [文A Lyrics] and [文A Translations] */}
            <HStack className="items-center justify-center gap-x-2.5 my-1.5 px-4">
              <FadeOutScaleDown
                testID="lyrics-tab-lyrics"
                onPress={() => setActiveTab("lyrics")}
                className={cn(
                  "flex-row items-center gap-x-1.5 px-4 py-1.5 rounded-full border",
                  activeTab === "lyrics"
                    ? "bg-purple-950/60 border-purple-500/60"
                    : "bg-white/[0.08] border-white/[0.08]",
                )}
              >
                <Languages
                  size={13}
                  color={
                    activeTab === "lyrics"
                      ? "#C4B5FD"
                      : "rgba(255, 255, 255, 0.7)"
                  }
                />
                <Text
                  className={cn(
                    "text-xs font-bold tracking-wide",
                    activeTab === "lyrics"
                      ? "text-purple-200"
                      : "text-white/70",
                  )}
                >
                  Lyrics
                </Text>
              </FadeOutScaleDown>

              <FadeOutScaleDown
                testID="lyrics-tab-translations"
                onPress={handleTranslationsTabPress}
                className={cn(
                  "flex-row items-center gap-x-1.5 px-4 py-1.5 rounded-full border",
                  activeTab === "translations"
                    ? "bg-purple-950/60 border-purple-500/60"
                    : "bg-white/[0.08] border-white/[0.08]",
                )}
              >
                <Languages
                  size={13}
                  color={
                    activeTab === "translations"
                      ? "#C4B5FD"
                      : "rgba(255, 255, 255, 0.7)"
                  }
                />
                <Text
                  className={cn(
                    "text-xs font-bold tracking-wide",
                    activeTab === "translations"
                      ? "text-purple-200"
                      : "text-white/70",
                  )}
                >
                  Translations
                </Text>
              </FadeOutScaleDown>
            </HStack>

            {/* Full-Screen Lyrics Body */}
            <LyricsBody
              lyrics={lyrics}
              layers={layers}
              isLoading={isLoading}
              variant="spotify"
              onDismiss={handleCollapse}
              showTranslations={activeTab === "translations"}
            />

            {/* Bottom Playback Slider & Spotify-Style Controls */}
            <VStack className="px-6 pt-1 pb-3">
              <PlaybackSlider
                trackColor="rgba(255, 255, 255, 0.2)"
                fillColor="#FFFFFF"
                thumbColor="#FFFFFF"
              />

              <HStack className="items-center justify-between px-8 mt-1 mb-1">
                <FadeOut
                  testID="lyrics-previous-button"
                  onPress={() => skipPrevious({ force: true })}
                  hitSlop={ICON_HIT_SLOP}
                  disabled={!canSkipPrevious}
                  className="p-3 active:opacity-70"
                  accessibilityLabel={t("app.player.previousTrack")}
                >
                  <SkipBack
                    size={32}
                    color={
                      canSkipPrevious ? "white" : "rgba(255, 255, 255, 0.3)"
                    }
                    fill={
                      canSkipPrevious ? "white" : "rgba(255, 255, 255, 0.3)"
                    }
                  />
                </FadeOut>

                <PlayPauseButton
                  testID="lyrics-play-pause-button"
                  isPlaying={isPlaying}
                  onPress={togglePlayPause}
                  size={68}
                  iconSize={30}
                  color="#000000"
                  style={{
                    backgroundColor: "#FFFFFF",
                    shadowColor: "#000000",
                    shadowOffset: { width: 0, height: 6 },
                    shadowOpacity: 0.35,
                    shadowRadius: 10,
                    elevation: 8,
                  }}
                />

                <FadeOut
                  testID="lyrics-next-button"
                  onPress={skipNext}
                  hitSlop={ICON_HIT_SLOP}
                  disabled={!canSkipNext}
                  className="p-3 active:opacity-70"
                  accessibilityLabel={t("app.player.nextTrack")}
                >
                  <SkipForward
                    size={32}
                    color={canSkipNext ? "white" : "rgba(255, 255, 255, 0.3)"}
                    fill={canSkipNext ? "white" : "rgba(255, 255, 255, 0.3)"}
                  />
                </FadeOut>
              </HStack>
            </VStack>
          </VStack>
        )}
      </Animated.View>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.15)",
  },
  dragHandle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: "rgba(255, 255, 255, 0.45)",
    alignSelf: "center",
    marginBottom: 8,
  },
  peekHeadingText: {
    color: "rgba(255, 255, 255, 0.75)",
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 1.5,
  },
});
