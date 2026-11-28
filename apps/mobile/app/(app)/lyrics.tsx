import type { BottomSheetModal } from "@gorhom/bottom-sheet";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import AudioLines from "lucide-react-native/dist/esm/icons/audio-lines.mjs";
import ChevronDown from "lucide-react-native/dist/esm/icons/chevron-down.mjs";
import SkipBack from "lucide-react-native/dist/esm/icons/skip-back.mjs";
import SkipForward from "lucide-react-native/dist/esm/icons/skip-forward.mjs";
import { useCallback, useEffect, useMemo, useRef } from "react";
import { useTranslation } from "react-i18next";
import {
  BackHandler,
  StyleSheet,
  View,
} from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { scheduleOnRN } from "react-native-worklets";
import FadeOut from "@/components/FadeOut";
import FadeOutScaleDown from "@/components/FadeOutScaleDown";
import PlayPauseButton from "@/components/PlayPauseButton";
import LyricsBody from "@/components/player/LyricsBody";
import PlaybackSlider from "@/components/player/PlaybackSlider";
import PlayerSheets from "@/components/player/PlayerSheets";
import RepeatToggle from "@/components/RepeatToggle";
import ShuffleToggle from "@/components/ShuffleToggle";
import { Box } from "@/components/ui/box";
import { HStack } from "@/components/ui/hstack";
import { Image } from "@/components/ui/image";
import { Text } from "@/components/ui/text";
import { VStack } from "@/components/ui/vstack";
import { useIsPlaying, usePlayingTrack, useSyncedLyrics } from "@/hooks/player";
import { useKeepScreenAwake } from "@/hooks/useKeepScreenAwake";
import { useTrackArtwork } from "@/hooks/useTrackArtwork";
import { skipNext, skipPrevious, togglePlayPause } from "@/services/player";
import useApp from "@/stores/app";
import useQueue from "@/stores/queue";
import { BRAND_COLORS } from "@/config/theme";
import { cn } from "@/utils/tailwind";

const ICON_HIT_SLOP = { top: 16, bottom: 16, left: 16, right: 16 };

