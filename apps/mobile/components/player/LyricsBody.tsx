import MaskedView from "@react-native-masked-view/masked-view";
import { LinearGradient } from "expo-linear-gradient";
import RotateCcw from "lucide-react-native/dist/esm/icons/rotate-ccw.mjs";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  ScrollView,
} from "react-native";
import FadeOutScaleDown from "@/components/FadeOutScaleDown";
import LyricsLine, { LYRICS_LINE_HEIGHT } from "@/components/player/LyricsLine";
import { Box } from "@/components/ui/box";
import { Spinner } from "@/components/ui/spinner";
import { Text } from "@/components/ui/text";
import {
  getPlaybackSnapshot,
  subscribePlaybackProgress,
} from "@/hooks/player/playbackSnapshot";
import type { StructuredLyrics } from "@/services/openSubsonic/types";
import { seekTo } from "@/services/player";
import useApp from "@/stores/app";
import {
  agentAlign,
  alignLayerToMain,
  findCurrentLineIndex,
  getAgentForLine,
  getCueLineForLine,
  isSyncedLyrics,
  type LyricAlign,
} from "@/utils/lyrics";
import { cn } from "@/utils/tailwind";

const ALIGN_TEXT: Record<LyricAlign, string> = {
  left: "text-left",
  right: "text-right",
  center: "text-center",
};

const READING_POSITION_RATIO = 0.28;
const MANUAL_SCROLL_IDLE_RESUME_MS = 4500;

export type LyricLayers = {
  main: StructuredLyrics | null;
  translations: StructuredLyrics[];
  pronunciations: StructuredLyrics[];
};

