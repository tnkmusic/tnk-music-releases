import AudioLines from "lucide-react-native/dist/esm/icons/audio-lines.mjs";
import Circle from "lucide-react-native/dist/esm/icons/circle.mjs";
import CircleCheck from "lucide-react-native/dist/esm/icons/circle-check.mjs";
import PlusCircle from "lucide-react-native/dist/esm/icons/circle-plus.mjs";
import Download from "lucide-react-native/dist/esm/icons/download.mjs";
import EllipsisVertical from "lucide-react-native/dist/esm/icons/ellipsis-vertical.mjs";
import Heart from "lucide-react-native/dist/esm/icons/heart.mjs";
import Info from "lucide-react-native/dist/esm/icons/info.mjs";
import ListPlus from "lucide-react-native/dist/esm/icons/list-plus.mjs";
import ListStart from "lucide-react-native/dist/esm/icons/list-start.mjs";
import Pause from "lucide-react-native/dist/esm/icons/pause.mjs";
import Play from "lucide-react-native/dist/esm/icons/play.mjs";
import Star from "lucide-react-native/dist/esm/icons/star.mjs";
import { type ComponentType, memo, useCallback, useRef } from "react";
import { useTranslation } from "react-i18next";
import { GestureDetector, usePanGesture } from "react-native-gesture-handler";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { Uniwind } from "uniwind";
import AnimatedHeart from "@/components/AnimatedHeart";
import FadeOutScaleDown from "@/components/FadeOutScaleDown";
import ImageWithFallback from "@/components/ImageWithFallback";
import { Box } from "@/components/ui/box";
import { Heading } from "@/components/ui/heading";
import { HStack } from "@/components/ui/hstack";
import { Pressable } from "@/components/ui/pressable";
import { Text } from "@/components/ui/text";
import { VStack } from "@/components/ui/vstack";
import {
  useDownloadProgress,
  useIsTrackAvailableOffline,
} from "@/hooks/offline";
import { useIsCurrentTrack } from "@/hooks/player";
import { useIsOnline } from "@/hooks/useIsOnline";
import { selectionHaptic } from "@/services/haptics";
import { offlineDownloadService } from "@/services/offline";
import type { Child } from "@/services/openSubsonic/types";
import { playTracks } from "@/services/player";
import useApp, { type SwipeAction } from "@/stores/app";
import useOffline, { type OfflineStore } from "@/stores/offline";
import usePlaybackSession from "@/stores/playbackSession";
import useTrackSelection from "@/stores/trackSelection";
import { artworkUrl } from "@/utils/artwork";
import { childToTrack } from "@/utils/childToTrack";
import { formatDuration } from "@/utils/date";
import { niceBytes } from "@/utils/fileSize";
import { cn } from "@/utils/tailwind";
import { type TrackActionsApi, useTrackActions } from "./TrackActionsProvider";

// Distance (points) the row must travel before the action fires on release.
const SWIPE_THRESHOLD = 96;
// Cap the drag so the row can't be flung off-screen.
const MAX_TRANSLATE = 140;

// The lucide icon shown in the purple reveal panel, per action (matching the
// icons used in the track actions bottom sheet).
const SWIPE_ACTION_ICONS: Record<
  Exclude<SwipeAction, "off">,
  ComponentType<{ size?: number; color?: string; fill?: string }>
> = {
  addToQueue: ListPlus,
  playNext: ListStart,
  favorite: Heart,
  rate: Star,
  showInfo: Info,
  addToPlaylist: PlusCircle,
};

const runSwipeAction = (
  api: TrackActionsApi,
  action: Exclude<SwipeAction, "off">,
  track: Child,
) => {
  switch (action) {
    case "addToQueue":
      api.addToQueue(track);
      break;
    case "playNext":
      api.playNext(track);
      break;
    case "favorite":
      api.toggleFavorite(track);
      break;
    case "rate":
      api.rate(track);
      break;
    case "showInfo":
      api.showInfo(track);
      break;
    case "addToPlaylist":
      api.addToPlaylist(track);
      break;
  }
};

interface TrackListItemProps {
  track: Child;
  index: number;
  onPress?: (index: number, track: Child) => void;
  showIndex?: boolean;
  handleRemoveFromPlaylist?: (index: string) => void;
  className?: string;
  onPlayCallback?: () => void;
  showCoverArt?: boolean;
  showDuration?: boolean;
  disableFirstItemMargin?: boolean;
  // Opt out of the swipe gesture (e.g. inside a draggable list where a
  // horizontal pan would fight the reorder drag).
  disableSwipe?: boolean;
}