export default function LyricsScreen() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const actionsSheetRef = useRef<BottomSheetModal>(null);
  const isPlaying = useIsPlaying();
  const lyricsKeepScreenOn = useApp((s) => s.lyricsKeepScreenOn);
  const playingTrack = usePlayingTrack();
  const playingArtwork = useTrackArtwork(playingTrack);
  const shuffle = useQueue((s) => s.shuffle);
  const setShuffle = useQueue((s) => s.setShuffle);
  const repeatMode = useQueue((s) => s.repeatMode);
  const setRepeatMode = useQueue((s) => s.setRepeatMode);
  const currentIndex = useQueue((s) => s.currentIndex);
  const queueLength = useQueue((s) => s.queue.length);

  const canSkipNext =
    repeatMode !== "off" ||
    (currentIndex != null && currentIndex < queueLength - 1);
  const canSkipPrevious =
    repeatMode !== "off" || (currentIndex != null && currentIndex > 0);

  const {
    lyrics,
    hasKaraoke,
    layers,
    isLoading: lyricsLoading,
  } = useSyncedLyrics(playingTrack);

  useKeepScreenAwake(lyricsKeepScreenOn && isPlaying, "lyrics");

  const headerTextShadow = {
    textShadowColor: "rgba(0,0,0,0.5)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  } as const;

  const isClosingRef = useRef(false);

  const handleClosePress = useCallback(() => {
    if (isClosingRef.current) return;
    isClosingRef.current = true;
    if (router.canGoBack()) {
      try {
        router.back();
        return;
      } catch (_e) {
        // Fallback if navigator state was lost
      }
    }
    router.replace("/player");
  }, [router]);

  // Handle Android hardware back button cleanly
  useEffect(() => {
    const onBackPress = () => {
      handleClosePress();
      return true;
    };
    const sub = BackHandler.addEventListener("hardwareBackPress", onBackPress);
    return () => sub.remove();
  }, [handleClosePress]);

  // Swipe down on the top header to close
  const dismissPanGesture = useMemo(
    () =>
      Gesture.Pan()
        .activeOffsetY(18)
        .failOffsetX([-30, 30])
        .onEnd((e) => {
          if (e.translationY > 40 || e.velocityY > 350) {
            scheduleOnRN(handleClosePress);
          }
        }),
    [handleClosePress],
  );

  const handlePlayPausePress = () => {
    togglePlayPause();
  };

  const handlePreviousPress = () => {
    skipPrevious({ force: true });
  };

  const handleNextPress = () => {
    skipNext();
  };

  const handleShufflePress = (enabled: boolean) => {
    setShuffle(enabled);
  };

  const handleRepeatModePress = (newRepeatMode: typeof repeatMode) => {
    setRepeatMode(newRepeatMode);
  };

  return (
    <View style={{ flex: 1, backgroundColor: "#0A0612" }}>
      {/* Full-screen dynamic blurred album artwork background */}
      {playingArtwork ? (
        <Image
          source={{ uri: playingArtwork }}
          size="none"
          style={[StyleSheet.absoluteFill, { transform: [{ scale: 1.25 }] }]}
          blurRadius={28}
          contentFit="cover"
          transition={300}
        />
      ) : (
        <LinearGradient
          colors={["#1B0D2E", "#120820", "#08040C"]}
          locations={[0, 0.5, 1]}
          style={StyleSheet.absoluteFill}
        />
      )}

      {/* Dark translucent overlay preserving artwork colors & ensuring high contrast */}
      <LinearGradient
        colors={[
          "rgba(8, 4, 14, 0.45)",
          "rgba(10, 5, 20, 0.50)",
          "rgba(6, 3, 12, 0.75)",
        ]}
        locations={[0, 0.5, 1]}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />

      <VStack
        className="flex-1"
        style={{
          paddingTop: insets.top,
          paddingBottom: insets.bottom,
          paddingLeft: insets.left,
          paddingRight: insets.right,
        }}
      >
        {/* Top Header: Only Close Button, Small Artwork, Song Title, Artist Name */}
        <GestureDetector gesture={dismissPanGesture}>
          <HStack className="items-center px-5 pt-2 pb-2">
            <FadeOutScaleDown
              testID="lyrics-close-button"
              onPress={handleClosePress}
              className="w-10 h-10 rounded-full bg-white/10 active:bg-white/20 border border-white/10 items-center justify-center"
            >
              <ChevronDown size={22} color="white" />
            </FadeOutScaleDown>

            <HStack className="items-center flex-1 ml-3 overflow-hidden">
              {playingArtwork ? (
                <Image
                  source={{ uri: playingArtwork }}
                  size="none"
                  style={{
                    width: 42,
                    height: 42,
                    borderRadius: 8,
                    borderWidth: 1,
                    borderColor: "rgba(255, 255, 255, 0.15)",
                  }}
                  contentFit="cover"
                  transition={200}
                />
              ) : (
                <Box className="w-10 h-10 rounded-lg bg-white/10 border border-white/10 items-center justify-center">
                  <AudioLines size={20} color="white" />
                </Box>
              )}
              <VStack className="ml-3 flex-1 justify-center">
                <Text
                  className="text-white font-bold text-[16px] leading-5"
                  numberOfLines={1}
                  style={headerTextShadow}
                >
                  {playingTrack?.title || t("app.player.unknownTitle")}
                </Text>
                <Text
                  className="text-zinc-400 text-xs font-medium leading-4 mt-0.5"
                  numberOfLines={1}
                  style={headerTextShadow}
                >
                  {playingTrack?.artist || t("app.shared.unknownArtist")}
                </Text>
              </VStack>
            </HStack>
          </HStack>
        </GestureDetector>

        {/* Full-Screen Lyrics Body */}
        <LyricsBody
          lyrics={lyrics}
          layers={layers}
          isLoading={lyricsLoading}
          variant="tnk"
          onDismiss={handleClosePress}
        />

        {/* Bottom Playback Waveform Seekbar & Matching Controls (Shuffle, Prev, Play/Pause, Next, Repeat) */}
        <VStack className="px-6 pt-1 pb-3">
          <PlaybackSlider
            allowWaveform
            playedColor={BRAND_COLORS.primary}
            unplayedColor="#414047"
            tickColor={BRAND_COLORS.primary}
          />

          <HStack className="items-center justify-between px-3 -mt-2 mb-1">
            <ShuffleToggle
              active={shuffle}
              hitSlop={ICON_HIT_SLOP}
              size={22}
              activeColor={BRAND_COLORS.primary}
              onPress={() => handleShufflePress(!shuffle)}
            />

            <FadeOut
              testID="lyrics-previous-button"
              onPress={handlePreviousPress}
              hitSlop={ICON_HIT_SLOP}
              disabled={!canSkipPrevious}
              className="p-3 active:opacity-70"
              accessibilityLabel={t("app.player.previousTrack")}
            >
              <SkipBack
                size={30}
                color={canSkipPrevious ? "white" : "rgba(255, 255, 255, 0.3)"}
                fill={canSkipPrevious ? "white" : "rgba(255, 255, 255, 0.3)"}
              />
            </FadeOut>

            <PlayPauseButton
              testID="lyrics-play-pause-button"
              isPlaying={isPlaying}
              onPress={handlePlayPausePress}
              size={70}
              iconSize={32}
              color="#FFFFFF"
              style={{
                backgroundColor: BRAND_COLORS.primary,
                shadowColor: BRAND_COLORS.primary,
                shadowOffset: { width: 0, height: 6 },
                shadowOpacity: 0.5,
                shadowRadius: 16,
                elevation: 10,
              }}
            />

            <FadeOut
              testID="lyrics-next-button"
              onPress={handleNextPress}
              hitSlop={ICON_HIT_SLOP}
              disabled={!canSkipNext}
              className="p-3 active:opacity-70"
              accessibilityLabel={t("app.player.nextTrack")}
            >
              <SkipForward
                size={30}
                color={canSkipNext ? "white" : "rgba(255, 255, 255, 0.3)"}
                fill={canSkipNext ? "white" : "rgba(255, 255, 255, 0.3)"}
              />
            </FadeOut>

            <RepeatToggle
              mode={repeatMode}
              hitSlop={ICON_HIT_SLOP}
              size={22}
              activeColor={BRAND_COLORS.primary}
              onPress={() =>
                handleRepeatModePress(
                  repeatMode === "off"
                    ? "all"
                    : repeatMode === "all"
                      ? "one"
                      : "off",
                )
              }
            />
          </HStack>
        </VStack>
      </VStack>

      <PlayerSheets
        actionsSheetRef={actionsSheetRef}
        playingTrack={playingTrack ?? null}
        hideLyricsAction
        hasKaraoke={hasKaraoke}
      />
    </View>
  );
}
