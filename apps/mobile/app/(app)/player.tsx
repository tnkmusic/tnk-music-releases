import type { BottomSheetModal } from "@gorhom/bottom-sheet";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useIsFocused, useRouter } from "expo-router";
import ArrowDownRight from "lucide-react-native/dist/esm/icons/arrow-down-right.mjs";
import AudioLines from "lucide-react-native/dist/esm/icons/audio-lines.mjs";
import Check from "lucide-react-native/dist/esm/icons/check.mjs";
import ChevronDown from "lucide-react-native/dist/esm/icons/chevron-down.mjs";
import EllipsisVertical from "lucide-react-native/dist/esm/icons/ellipsis-vertical.mjs";
import RadioIcon from "lucide-react-native/dist/esm/icons/radio.mjs";
import RefreshCw from "lucide-react-native/dist/esm/icons/refresh-cw.mjs";
import SkipBack from "lucide-react-native/dist/esm/icons/skip-back.mjs";
import SkipForward from "lucide-react-native/dist/esm/icons/skip-forward.mjs";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";
import { GestureDetector, usePanGesture } from "react-native-gesture-handler";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Ellipse, Path, Rect } from "react-native-svg";
import { scheduleOnRN } from "react-native-worklets";
import { Uniwind } from "uniwind";
import AnimatedHeart from "@/components/AnimatedHeart";
import ServerStatusIndicator from "@/components/auth/ServerStatusIndicator";
import FadeOut from "@/components/FadeOut";
import FadeOutScaleDown from "@/components/FadeOutScaleDown";
import ImageWithFallback from "@/components/ImageWithFallback";
import MovingText from "@/components/MovingText";
import PlayPauseButton from "@/components/PlayPauseButton";
import AudioInformationSheet from "@/components/player/AudioInformationSheet";
import CurrentLyricLine from "@/components/player/CurrentLyricLine";
import LyricsBody from "@/components/player/LyricsBody";
import PlaybackSlider from "@/components/player/PlaybackSlider";
import PlayerBookmarks from "@/components/player/PlayerBookmarks";
import PlayerSheets from "@/components/player/PlayerSheets";
import PodcastSeekButton from "@/components/player/PodcastSeekButton";
import ServerConnectionDetailsSheet from "@/components/player/ServerConnectionDetailsSheet";
import RepeatToggle from "@/components/RepeatToggle";
import ShuffleToggle from "@/components/ShuffleToggle";
import StarRating from "@/components/StarRating";
import { Box } from "@/components/ui/box";
import { HStack } from "@/components/ui/hstack";
import { Text } from "@/components/ui/text";
import {
  Toast,
  ToastDescription,
  ToastTitle,
  useToast,
} from "@/components/ui/toast";
import { VStack } from "@/components/ui/vstack";
import { BRAND_COLORS } from "@/config/theme";
import {
  useSetRating,
  useStar,
  useUnstar,
} from "@/hooks/backend/useMediaAnnotation";
import {
  useIsPlaying,
  useIsTwoColumnPlayer,
  usePlayingTrack,
  useSyncedLyrics,
} from "@/hooks/player";
import { useCapabilities } from "@/hooks/useCapabilities";
import useImageColors from "@/hooks/useImageColors";
import { useIsOnline } from "@/hooks/useIsOnline";
import { useKeepScreenAwake } from "@/hooks/useKeepScreenAwake";
import { useTrackArtwork } from "@/hooks/useTrackArtwork";
import {
  PODCAST_SEEK_BACKWARD_SECONDS,
  PODCAST_SEEK_FORWARD_SECONDS,
  seekBy,
  skipNext,
  skipPrevious,
  togglePlayPause,
} from "@/services/player";
import useApp from "@/stores/app";
import useCast from "@/stores/cast";
import useJukebox from "@/stores/jukebox";
import usePodcasts from "@/stores/podcasts";
import useQueue, { type QueueTrack } from "@/stores/queue";
import useUpnp from "@/stores/upnp";
import { AudioMetadataService } from "@/services/audioDetection";
import { identifyAudioQuality } from "@/utils/audioCodec";
import { hasLyricContent, isSyncedLyrics } from "@/utils/lyrics";
import { curateArtworkPalette } from "@/utils/palette";
import { cn } from "@/utils/tailwind";
import { TOAST_DURATION } from "@/utils/toastDuration";

const COVER_SWIPE_THRESHOLD = 80;
const COVER_SWIPE_BUFFER = 60;
const ICON_HIT_SLOP = { top: 16, bottom: 16, left: 16, right: 16 };
const LYRICS_FADE_MS = 250;

function CoverSlot({
  track,
  size,
  shadowColor,
}: {
  track: QueueTrack | null;
  size: number;
  shadowColor?: string;
}) {
  const [white] = Uniwind.getCSSVariable(["--color-white"]) as string[];
  const artwork = useTrackArtwork(track);
  if (!size) return null;
  return (
    <Box
      style={{
        width: size,
        height: size,
        borderRadius: 28,
        shadowColor: shadowColor ?? "#000000",
        shadowOffset: { width: 0, height: 16 },
        shadowOpacity: 0.5,
        shadowRadius: 28,
        elevation: 14,
      }}
    >
      <Box
        style={{
          width: size,
          height: size,
          borderRadius: 28,
          overflow: "hidden",
          backgroundColor: "#16161A",
          borderWidth: 1,
          borderColor: "rgba(255, 255, 255, 0.12)",
        }}
      >
        <ImageWithFallback
          size="none"
          transition={400}
          source={artwork ? { uri: artwork } : undefined}
          style={{ width: size, height: size }}
          contentFit={track?.isRadio ? "contain" : "cover"}
          alt="Track cover"
          fallback={
            <Box
              style={{ width: size, height: size }}
              className="items-center justify-center bg-primary-800"
            >
              {track?.isRadio ? (
                <RadioIcon size={64} color={white} />
              ) : (
                <AudioLines size={64} color={white} />
              )}
            </Box>
          }
        />
      </Box>
    </Box>
  );
}