export default function LyricsBody({
  lyrics,
  layers,
  isLoading = false,
  variant = "default",
  onDismiss,
  showTranslations = false,
}: {
  lyrics: StructuredLyrics | null;
  layers: LyricLayers;
  isLoading?: boolean;
  variant?: "default" | "spotify" | "tnk";
  onDismiss?: () => void;
  showTranslations?: boolean;
}) {
  const { t } = useTranslation();
  const scrollRef = useRef<ScrollView>(null);
  const [containerHeight, setContainerHeight] = useState(0);
  const [currentIndex, setCurrentIndex] = useState(-1);
  const [isManualScroll, setIsManualScroll] = useState(false);
  const isFirstScrollRef = useRef(true);
  const resumeTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lineLayoutsRef = useRef<{ y: number; height: number }[]>([]);
  const offsetMs = lyrics?.offset ?? 0;
  const synced = isSyncedLyrics(lyrics);
  const isSpotify = variant === "spotify";
  const isTnk = variant === "tnk";
  const isImmersive = isSpotify || isTnk;
  const karaokeEnabled = useApp((s) => s.karaokeEnabled);
  const translationLang = useApp((s) => s.lyricsTranslationLang);
  const showPronunciation = useApp((s) => s.lyricsShowPronunciation);

  const selectedTranslation = useMemo(() => {
    if (!showTranslations && !translationLang) return null;
    return (
      layers.translations.find((l) => l.lang === translationLang) ??
      (showTranslations ? (layers.translations[0] ?? null) : null)
    );
  }, [layers.translations, translationLang, showTranslations]);
  const selectedPronunciation = showPronunciation
    ? (layers.pronunciations[0] ?? null)
    : null;

  const translationByLine = useMemo(
    () => alignLayerToMain(lyrics?.line ?? [], selectedTranslation?.line),
    [lyrics, selectedTranslation],
  );
  const pronunciationByLine = useMemo(
    () => alignLayerToMain(lyrics?.line ?? [], selectedPronunciation?.line),
    [lyrics, selectedPronunciation],
  );

  // Reset measurements when lyrics sheet changes
  // biome-ignore lint/correctness/useExhaustiveDependencies: reset line layouts on track/lyrics change
  useEffect(() => {
    lineLayoutsRef.current = [];
    isFirstScrollRef.current = true;
    if (resumeTimeoutRef.current) clearTimeout(resumeTimeoutRef.current);
    setIsManualScroll(false);
  }, [lyrics]);

  // Clean up timer on unmount
  useEffect(() => {
    return () => {
      if (resumeTimeoutRef.current) clearTimeout(resumeTimeoutRef.current);
    };
  }, []);

  // Update currentIndex only when playback position crosses line boundaries
  useEffect(() => {
    if (!synced) {
      setCurrentIndex(-1);
      return;
    }
    const update = () => {
      const { currentTime } = getPlaybackSnapshot();
      const positionMs = (currentTime ?? 0) * 1000 + offsetMs;
      const next = lyrics ? findCurrentLineIndex(lyrics.line, positionMs) : -1;
      setCurrentIndex((prev) => (prev === next ? prev : next));
    };
    update();
    return subscribePlaybackProgress(update);
  }, [lyrics, offsetMs, synced]);

  const scrollToActiveLine = useCallback(
    (animated = true) => {
      if (currentIndex < 0 || !containerHeight) return;
      const layout = lineLayoutsRef.current[currentIndex];
      const target = layout
        ? isTnk
          ? Math.max(0, layout.y + layout.height / 2 - containerHeight / 2)
          : isImmersive
            ? Math.max(
                0,
                layout.y - Math.round(containerHeight * READING_POSITION_RATIO),
              )
            : Math.max(0, layout.y + layout.height / 2 - containerHeight / 2)
        : Math.max(
            0,
            currentIndex * (isImmersive ? 48 : LYRICS_LINE_HEIGHT) -
              containerHeight / 2,
          );
      scrollRef.current?.scrollTo({ y: target, animated });
    },
    [currentIndex, containerHeight, isImmersive, isTnk],
  );

  // Auto-scroll to active line when currentIndex changes, unless user is manually browsing
  useEffect(() => {
    if (!isManualScroll && currentIndex >= 0) {
      const animated = !isFirstScrollRef.current;
      isFirstScrollRef.current = false;
      scrollToActiveLine(animated);
    }
  }, [currentIndex, isManualScroll, scrollToActiveLine]);

  // Scroll event handlers for manual scrolling vs auto-following
  const handleScrollBeginDrag = () => {
    setIsManualScroll(true);
    if (resumeTimeoutRef.current) clearTimeout(resumeTimeoutRef.current);
  };

  const scheduleResumeAutoFollow = () => {
    if (resumeTimeoutRef.current) clearTimeout(resumeTimeoutRef.current);
    resumeTimeoutRef.current = setTimeout(() => {
      setIsManualScroll(false);
    }, MANUAL_SCROLL_IDLE_RESUME_MS);
  };

  const handleScrollEndDrag = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const offsetY = e.nativeEvent.contentOffset.y;
    const velocityY = e.nativeEvent.velocity?.y ?? 0;
    // Downward pull at the very top triggers dismiss
    if (offsetY < -40 || velocityY < -1.2) {
      onDismiss?.();
      return;
    }
    scheduleResumeAutoFollow();
  };

  const handleMomentumScrollEnd = (
    e: NativeSyntheticEvent<NativeScrollEvent>,
  ) => {
    const offsetY = e.nativeEvent.contentOffset.y;
    if (offsetY < -40) {
      onDismiss?.();
      return;
    }
    scheduleResumeAutoFollow();
  };

  const handleResumeSync = () => {
    if (resumeTimeoutRef.current) clearTimeout(resumeTimeoutRef.current);
    setIsManualScroll(false);
    scrollToActiveLine(true);
  };

  const handleLinePress = (startMs: number) => {
    seekTo(Math.max(0, (startMs - offsetMs) / 1000));
    if (resumeTimeoutRef.current) clearTimeout(resumeTimeoutRef.current);
    setIsManualScroll(false);
  };

  const contentPaddingTop = isTnk
    ? Math.max(40, Math.round(containerHeight / 2 - 32))
    : isImmersive
      ? Math.max(28, Math.round(containerHeight * 0.16))
      : 32;
  const contentPaddingBottom = isTnk
    ? Math.max(60, Math.round(containerHeight / 2 - 32))
    : isImmersive
      ? Math.max(64, Math.round(containerHeight * 0.30))
      : 32;

  return (
    <Box
      className="flex-1"
      onLayout={(e) => setContainerHeight(e.nativeEvent.layout.height)}
    >
      <MaskedView
        style={{ flex: 1 }}
        maskElement={
          <LinearGradient
            colors={["transparent", "#000", "#000", "transparent"]}
            locations={
              isTnk
                ? [0, 0.16, 0.84, 1.0]
                : isImmersive
                  ? [0, 0.05, 0.92, 1.0]
                  : [0, 0.06, 0.94, 1.0]
            }
            start={{ x: 0, y: 0 }}
            end={{ x: 0, y: 1 }}
            style={{ flex: 1 }}
          />
        }
      >
        <ScrollView
          ref={scrollRef}
          showsVerticalScrollIndicator={false}
          nestedScrollEnabled
          onScrollBeginDrag={handleScrollBeginDrag}
          onScrollEndDrag={handleScrollEndDrag}
          onMomentumScrollEnd={handleMomentumScrollEnd}
          contentContainerStyle={{
            paddingTop: contentPaddingTop,
            paddingBottom: contentPaddingBottom,
            paddingHorizontal: isImmersive ? 20 : 24,
          }}
        >
          {lyrics?.line.map((line, index) => {
            const { start } = line;
            const agent = getAgentForLine(lyrics, index);
            const align = agentAlign(agent?.role);
            const muted = agent?.role === "bg" || agent?.role === "group";
            const alignClass = ALIGN_TEXT[align];
            const pronunciationLines = pronunciationByLine[index] ?? [];
            const translationLines = translationByLine[index] ?? [];
            return (
              <Box
                // biome-ignore lint/suspicious/noArrayIndexKey: stable ordered lyric lines
                key={`${index}-${start ?? 0}`}
                onLayout={(e) => {
                  lineLayoutsRef.current[index] = {
                    y: e.nativeEvent.layout.y,
                    height: e.nativeEvent.layout.height,
                  };
                }}
              >
                {pronunciationLines.map((l, i) => (
                  <Text
                    // biome-ignore lint/suspicious/noArrayIndexKey: stable ordered lines
                    key={`p-${i}`}
                    className={cn(
                      isTnk
                        ? "text-purple-200/80 text-sm mb-1 pl-5"
                        : isSpotify
                          ? "text-rose-200/80 text-sm mb-1 pl-5"
                          : "text-primary-200 text-sm mb-1",
                      alignClass,
                    )}
                  >
                    {l.value}
                  </Text>
                ))}
                <LyricsLine
                  value={line.value}
                  isActive={index === currentIndex}
                  isPast={index < currentIndex}
                  align={align}
                  muted={muted}
                  plain={!synced}
                  variant={variant}
                  cueLine={
                    karaokeEnabled && index === currentIndex
                      ? getCueLineForLine(lyrics, currentIndex)
                      : undefined
                  }
                  offsetMs={offsetMs}
                  onPress={
                    synced && start != null
                      ? () => handleLinePress(start)
                      : undefined
                  }
                />
                {translationLines.map((l, i) => (
                  <Text
                    // biome-ignore lint/suspicious/noArrayIndexKey: stable ordered lines
                    key={`t-${i}`}
                    className={cn(
                      isTnk
                        ? "text-purple-200/80 text-sm mt-1 pl-5"
                        : isSpotify
                          ? "text-rose-200/80 text-sm mt-1 pl-5"
                          : "text-primary-200 text-sm mt-1",
                      alignClass,
                    )}
                  >
                    {l.value}
                  </Text>
                ))}
              </Box>
            );
          })}
          {!lyrics &&
            (isLoading ? (
              <Box className="flex-1 items-center justify-center pt-24">
                <Spinner color="white" />
              </Box>
            ) : (
              <Box className="flex-1 items-center justify-center pt-28 px-8">
                <Text
                  className={cn(
                    isTnk
                      ? "text-zinc-300 text-base font-medium leading-6"
                      : isSpotify
                        ? "text-[#FFD1D5]/70 text-lg font-medium leading-6"
                        : "text-zinc-400 text-base",
                    "text-center",
                  )}
                >
                  {t("app.player.lyricsUnavailable", {
                    defaultValue: "No lyrics available for this song",
                  })}
                </Text>
              </Box>
            ))}
        </ScrollView>
      </MaskedView>

      {/* Floating SYNC / Resume follow pill during manual scroll */}
      {isImmersive && isManualScroll && synced && currentIndex >= 0 && (
        <Box className="absolute bottom-3 right-6 z-10">
          <FadeOutScaleDown
            testID="lyrics-sync-button"
            onPress={handleResumeSync}
            className={cn(
              "flex-row items-center px-4 py-2 rounded-full gap-x-1.5 shadow-lg",
              isTnk
                ? "bg-purple-950/80 active:bg-purple-900/90 border border-purple-500/40"
                : "bg-black/40 active:bg-black/60 border border-white/20",
            )}
          >
            <Text
              className={cn(
                "text-xs font-bold tracking-wider",
                isTnk ? "text-purple-200" : "text-white",
              )}
            >
              SYNC
            </Text>
            <RotateCcw
              size={13}
              color={isTnk ? "#C4B5FD" : "white"}
              strokeWidth={2.5}
            />
          </FadeOutScaleDown>
        </Box>
      )}
    </Box>
  );
}