// Rendered in every track list — memoized so a parent re-render (favorite
// toggles, download progress, …) doesn't re-render all visible rows. Callers
// must pass referentially stable onPress/onPlayCallback handlers.
function TrackListItem({
  track,
  index,
  onPress,
  showIndex = false,
  handleRemoveFromPlaylist,
  className,
  onPlayCallback,
  showCoverArt = true,
  showDuration = false,
  disableFirstItemMargin = false,
  disableSwipe = false,
}: TrackListItemProps) {
  const [_white, gray300, black, purple500] = Uniwind.getCSSVariable([
    "--color-white",
    "--color-gray-300",
    "--color-black",
    "--color-purple-500",
  ]) as string[];
  const { t } = useTranslation();
  const isCurrentTrack = useIsCurrentTrack(track.id);
  const playbackState = usePlaybackSession((s) => s.playbackState);
  const isActivelyPlaying =
    isCurrentTrack &&
    (playbackState === "playing" || playbackState === "paused");
  const isTrackDownloaded = useIsTrackAvailableOffline(track.id);
  const liveProgress = useDownloadProgress(track.id);
  const queueIndex = useOffline(
    useCallback(
      (s: OfflineStore) => s.downloadQueue.findIndex((q) => q.id === track.id),
      [track.id],
    ),
  );
  const isActivelyDownloading = liveProgress?.status === "downloading";
  const isPaused = liveProgress?.status === "paused";
  const isQueued = liveProgress?.status === "pending" || queueIndex >= 0;
  const isDownloadingOrQueued =
    !isTrackDownloaded && (isActivelyDownloading || isPaused || isQueued);
  const isOnline = useIsOnline();
  const isUnavailableOffline = !isOnline && !isTrackDownloaded;
  const api = useTrackActions();
  // Two narrow selectors rather than one object: entering selection re-renders
  // every visible row once, but toggling a row after that must re-render only
  // the row that changed.
  const selectionActive = useTrackSelection((state) => state.active);
  const isSelected = useTrackSelection(
    (state) => !!state.selectedIds[track.id],
  );
  const swipeLeftAction = useApp((state) => state.swipeLeftAction);
  const swipeEnabled =
    swipeLeftAction !== "off" &&
    !disableSwipe &&
    !isUnavailableOffline &&
    !selectionActive;

  const translateX = useSharedValue(0);
  const crossedThreshold = useSharedValue(false);

  // Keep the worklet-facing gesture stable: read the latest action/track from a
  // ref instead of re-creating the pan gesture when they change.
  const swipeStateRef = useRef({ action: swipeLeftAction, track });
  swipeStateRef.current = { action: swipeLeftAction, track };

  const triggerSwipeAction = useCallback(() => {
    const { action, track: current } = swipeStateRef.current;
    if (action === "off") return;
    runSwipeAction(api, action, current);
  }, [api]);

  const panGesture = usePanGesture({
    activeOffsetX: [-15, 15],
    failOffsetY: [-12, 12],
    onUpdate: (e) => {
      let tx = e.translationX;
      if (tx < 0) tx = 0;
      if (tx > MAX_TRANSLATE) tx = MAX_TRANSLATE;
      translateX.value = tx;
      if (tx >= SWIPE_THRESHOLD && !crossedThreshold.value) {
        crossedThreshold.value = true;
        scheduleOnRN(selectionHaptic);
      } else if (tx < SWIPE_THRESHOLD && crossedThreshold.value) {
        crossedThreshold.value = false;
      }
    },
    onDeactivate: (e) => {
      if (e.translationX >= SWIPE_THRESHOLD) {
        scheduleOnRN(triggerSwipeAction);
      }
      crossedThreshold.value = false;
      translateX.value = withTiming(0, { duration: 180 });
    },
  });

  const foregroundStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));
  const revealStyle = useAnimatedStyle(() => ({ width: translateX.value }));

  const SwipeIcon =
    swipeLeftAction === "off" ? null : SWIPE_ACTION_ICONS[swipeLeftAction];
  // Only the heart is ever filled, and only once the track is already a
  // favorite — lucide defaults `fill` to "none", so this is inert elsewhere.
  const swipeIconFill =
    swipeLeftAction === "favorite" && track.starred ? black : "none";

  const handlePresentModalPress = () => {
    api.open(track, { index, handleRemoveFromPlaylist });
  };

  const handleFavoriteTogglePress = useCallback(() => {
    api.toggleFavorite(track);
  }, [api, track]);

  const handleTrackPress = () => {
    if (selectionActive) {
      useTrackSelection.getState().toggle(track);
      return;
    }
    if (onPress) {
      onPress(index, track);
    } else {
      playTracks([childToTrack(track)], 0);
    }
    if (onPlayCallback) {
      onPlayCallback();
    }
  };

  // Reaching the actions sheet without having to hit the ⋮ target (issue #195).
  // No offline gate needed: the Pressable is already `disabled` for unavailable
  // rows, and RN suppresses long-press along with press.
  const handleTrackLongPress = () => {
    if (selectionActive) {
      useTrackSelection.getState().toggle(track);
      return;
    }
    void selectionHaptic();
    handlePresentModalPress();
  };

  const rowBody = (
    <>
      <HStack className="items-center flex-1">
        {showIndex &&
          (isActivelyPlaying ? (
            <Box className="w-6 items-center justify-center mr-3">
              <AudioLines size={18} color="#8B5CF6" />
            </Box>
          ) : (
            <Text className="text-sm text-zinc-400 font-medium mr-3 w-6 text-center">
              {track.track || index + 1}
            </Text>
          ))}
        {showCoverArt && (
          <Box className="relative">
            <ImageWithFallback
              source={
                track.coverArt ? { uri: artworkUrl(track.coverArt) } : undefined
              }
              className="w-16 h-16 rounded-md aspect-square"
              alt="Track cover"
              fallback={
                <Box className="w-16 h-16 aspect-square rounded-md bg-[#1F1433] border border-purple-500/20 items-center justify-center">
                  <AudioLines size={24} color="#8B5CF6" />
                </Box>
              }
            />
          </Box>
        )}
        <VStack
          className={cn("flex-1", {
            "ml-4": showCoverArt,
          })}
        >
          <Heading
            testID="track-title"
            className={cn("text-white text-md font-normal mr-4", {
              "text-[#8B5CF6] font-semibold": isActivelyPlaying,
            })}
            numberOfLines={1}
          >
            {track.title}
          </Heading>
          {isDownloadingOrQueued ? (
            isActivelyDownloading ? (
              <VStack className="flex-1 mt-0.5">
                <Text numberOfLines={1} className="text-xs text-zinc-400">
                  {track.artist || t("app.shared.unknownArtist")}
                </Text>
                <Text
                  numberOfLines={1}
                  className="text-xs text-zinc-400 mt-0.5"
                >
                  {liveProgress?.totalBytes
                    ? `${niceBytes(liveProgress.downloadedBytes ?? Math.round((liveProgress.totalBytes * (liveProgress.progress || 0)) / 100))} / ${niceBytes(liveProgress.totalBytes)} • `
                    : ""}
                  {`${liveProgress?.progress ?? 0}%`}
                </Text>
                <Box className="w-full h-1 bg-white/10 rounded-full overflow-hidden mt-1.5">
                  <Box
                    className="h-full bg-[#8B5CF6] rounded-full"
                    style={{
                      width: `${Math.max(0, Math.min(100, liveProgress?.progress ?? 0))}%`,
                    }}
                  />
                </Box>
              </VStack>
            ) : isPaused ? (
              <VStack className="flex-1 mt-0.5">
                <Text numberOfLines={1} className="text-xs text-zinc-400">
                  {track.artist || t("app.shared.unknownArtist")}
                </Text>
                <Text
                  numberOfLines={1}
                  className="text-xs text-zinc-400 mt-0.5"
                >
                  Paused
                  {liveProgress?.totalBytes
                    ? ` • ${niceBytes(liveProgress.downloadedBytes ?? 0)} / ${niceBytes(liveProgress.totalBytes)}`
                    : ""}
                </Text>
                <Box className="w-full h-1 bg-white/10 rounded-full overflow-hidden mt-1.5">
                  <Box
                    className="h-full bg-zinc-600 rounded-full"
                    style={{
                      width: `${Math.max(0, Math.min(100, liveProgress?.progress ?? 0))}%`,
                    }}
                  />
                </Box>
              </VStack>
            ) : isQueued ? (
              <VStack className="flex-1 mt-0.5">
                <Text numberOfLines={1} className="text-xs text-zinc-400">
                  {track.artist || t("app.shared.unknownArtist")}
                </Text>
                <Text
                  numberOfLines={1}
                  className="text-xs text-zinc-400 mt-0.5"
                >
                  Waiting in queue
                  {queueIndex >= 0 ? ` • #${queueIndex + 1}` : ""}
                </Text>
              </VStack>
            ) : null
          ) : (
            <VStack className="flex-1">
              <HStack className="items-center flex-1">
                {track.explicitStatus === "explicit" && (
                  <Box className="flex items-center justify-center rounded-sm bg-primary-100 px-1 py-0.5 mr-2">
                    <Text className="text-black text-xs font-bold leading-none">
                      E
                    </Text>
                  </Box>
                )}
                {track.artist &&
                track.artist.toLowerCase() !== "various artists" ? (
                  <Text numberOfLines={1} className="text-xs text-zinc-400">
                    {track.artist}
                  </Text>
                ) : !track.artist ? (
                  <Text numberOfLines={1} className="text-xs text-zinc-400">
                    {t("app.shared.unknownArtist")}
                  </Text>
                ) : null}
              </HStack>
            </VStack>
          )}
        </VStack>
      </HStack>
      <HStack className="items-center">
        {isDownloadingOrQueued ? (
          isActivelyDownloading ? (
            <Pressable
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Pause download"
              onPress={(e) => {
                e.stopPropagation();
                offlineDownloadService.pauseTrack(track.id);
              }}
              className="w-8 h-8 rounded-full bg-white/10 items-center justify-center mr-2 active:bg-white/20"
            >
              <Pause size={13} color="white" />
            </Pressable>
          ) : isPaused ? (
            <Pressable
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Resume download"
              onPress={(e) => {
                e.stopPropagation();
                offlineDownloadService.resumeTrack(track.id);
              }}
              className="w-8 h-8 rounded-full bg-[#8B5CF6]/20 border border-[#8B5CF6]/40 items-center justify-center mr-2 active:bg-[#8B5CF6]/30"
            >
              <Play
                size={13}
                color="#8B5CF6"
                fill="#8B5CF6"
                className="ml-0.5"
              />
            </Pressable>
          ) : isQueued ? (
            <Box className="w-8 h-8 items-center justify-center mr-2">
              <Download size={16} color="#A1A1AA" />
            </Box>
          ) : null
        ) : (
          <>
            {showDuration && typeof track.duration === "number" && (
              <Text className="text-zinc-400 text-xs font-medium mr-3">
                {formatDuration(track.duration)}
              </Text>
            )}
            {track.starred && !showDuration && (
              <AnimatedHeart
                filled
                onPress={handleFavoriteTogglePress}
                disabled={isUnavailableOffline}
                className="mr-3"
              />
            )}
          </>
        )}
        {selectionActive ? (
          // Not pressable: the whole row toggles in selection mode, so a
          // separate tap target here would only be a smaller way to do the
          // same thing.
          <Box testID="track-selection-indicator">
            {isSelected ? (
              <CircleCheck size={24} color={purple500 ?? "#8B5CF6"} />
            ) : (
              <Circle size={24} color={gray300} />
            )}
          </Box>
        ) : (
          <FadeOutScaleDown
            testID="track-menu-button"
            onPress={handlePresentModalPress}
            disabled={isUnavailableOffline}
            disabledOpacity={0.8}
          >
            <EllipsisVertical color="#9CA3AF" size={18} />
          </FadeOutScaleDown>
        )}
      </HStack>
    </>
  );

  const pressable = (
    <Pressable
      onPress={isUnavailableOffline ? undefined : handleTrackPress}
      onLongPress={isUnavailableOffline ? undefined : handleTrackLongPress}
      disabled={isUnavailableOffline}
    >
      <HStack
        className={cn(
          "items-center justify-between",
          { "opacity-80": isUnavailableOffline },
          className,
        )}
      >
        {rowBody}
      </HStack>
    </Pressable>
  );

  if (!swipeEnabled) {
    return (
      <Box
        className={cn(
          // In selection mode the row's spacing moves from a margin to padding
          // so the highlight below can own the gap: a scanned list of dense
          // rows needs more than a 24px glyph on the far edge to read at a
          // glance, and a highlight that stops at the text leaves the rows
          // looking cramped. Split evenly, so the row keeps the height it had
          // and the list doesn't jump on entering selection.
          selectionActive ? "py-2" : "mb-4",
          { "mt-6": index === 0 && !disableFirstItemMargin },
          // Full-bleed and square-cornered: consecutive selected rows read as
          // one block rather than as a column of separate chips.
          { "bg-primary-600/40": isSelected },
        )}
      >
        {pressable}
      </Box>
    );
  }

  return (
    <GestureDetector gesture={panGesture}>
      <Box
        className={cn("relative overflow-hidden mb-4", {
          "mt-6": index === 0 && !disableFirstItemMargin,
        })}
      >
        <Animated.View
          style={[
            {
              position: "absolute",
              left: 0,
              top: 0,
              bottom: 0,
              backgroundColor: purple500 ?? "#8B5CF6",
              alignItems: "center",
              justifyContent: "center",
              overflow: "hidden",
            },
            revealStyle,
          ]}
        >
          {SwipeIcon && (
            <SwipeIcon size={24} color={black} fill={swipeIconFill} />
          )}
        </Animated.View>
        <Animated.View style={foregroundStyle}>{pressable}</Animated.View>
      </Box>
    </GestureDetector>
  );
}

export default memo(TrackListItem);