export default function PlayerScreen() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const isTwoColumn = useIsTwoColumnPlayer();
  const capabilities = useCapabilities();
  const _isOnline = useIsOnline();
  const router = useRouter();
  const toast = useToast();
  const actionsSheetRef = useRef<BottomSheetModal>(null);
  const audioInfoSheetRef = useRef<BottomSheetModal>(null);
  const speedSheetRef = useRef<BottomSheetModal>(null);
  const lyricsPickerSheetRef = useRef<BottomSheetModal>(null);
  const serverDetailsSheetRef = useRef<BottomSheetModal>(null);
  const jukeboxActive = useJukebox((s) => s.active);
  const upnpConnected = useUpnp((s) => s.connected);
  const casting = useCast((s) => s.active);
  // One indicator for every output: the button says "not this phone", and the
  // sheet says which one.
  const _playingRemotely = jukeboxActive || upnpConnected || casting;
  const isPlaying = useIsPlaying();
  const playingTrack = usePlayingTrack();
  const playingArtwork = useTrackArtwork(playingTrack);
  const colors = useImageColors(playingArtwork);
  const doFavorite = useStar();
  const doUnfavorite = useUnstar();
  const doSetRating = useSetRating();
  const repeatMode = useQueue((store) => store.repeatMode);
  const setRepeatMode = useQueue((store) => store.setRepeatMode);
  const shuffle = useQueue((store) => store.shuffle);
  const setShuffle = useQueue((store) => store.setShuffle);
  const currentIndex = useQueue((store) => store.currentIndex);
  const queueLength = useQueue((store) => store.queue.length);
  const source = useQueue((store) => store.source);
  const prevTrack = useQueue((store) =>
    store.currentIndex != null && store.currentIndex > 0
      ? store.queue[store.currentIndex - 1]
      : null,
  );
  const nextTrack = useQueue((store) =>
    store.currentIndex != null && store.currentIndex < store.queue.length - 1
      ? store.queue[store.currentIndex + 1]
      : null,
  );
  const isRadio = !!playingTrack?.isRadio;
  const isPodcast = playingTrack?.source === "podcast";
  const podcastSeries = isPodcast ? playingTrack?.podcastSeries : null;
  // biome-ignore lint/suspicious/noExplicitAny: prevent Expo Router TS2590 union explosion
  const sourceHref = useMemo<any>(() => {
    if (!source?.id) return null;
    switch (source.type) {
      case "album":
        return `/albums/${source.id}`;
      case "playlist":
        return `/playlists/${source.id}`;
      case "artist":
        return `/artists/${source.id}`;
      case "folder":
        return {
          pathname: "/folders/[id]",
          params: { id: source.id, name: source.name },
        };
      default:
        return null;
    }
  }, [source]);

  const headerContext = useMemo(() => {
    if (isRadio) {
      return {
        type: t("app.player.sourceType.radio", { defaultValue: "LIVE RADIO" }),
        name:
          playingTrack?.title ||
          t("app.player.radioTitle", { defaultValue: "Radio Station" }),
        href: null,
      };
    }
    if (isPodcast) {
      return {
        type: t("app.player.sourceType.podcast", {
          defaultValue: "PLAYING FROM PODCAST",
        }),
        name: podcastSeries?.name || playingTrack?.title || "Podcast",
        href: podcastSeries?.uuid
          ? ({
              pathname: "/podcast-series/[id]",
              params: { id: podcastSeries.uuid, name: podcastSeries.name },
              // biome-ignore lint/suspicious/noExplicitAny: prevent Expo Router TS2590 union explosion
            } as any)
          : null,
      };
    }
    if (source?.type) {
      return {
        type: t(`app.player.playingFrom.${source.type}`, {
          defaultValue: `PLAYING FROM ${source.type.toUpperCase()}`,
        }),
        name: source.name,
        href: sourceHref,
      };
    }
    if (playingTrack?.album) {
      return {
        type: t("app.player.playingFrom.album", {
          defaultValue: "PLAYING FROM ALBUM",
        }),
        name: playingTrack.album,
        href: playingTrack.albumId
          ? // biome-ignore lint/suspicious/noExplicitAny: prevent Expo Router TS2590 union explosion
            (`/albums/${playingTrack.albumId}` as any)
          : null,
      };
    }
    if (playingTrack?.artist) {
      return {
        type: t("app.player.playingFrom.artist", {
          defaultValue: "PLAYING FROM ARTIST",
        }),
        name: playingTrack.artist,
        href: playingTrack.artistId
          ? // biome-ignore lint/suspicious/noExplicitAny: prevent Expo Router TS2590 union explosion
            (`/artists/${playingTrack.artistId}` as any)
          : null,
      };
    }
    return {
      type: t("app.player.nowPlaying", { defaultValue: "NOW PLAYING" }),
      name: "TnK Music",
      href: null,
    };
  }, [isRadio, isPodcast, source, sourceHref, playingTrack, podcastSeries, t]);

  const headerTextShadow = {
    textShadowColor: "rgba(0,0,0,0.5)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  } as const;

  const playerPalette = useMemo(() => {
    return curateArtworkPalette(colors, playingArtwork);
  }, [colors, playingArtwork]);

  const audioInfo = useMemo(() => {
    return identifyAudioQuality(playingTrack);
  }, [playingTrack]);

  useEffect(() => {
    if (playingTrack?.id) {
      AudioMetadataService.enrichTrackIfNeeded(playingTrack);
    }
  }, [playingTrack?.id, playingTrack?.bitDepth, playingTrack?.samplingRate]);
  const addFavoritePodcast = usePodcasts((store) => store.addFavoritePodcast);
  const removeFavoritePodcast = usePodcasts(
    (store) => store.removeFavoritePodcast,
  );
  const isPodcastFavorite = usePodcasts((store) =>
    podcastSeries
      ? store.favoritePodcasts.some((fav) => fav.uuid === podcastSeries.uuid)
      : false,
  );
  const canSkipNext =
    !isRadio &&
    (repeatMode !== "off" ||
      (currentIndex != null && currentIndex < queueLength - 1));
  const canSkipPrevious =
    !isRadio &&
    (repeatMode !== "off" || (currentIndex != null && currentIndex > 0));
  const [coverArea, setCoverArea] = useState({ width: 0, height: 0 });
  const coverSize = Math.max(
    0,
    Math.min(coverArea.width - 48, coverArea.height),
  );
  const lyricsSource = useApp((s) => s.lyricsSource);
  const lyricsKeepScreenOn = useApp((s) => s.lyricsKeepScreenOn);
  const inlineLyricsEnabled = useApp((s) => s.playerInlineLyrics);
  const _setPlayerInlineLyrics = useApp((s) => s.setPlayerInlineLyrics);
  const podcastPlaybackRate = useApp((s) => s.podcastPlaybackRate);
  const showPlayerRating = useApp((s) => s.showPlayerRating);
  const showPlayerAudioQuality = useApp((s) => s.showPlayerAudioQuality);
  const showRating =
    showPlayerRating && capabilities.setRating && !isRadio && !isPodcast;
  const {
    lyrics,
    hasKaraoke,
    layers,
    isLoading: lyricsLoading,
  } = useSyncedLyrics(playingTrack);
  const hasSyncedLyrics = isSyncedLyrics(lyrics);
  // The toggle preference survives tracks that have no lyrics to show: the
  // cover comes back on its own and the inline view returns with the next
  // track that does have them. Loading counts as "can show" so skipping tracks
  // doesn't bounce back to the cover for the length of each fetch.
  const canShowInlineLyrics =
    lyricsSource !== "off" &&
    !isRadio &&
    !isPodcast &&
    (hasLyricContent(lyrics) || lyricsLoading);
  const showInlineLyrics = inlineLyricsEnabled && canShowInlineLyrics;
  const coverTranslateX = useSharedValue(0);

  // LyricsBody renders every line un-virtualized inside a MaskedView, so it is
  // mounted only while visible — kept alive through the fade-out, then dropped.
  // The focus check covers the full-screen /lyrics route, which leaves the
  // player mounted underneath: without it both instances would re-render their
  // whole line list on every line advance.
  const isFocused = useIsFocused();
  const [lyricsMounted, setLyricsMounted] = useState(showInlineLyrics);
  const lyricsOpacity = useSharedValue(showInlineLyrics ? 1 : 0);
  const coverOpacity = useSharedValue(showInlineLyrics ? 0 : 1);

  useEffect(() => {
    if (showInlineLyrics) setLyricsMounted(true);
    lyricsOpacity.value = withTiming(showInlineLyrics ? 1 : 0, {
      duration: LYRICS_FADE_MS,
    });
    coverOpacity.value = withTiming(
      showInlineLyrics ? 0 : 1,
      { duration: LYRICS_FADE_MS },
      (finished) => {
        if (finished && !showInlineLyrics) {
          scheduleOnRN(setLyricsMounted, false);
        }
      },
    );
  }, [showInlineLyrics, lyricsOpacity, coverOpacity]);

  const coverFadeStyle = useAnimatedStyle(() => ({
    opacity: coverOpacity.value,
  }));

  const lyricsFadeStyle = useAnimatedStyle(() => ({
    opacity: lyricsOpacity.value,
  }));

  const coverRowStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: coverTranslateX.value }],
  }));

  const coverPanGesture = usePanGesture({
    enabled: !showInlineLyrics,
    activeOffsetX: [-15, 15],
    failOffsetY: [-12, 12],
    onUpdate: (e) => {
      let tx = e.translationX;
      if (tx > 0 && !canSkipPrevious) return;
      if (tx < 0 && !canSkipNext) return;
      const max = coverArea.width + COVER_SWIPE_BUFFER;
      if (tx > max) tx = max;
      if (tx < -max) tx = -max;
      coverTranslateX.value = tx;
    },
    onDeactivate: (e) => {
      if (e.translationX <= -COVER_SWIPE_THRESHOLD && canSkipNext) {
        coverTranslateX.value = withTiming(
          -coverArea.width,
          { duration: 200 },
          (finished) => {
            if (finished) {
              coverTranslateX.value = 0;
              scheduleOnRN(skipNext);
            }
          },
        );
      } else if (e.translationX >= COVER_SWIPE_THRESHOLD && canSkipPrevious) {
        coverTranslateX.value = withTiming(
          coverArea.width,
          { duration: 200 },
          (finished) => {
            if (finished) {
              coverTranslateX.value = 0;
              scheduleOnRN(skipPrevious, { force: true });
            }
          },
        );
      } else {
        coverTranslateX.value = withTiming(0, { duration: 200 });
      }
    },
  });

  // Distinct tag from the /lyrics screen's: this screen stays mounted under it,
  // so a shared tag would let one screen's cleanup cancel the other's request.
  useKeepScreenAwake(
    lyricsKeepScreenOn && isPlaying && showInlineLyrics,
    "player-lyrics",
  );

  const handlePresentModalPress = useCallback(() => {
    actionsSheetRef.current?.present();
  }, []);

  const handlePlayPausePress = () => {
    togglePlayPause();
  };

  const handleNextPress = () => {
    skipNext();
  };

  const handlePreviousPress = () => {
    skipPrevious();
  };

  const handleSeekBackwardPress = () => {
    seekBy(-PODCAST_SEEK_BACKWARD_SECONDS);
  };

  const handleSeekForwardPress = () => {
    seekBy(PODCAST_SEEK_FORWARD_SECONDS);
  };

  const handleSpeedPress = () => {
    speedSheetRef.current?.present();
  };

  const handleFavoritePress = () => {
    if (!playingTrack?.id) return;
    const trackId = playingTrack.id;
    doFavorite.mutate(
      { id: trackId, song: playingTrack },
      {
        onSuccess: () => {
          toast.show({
            placement: "top",
            duration: TOAST_DURATION.default,
            render: () => (
              <Toast action="success">
                <ToastTitle>{t("app.shared.toastSuccessTitle")}</ToastTitle>
                <ToastDescription>
                  {t("app.tracks.favoriteSuccessMessage")}
                </ToastDescription>
              </Toast>
            ),
          });
        },
        onError: (_error) => {
          toast.show({
            placement: "top",
            duration: TOAST_DURATION.default,
            render: () => (
              <Toast action="error">
                <ToastTitle>{t("app.shared.toastErrorTitle")}</ToastTitle>
                <ToastDescription>
                  {t("app.tracks.favoriteErrorMessage")}
                </ToastDescription>
              </Toast>
            ),
          });
        },
      },
    );
  };

  const handleUnfavoritePress = () => {
    if (!playingTrack?.id) return;
    const trackId = playingTrack.id;
    doUnfavorite.mutate(
      { id: trackId, song: playingTrack },
      {
        onSuccess: () => {
          toast.show({
            placement: "top",
            duration: TOAST_DURATION.default,
            render: () => (
              <Toast action="success">
                <ToastTitle>{t("app.shared.toastSuccessTitle")}</ToastTitle>
                <ToastDescription>
                  {t("app.tracks.unfavoriteSuccessMessage")}
                </ToastDescription>
              </Toast>
            ),
          });
        },
        onError: (_error) => {
          toast.show({
            placement: "top",
            duration: TOAST_DURATION.default,
            render: () => (
              <Toast action="error">
                <ToastTitle>{t("app.shared.toastErrorTitle")}</ToastTitle>
                <ToastDescription>
                  {t("app.tracks.unfavoriteErrorMessage")}
                </ToastDescription>
              </Toast>
            ),
          });
        },
      },
    );
  };

  // Returns the mutation promise so StarRating can roll back its optimistic
  // fill when the save is rejected.
  const handleRatingChange = async (rating: number) => {
    if (!playingTrack?.id) return;
    try {
      await doSetRating.mutateAsync({ id: playingTrack.id, rating });
      toast.show({
        placement: "top",
        duration: TOAST_DURATION.default,
        render: () => (
          <Toast action="success">
            <ToastTitle>{t("app.shared.toastSuccessTitle")}</ToastTitle>
            <ToastDescription>
              {t("app.shared.rateSuccessMessage")}
            </ToastDescription>
          </Toast>
        ),
      });
    } catch (error) {
      toast.show({
        placement: "top",
        duration: TOAST_DURATION.default,
        render: () => (
          <Toast action="error">
            <ToastTitle>{t("app.shared.toastErrorTitle")}</ToastTitle>
            <ToastDescription>
              {t("app.shared.rateErrorMessage")}
            </ToastDescription>
          </Toast>
        ),
      });
      throw error;
    }
  };

  const handleAddFavoritePodcastPress = () => {
    actionsSheetRef.current?.dismiss();
    if (!podcastSeries) return;
    addFavoritePodcast(podcastSeries);
    toast.show({
      placement: "top",
      duration: TOAST_DURATION.default,
      render: () => (
        <Toast action="success">
          <ToastTitle>{t("app.shared.toastSuccessTitle")}</ToastTitle>
          <ToastDescription>
            {t("app.podcasts.addToFavoritesSuccessMessage")}
          </ToastDescription>
        </Toast>
      ),
    });
  };

  const handleRemoveFavoritePodcastPress = () => {
    actionsSheetRef.current?.dismiss();
    if (!podcastSeries) return;
    removeFavoritePodcast(podcastSeries.uuid);
    toast.show({
      placement: "top",
      duration: TOAST_DURATION.default,
      render: () => (
        <Toast action="success">
          <ToastTitle>{t("app.shared.toastSuccessTitle")}</ToastTitle>
          <ToastDescription>
            {t("app.podcasts.removeFromFavoritesSuccessMessage")}
          </ToastDescription>
        </Toast>
      ),
    });
  };

  const handleRepeatModePress = (newRepeatMode: typeof repeatMode) => {
    setRepeatMode(newRepeatMode);
  };

  const handleShufflePress = (enabled: boolean) => {
    setShuffle(enabled);
  };

  const handleOpenLyrics = useCallback(() => {
    router.push("/lyrics");
  }, [router]);

  return (
    <View style={{ flex: 1, backgroundColor: "#080808" }}>
      {/* Dynamic blurred atmospheric backdrop */}
      {playingArtwork ? (
        <Image
          source={{ uri: playingArtwork }}
          style={[
            StyleSheet.absoluteFill,
            { opacity: 0.35, transform: [{ scale: 1.25 }] },
          ]}
          blurRadius={70}
          contentFit="cover"
          transition={500}
        />
      ) : null}
      <LinearGradient
        colors={[
          playerPalette.darkAtmosphere,
          "rgba(8, 8, 8, 0.88)",
          "#080808",
        ]}
        locations={[0, 0.55, 1]}
        style={StyleSheet.absoluteFill}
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
        {/* Top Navigation */}
        <HStack
          className={cn(
            "items-center justify-between mb-4 px-6",
            !isTwoColumn && "mt-3",
          )}
        >
          <FadeOutScaleDown
            onPress={() => {
              if (router.canGoBack()) router.back();
              else router.replace("/");
            }}
            className="w-10 h-10 rounded-full bg-white/10 active:bg-white/20 items-center justify-center"
          >
            <ChevronDown size={22} color="white" />
          </FadeOutScaleDown>

          <VStack className="items-center flex-1 mx-3">
            <Text
              className="text-white/60 text-[11px] font-semibold uppercase tracking-widest text-center"
              numberOfLines={1}
              style={headerTextShadow}
            >
              {headerContext.type}
            </Text>
            {headerContext.href ? (
              <FadeOut
                onPress={() => {
                  if (headerContext.href) router.replace(headerContext.href);
                }}
                className="w-full"
              >
                <MovingText animate={isPlaying}>
                  <Text
                    className="text-white text-center text-sm font-bold tracking-wide"
                    style={headerTextShadow}
                  >
                    {headerContext.name}
                  </Text>
                </MovingText>
              </FadeOut>
            ) : (
              <MovingText animate={isPlaying}>
                <Text
                  className="text-white text-center text-sm font-bold tracking-wide"
                  style={headerTextShadow}
                >
                  {headerContext.name}
                </Text>
              </MovingText>
            )}
          </VStack>

          <ServerStatusIndicator
            icon="server"
            size={20}
            color="white"
            dotBorderColor="#18181B"
            testID="player-server-status-button"
            className="w-10 h-10 rounded-full bg-white/10 active:bg-white/20 items-center justify-center"
            onPress={() => serverDetailsSheetRef.current?.present()}
          />
        </HStack>
        <VStack className={cn("flex-1", isTwoColumn && "flex-row")}>
          <VStack className={cn("flex-1", isTwoColumn && "mr-4")}>
            <Box
              className="flex-1 overflow-hidden mb-4"
              onLayout={(e) =>
                setCoverArea({
                  width: e.nativeEvent.layout.width,
                  height: e.nativeEvent.layout.height,
                })
              }
            >
              {coverSize > 0 && (
                <Animated.View
                  style={[StyleSheet.absoluteFill, coverFadeStyle]}
                  pointerEvents={showInlineLyrics ? "none" : "auto"}
                >
                  <GestureDetector gesture={coverPanGesture}>
                    <Animated.View
                      style={[
                        { width: coverArea.width, height: coverArea.height },
                        coverRowStyle,
                      ]}
                    >
                      <Box
                        style={{
                          position: "absolute",
                          top: (coverArea.height - coverSize) / 2,
                          left: (coverArea.width - coverSize) / 2,
                        }}
                      >
                        <CoverSlot
                          track={playingTrack ?? null}
                          size={coverSize}
                          shadowColor={playerPalette.glowColor}
                        />
                      </Box>
                      <Box
                        style={{
                          position: "absolute",
                          top: (coverArea.height - coverSize) / 2,
                          left:
                            (coverArea.width - coverSize) / 2 - coverArea.width,
                        }}
                      >
                        <CoverSlot track={prevTrack} size={coverSize} />
                      </Box>
                      <Box
                        style={{
                          position: "absolute",
                          top: (coverArea.height - coverSize) / 2,
                          left:
                            (coverArea.width - coverSize) / 2 + coverArea.width,
                        }}
                      >
                        <CoverSlot track={nextTrack} size={coverSize} />
                      </Box>
                    </Animated.View>
                  </GestureDetector>
                </Animated.View>
              )}
              {lyricsMounted && isFocused && (
                <Animated.View
                  style={[StyleSheet.absoluteFill, lyricsFadeStyle]}
                  pointerEvents={showInlineLyrics ? "auto" : "none"}
                >
                  <LyricsBody
                    lyrics={lyrics}
                    layers={layers}
                    isLoading={lyricsLoading}
                  />
                </Animated.View>
              )}
            </Box>
            {/* The slot is reserved on every lyrics-capable track, whether or
                not this one has lyrics: letting it collapse would re-measure
                coverArea and resize the cover — a visible jump when lyrics
                land, when a track has none, or mid-fade while the next track's
                are still loading. */}
            {!isRadio &&
              !isPodcast &&
              lyricsSource !== "off" &&
              (showInlineLyrics || !hasSyncedLyrics ? (
                <Box className="h-12" />
              ) : (
                <CurrentLyricLine lyrics={lyrics} onPress={handleOpenLyrics} />
              ))}
          </VStack>
          <VStack className={cn(isTwoColumn && "flex-1 justify-center")}>
            <VStack className="px-6">
              <HStack className="items-center justify-between gap-x-4 mb-2">
                <VStack className="flex-1 mr-2">
                  <FadeOut
                    onPress={() => {
                      if (isPodcast) {
                        if (!playingTrack?.id) return;
                        router.replace({
                          pathname: "/podcasts/[id]",
                          params: {
                            id: playingTrack.id,
                            uuid: playingTrack.id,
                            name: playingTrack.title,
                            description: playingTrack.description,
                            imageUrl: playingTrack.artwork,
                            datePublished: playingTrack.datePublished,
                            duration: playingTrack.duration,
                            audioUrl: playingTrack.url,
                            websiteUrl: playingTrack.websiteUrl,
                            podcastSeries: JSON.stringify(
                              playingTrack.podcastSeries,
                            ),
                          },
                        });
                        return;
                      }
                      if (!playingTrack?.albumId) return;
                      router.replace(`/albums/${playingTrack.albumId}`);
                    }}
                  >
                    <MovingText animate={isPlaying}>
                      <Text className="text-white text-3xl font-bold font-heading tracking-tight mb-1">
                        {playingTrack?.title || t("app.player.unknownTitle")}
                      </Text>
                    </MovingText>
                  </FadeOut>
                  <FadeOut
                    onPress={() => {
                      if (isPodcast) {
                        if (!podcastSeries?.uuid) return;
                        router.replace({
                          pathname: "/podcast-series/[id]",
                          params: {
                            id: podcastSeries.uuid,
                            uuid: podcastSeries.uuid,
                            name: podcastSeries.name,
                            description: podcastSeries.description,
                            imageUrl: podcastSeries.imageUrl,
                            authorName: podcastSeries.authorName,
                            genres: podcastSeries.genres?.join(","),
                          },
                        });
                        return;
                      }
                      if (!playingTrack?.artistId) return;
                      router.replace(`/artists/${playingTrack.artistId}`);
                    }}
                  >
                    <Text
                      className="text-[#E4E4E7] text-[15px] font-medium leading-5 mb-0.5"
                      numberOfLines={1}
                    >
                      {playingTrack?.artist ||
                        (!isPodcast && !isRadio
                          ? t("app.shared.unknownArtist")
                          : "")}
                    </Text>
                  </FadeOut>
                  {playingTrack?.album && !isRadio && !isPodcast && (
                    <FadeOut
                      onPress={() => {
                        if (playingTrack?.albumId) {
                          router.replace(`/albums/${playingTrack.albumId}`);
                        }
                      }}
                    >
                      <Text
                        className="text-[#A1A1AA] text-sm font-normal"
                        numberOfLines={1}
                      >
                        {playingTrack.album}
                      </Text>
                    </FadeOut>
                  )}
                </VStack>
                <HStack className="items-center gap-x-3">
                  {!isRadio && isPodcast && podcastSeries && (
                    <AnimatedHeart
                      filled={isPodcastFavorite}
                      hitSlop={ICON_HIT_SLOP}
                      onPress={
                        isPodcastFavorite
                          ? handleRemoveFavoritePodcastPress
                          : handleAddFavoritePodcastPress
                      }
                    />
                  )}
                  {!isRadio && !isPodcast && (
                    <AnimatedHeart
                      testID="player-favorite-button"
                      filled={!!playingTrack?.starred}
                      hitSlop={ICON_HIT_SLOP}
                      onPress={
                        playingTrack?.starred
                          ? handleUnfavoritePress
                          : handleFavoritePress
                      }
                    />
                  )}
                  <FadeOutScaleDown
                    testID="player-menu-button"
                    onPress={handlePresentModalPress}
                    className="w-10 h-10 rounded-full bg-white/10 items-center justify-center active:bg-white/20"
                  >
                    <EllipsisVertical size={20} color="white" />
                  </FadeOutScaleDown>
                </HStack>
              </HStack>
              {!isRadio && showPlayerAudioQuality && audioInfo && (
                <VStack className="mt-1.5 mb-4 gap-y-2">
                  {/* Row 1: Technical Format & Specs ([FORMAT] [BIT DEPTH / BITRATE] [SAMPLE RATE] [LOSSLESS / LOSSY]) */}
                  <HStack className="items-center gap-x-2 flex-wrap gap-y-1.5">
                    {/* Format pill */}
                    {audioInfo.format &&
                      audioInfo.format !== "UNKNOWN" &&
                      audioInfo.format !== "AUDIO" && (
                      <Box className="px-3 py-1 rounded-full bg-purple-950/40 border border-purple-500/50 shadow-sm shadow-purple-500/10">
                        <Text className="text-[11px] font-bold text-purple-200 tracking-wider uppercase">
                          {audioInfo.format.toUpperCase()}
                        </Text>
                      </Box>
                    )}

                    {/* Bit-depth pill (verified lossless only) */}
                    {audioInfo.isLossless && audioInfo.bitDepthText && (
                      <Box className="px-3 py-1 rounded-full bg-zinc-900/60 border border-zinc-700/80">
                        <Text className="text-[11px] font-bold text-zinc-200 tracking-wider uppercase">
                          {audioInfo.bitDepthText}
                        </Text>
                      </Box>
                    )}

                    {/* Bitrate pill (lossy codecs when available) */}
                    {audioInfo.isLossy && audioInfo.bitRateText && (
                      <Box className="px-3 py-1 rounded-full bg-zinc-900/60 border border-zinc-700/80">
                        <Text className="text-[11px] font-bold text-zinc-300 tracking-wider">
                          {audioInfo.bitRateText}
                        </Text>
                      </Box>
                    )}

                    {/* Sample rate pill */}
                    {audioInfo.sampleRateText && (
                      <Box className="px-3 py-1 rounded-full bg-zinc-900/60 border border-zinc-700/80">
                        <Text className="text-[11px] font-bold text-zinc-200 tracking-wider">
                          {audioInfo.sampleRateText}
                        </Text>
                      </Box>
                    )}

                    {/* Lossless pill */}
                    {audioInfo.isLossless && (
                      <FadeOutScaleDown
                        testID="player-lossless-waveform-pill"
                        onPress={handleOpenLyrics}
                        className="active:opacity-80"
                      >
                        <HStack className="items-center px-3 py-1 rounded-full bg-purple-950/40 border border-purple-500/50 gap-x-1.5 shadow-sm shadow-purple-500/10">
                          <AudioLines size={13} color="#C084FC" />
                          <Text className="text-[11px] font-extrabold text-purple-300 tracking-wider uppercase">
                            LOSSLESS
                          </Text>
                        </HStack>
                      </FadeOutScaleDown>
                    )}

                    {/* Lossy pill */}
                    {audioInfo.isLossy && (
                      <Box className="px-2.5 py-1 rounded-full bg-zinc-800/40 border border-zinc-700/60">
                        <Text className="text-[11px] font-medium text-zinc-400 tracking-wider">
                          Lossy
                        </Text>
                      </Box>
                    )}

                    {/* Star Rating if enabled */}
                    {showRating && (
                      <Box className="ml-auto">
                        <StarRating
                          testID="player-star-rating"
                          value={playingTrack?.userRating ?? 0}
                          onChange={handleRatingChange}
                          size={16}
                          spacing={4}
                          emptyColor="rgba(255,255,255,0.4)"
                        />
                      </Box>
                    )}
                  </HStack>

                  {/* Row 2: Audio Quality & Playback Status ([HI-RES AUDIO] [ORIGINAL QUALITY] [SPATIAL]) */}
                  {(audioInfo.isHiRes ||
                    !!audioInfo.playbackQuality ||
                    audioInfo.isSpatial ||
                    audioInfo.isSurround) && (
                    <HStack className="items-center gap-x-2 flex-wrap gap-y-1.5">
                      {/* Hi-Res Audio */}
                      {audioInfo.isHiRes && (
                        <HStack className="items-center px-2.5 py-1 rounded-full bg-amber-950/40 border border-amber-500/70 gap-x-1.5 shadow-sm shadow-amber-500/20">
                          <Svg
                            width={14}
                            height={10}
                            viewBox="0 0 18 13"
                            fill="none"
                          >
                            <Rect
                              x="0.5"
                              y="0.5"
                              width="17"
                              height="12"
                              rx="1.5"
                              stroke="#F59E0B"
                              strokeWidth="1"
                              fill="#2A1705"
                            />
                            {/* H */}
                            <Path
                              d="M3.5 3.5v6M5.5 3.5v6M3.5 6.5h2"
                              stroke="#FDE68A"
                              strokeWidth="0.8"
                              strokeLinecap="round"
                            />
                            {/* R */}
                            <Path
                              d="M8 3.5v6M8 3.5h2a1.5 1.5 0 0 1 0 3H8M9.5 6.5L11.5 9.5"
                              stroke="#FDE68A"
                              strokeWidth="0.8"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                            {/* Audio wave accents */}
                            <Path
                              d="M13.5 4.5v4M15 5.5v2"
                              stroke="#F59E0B"
                              strokeWidth="0.8"
                              strokeLinecap="round"
                            />
                          </Svg>
                          <Text className="text-[11px] font-extrabold text-amber-300 tracking-wider">
                            HI-RES AUDIO
                          </Text>
                        </HStack>
                      )}

                      {/* Playback Quality: ORIGINAL QUALITY */}
                      {audioInfo.playbackQuality === "ORIGINAL QUALITY" && (
                        <HStack className="items-center px-3 py-1 rounded-full bg-emerald-950/40 border border-emerald-500/50 gap-x-1.5 shadow-sm shadow-emerald-500/10">
                          <Check size={13} color="#6EE7B7" strokeWidth={3} />
                          <Text className="text-[11px] font-extrabold text-emerald-300 tracking-wider uppercase">
                            ORIGINAL QUALITY
                          </Text>
                        </HStack>
                      )}

                      {/* Playback Quality: TRANSCODED */}
                      {audioInfo.playbackQuality === "TRANSCODED" && (
                        <HStack className="items-center px-3 py-1 rounded-full bg-amber-950/40 border border-amber-500/50 gap-x-1.5 shadow-sm shadow-amber-500/10">
                          <RefreshCw
                            size={12}
                            color="#FCD34D"
                            strokeWidth={2.5}
                          />
                          <Text className="text-[11px] font-extrabold text-amber-300 tracking-wider uppercase">
                            TRANSCODED
                          </Text>
                        </HStack>
                      )}

                      {/* Playback Quality: DOWNGRADED */}
                      {audioInfo.playbackQuality === "DOWNGRADED" && (
                        <HStack className="items-center px-3 py-1 rounded-full bg-rose-950/40 border border-rose-500/50 gap-x-1.5 shadow-sm shadow-rose-500/10">
                          <ArrowDownRight
                            size={13}
                            color="#FDA4AF"
                            strokeWidth={2.5}
                          />
                          <Text className="text-[11px] font-extrabold text-rose-300 tracking-wider uppercase">
                            DOWNGRADED
                          </Text>
                        </HStack>
                      )}

                      {/* Playback Quality: UNKNOWN */}
                      {audioInfo.playbackQuality === "UNKNOWN" && (
                        <Box className="px-3 py-1 rounded-full bg-zinc-800/40 border border-zinc-700/60">
                          <Text className="text-[11px] font-medium text-zinc-400 tracking-wider uppercase">
                            UNKNOWN
                          </Text>
                        </Box>
                      )}

                      {/* Dolby Atmos */}
                      {audioInfo.isAtmos && (
                        <HStack className="items-center gap-x-1.5">
                          <HStack className="items-center px-3 py-1 rounded-full bg-purple-950/50 border border-purple-500/70 gap-x-2 shadow-sm shadow-purple-500/20">
                            <Svg width={14} height={9} viewBox="0 0 28 18">
                              {/* Left D */}
                              <Path
                                d="M0 0 H10 C15 0 17 3.5 17 9 C17 14.5 15 18 10 18 H0 V0 Z M4.5 4 V14 H9.5 C12 14 13 12 13 9 C13 6 12 4 9.5 4 H4.5 Z"
                                fill="#C4B5FD"
                              />
                              {/* Right D */}
                              <Path
                                d="M28 0 H18 C13 0 11 3.5 11 9 C11 14.5 13 18 18 18 H28 V0 Z M23.5 4 V14 H18.5 C16 14 15 12 15 9 C15 6 16 4 18.5 4 H23.5 Z"
                                fill="#C4B5FD"
                              />
                            </Svg>
                            <Text className="text-[11px] font-extrabold text-purple-200 tracking-wider">
                              DOLBY ATMOS
                            </Text>
                          </HStack>
                          {audioInfo.channelsText && (
                            <Box className="px-2.5 py-1 rounded-full border border-purple-500/50 bg-purple-950/40">
                              <Text className="text-[11px] font-bold text-purple-200 tracking-wider">
                                {audioInfo.channelsText}
                              </Text>
                            </Box>
                          )}
                        </HStack>
                      )}

                      {/* Sony 360 Reality Audio */}
                      {audioInfo.is360RA && (
                        <HStack className="items-center gap-x-1.5">
                          <HStack className="items-center px-3 py-1 rounded-full bg-purple-950/50 border border-purple-500/70 gap-x-2 shadow-sm shadow-purple-500/20">
                            <Svg
                              width={14}
                              height={14}
                              viewBox="0 0 24 24"
                              fill="none"
                            >
                              <Circle cx="12" cy="12" r="3" fill="#C4B5FD" />
                              <Ellipse
                                cx="12"
                                cy="12"
                                rx="9"
                                ry="4.5"
                                stroke="#C4B5FD"
                                strokeWidth="1.5"
                                strokeLinecap="round"
                              />
                              <Ellipse
                                cx="12"
                                cy="12"
                                rx="4.5"
                                ry="9"
                                stroke="#A78BFA"
                                strokeWidth="1.2"
                                strokeLinecap="round"
                              />
                            </Svg>
                            <Text className="text-[11px] font-extrabold text-purple-200 tracking-wider">
                              360 REALITY AUDIO
                            </Text>
                            <Box className="w-[1px] h-3 bg-purple-400/40" />
                            <Text className="text-[10px] font-extrabold text-purple-300 tracking-wider uppercase">
                              SONY
                            </Text>
                          </HStack>
                          {audioInfo.channelsText && (
                            <Box className="px-2.5 py-1 rounded-full border border-purple-500/50 bg-purple-950/40">
                              <Text className="text-[11px] font-bold text-purple-200 tracking-wider">
                                {audioInfo.channelsText}
                              </Text>
                            </Box>
                          )}
                        </HStack>
                      )}

                      {/* MPEG-H 3D Audio (without Sony 360 metadata) */}
                      {audioInfo.isMpegh && (
                        <HStack className="items-center gap-x-1.5">
                          <HStack className="items-center px-3 py-1 rounded-full bg-purple-950/50 border border-purple-500/70 gap-x-2 shadow-sm shadow-purple-500/20">
                            <Svg
                              width={14}
                              height={14}
                              viewBox="0 0 24 24"
                              fill="none"
                            >
                              <Circle cx="12" cy="12" r="3" fill="#C4B5FD" />
                              <Ellipse
                                cx="12"
                                cy="12"
                                rx="9"
                                ry="4.5"
                                stroke="#C4B5FD"
                                strokeWidth="1.5"
                                strokeLinecap="round"
                              />
                              <Ellipse
                                cx="12"
                                cy="12"
                                rx="4.5"
                                ry="9"
                                stroke="#A78BFA"
                                strokeWidth="1.2"
                                strokeLinecap="round"
                              />
                            </Svg>
                            <Text className="text-[11px] font-extrabold text-purple-200 tracking-wider">
                              MPEG-H 3D AUDIO
                            </Text>
                          </HStack>
                          {audioInfo.channelsText && (
                            <Box className="px-2.5 py-1 rounded-full border border-purple-500/50 bg-purple-950/40">
                              <Text className="text-[11px] font-bold text-purple-200 tracking-wider">
                                {audioInfo.channelsText}
                              </Text>
                            </Box>
                          )}
                        </HStack>
                      )}

                      {/* DTS:X */}
                      {audioInfo.isDTSX && (
                        <HStack className="items-center gap-x-1.5">
                          <HStack className="items-center px-3 py-1 rounded-full bg-purple-950/50 border border-purple-500/70 gap-x-2">
                            <Text className="text-[11px] font-extrabold text-purple-200 tracking-wider">
                              DTS:X
                            </Text>
                          </HStack>
                          {audioInfo.channelsText && (
                            <Box className="px-2.5 py-1 rounded-full border border-purple-500/50 bg-purple-950/40">
                              <Text className="text-[11px] font-bold text-purple-200 tracking-wider">
                                {audioInfo.channelsText}
                              </Text>
                            </Box>
                          )}
                        </HStack>
                      )}

                      {/* Non-Spatial Surround Sound (5.1 or 7.1) */}
                      {!audioInfo.isSpatial &&
                        audioInfo.isSurround &&
                        audioInfo.surroundLabel && (
                          <HStack className="items-center px-3 py-1 rounded-full bg-purple-950/40 border border-purple-500/50 gap-x-1.5">
                            <Text className="text-[11px] font-bold text-purple-300 tracking-wider">
                              {audioInfo.surroundLabel}
                            </Text>
                          </HStack>
                        )}
                    </HStack>
                  )}
                </VStack>
              )}
              {!isRadio && (
                <PlaybackSlider
                  allowWaveform
                  playedColor={BRAND_COLORS.primary}
                  unplayedColor="#414047"
                  tickColor={BRAND_COLORS.primary}
                />
              )}
              {isRadio && <Box className="mb-6" />}
              <HStack
                className={
                  isRadio
                    ? "items-center justify-center my-3"
                    : "items-center justify-between my-3 px-2"
                }
              >
                {/* Podcasts swap shuffle/repeat — meaningless for an episode —
                    for the relative seeks, and demote prev/next episode to the
                    outer slots so the seeks sit under the thumb. */}
                {!isRadio && !isPodcast && (
                  <ShuffleToggle
                    active={shuffle}
                    hitSlop={ICON_HIT_SLOP}
                    size={22}
                    activeColor={BRAND_COLORS.primary}
                    onPress={() => handleShufflePress(!shuffle)}
                  />
                )}
                {!isRadio && (
                  <FadeOut
                    testID="player-previous-button"
                    onPress={handlePreviousPress}
                    hitSlop={ICON_HIT_SLOP}
                    className="p-2 active:opacity-70"
                  >
                    <SkipBack
                      size={isPodcast ? 30 : 32}
                      color="white"
                      fill="white"
                    />
                  </FadeOut>
                )}
                {isPodcast && (
                  <PodcastSeekButton
                    testID="player-seek-backward-button"
                    direction="backward"
                    seconds={PODCAST_SEEK_BACKWARD_SECONDS}
                    onPress={handleSeekBackwardPress}
                  />
                )}
                <PlayPauseButton
                  testID="player-play-pause-button"
                  isPlaying={isPlaying}
                  onPress={handlePlayPausePress}
                  size={72}
                  iconSize={32}
                  color="#FFFFFF"
                  style={{
                    backgroundColor: BRAND_COLORS.primary,
                    shadowColor: BRAND_COLORS.primary,
                    shadowOffset: { width: 0, height: 8 },
                    shadowOpacity: 0.45,
                    shadowRadius: 18,
                    elevation: 10,
                  }}
                />
                {isPodcast && (
                  <PodcastSeekButton
                    testID="player-seek-forward-button"
                    direction="forward"
                    seconds={PODCAST_SEEK_FORWARD_SECONDS}
                    onPress={handleSeekForwardPress}
                  />
                )}
                {!isRadio && (
                  <FadeOut
                    testID="player-next-button"
                    onPress={handleNextPress}
                    hitSlop={ICON_HIT_SLOP}
                    className="p-2 active:opacity-70"
                  >
                    <SkipForward
                      size={isPodcast ? 30 : 32}
                      color="white"
                      fill="white"
                    />
                  </FadeOut>
                )}
                {!isRadio && !isPodcast && (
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
                )}
              </HStack>
              {!isRadio && <PlayerBookmarks />}
              <Box className="pb-2" />
              {isPodcast && (
                <HStack className="items-center justify-center my-3">
                  <FadeOut
                    testID="player-speed-button"
                    hitSlop={ICON_HIT_SLOP}
                    onPress={handleSpeedPress}
                    className="items-center justify-center px-4 py-2 rounded-full bg-white/10"
                    accessibilityLabel={t("app.player.playbackSpeed")}
                  >
                    <Text className="text-white font-bold text-sm">
                      {t("app.player.playbackSpeedValue", {
                        rate: podcastPlaybackRate,
                      })}
                    </Text>
                  </FadeOut>
                </HStack>
              )}
            </VStack>
          </VStack>
        </VStack>
      </VStack>
      <PlayerSheets
        actionsSheetRef={actionsSheetRef}
        speedSheetRef={speedSheetRef}
        lyricsPickerSheetRef={lyricsPickerSheetRef}
        playingTrack={playingTrack ?? null}
        hasKaraoke={hasKaraoke}
        onAddFavoritePodcast={handleAddFavoritePodcastPress}
        onRemoveFavoritePodcast={handleRemoveFavoritePodcastPress}
      />
      <AudioInformationSheet
        sheetRef={audioInfoSheetRef}
        track={playingTrack}
      />
      <ServerConnectionDetailsSheet sheetRef={serverDetailsSheetRef} />
    </View>
  );
}
