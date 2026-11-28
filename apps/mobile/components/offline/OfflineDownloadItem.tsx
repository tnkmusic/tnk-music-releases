import Check from "lucide-react-native/dist/esm/icons/check.mjs";
import Disc3 from "lucide-react-native/dist/esm/icons/disc-3.mjs";
import Download from "lucide-react-native/dist/esm/icons/download.mjs";
import EllipsisVertical from "lucide-react-native/dist/esm/icons/ellipsis-vertical.mjs";
import Pause from "lucide-react-native/dist/esm/icons/pause.mjs";
import Play from "lucide-react-native/dist/esm/icons/play.mjs";
import RotateCcw from "lucide-react-native/dist/esm/icons/rotate-ccw.mjs";
import { memo } from "react";
import FadeOutScaleDown from "@/components/FadeOutScaleDown";
import { Box } from "@/components/ui/box";
import { HStack } from "@/components/ui/hstack";
import { Image } from "@/components/ui/image";
import { Text } from "@/components/ui/text";
import { VStack } from "@/components/ui/vstack";
import { useDownloadProgress } from "@/hooks/offline";
import type { OfflineTrack, QueuedTrack } from "@/stores/offline";
import { artworkUrl } from "@/utils/artwork";
import { niceBytes } from "@/utils/fileSize";

export interface OfflineDownloadItemProps {
  item: OfflineTrack | QueuedTrack;
  queuePosition?: number;
  isDownloading?: boolean;
  isFailed?: boolean;
  onPress?: () => void;
  onMenuPress?: () => void;
  onPauseResumePress?: () => void;
  onRetryPress?: () => void;
  onCancelPress?: () => void;
}

function OfflineDownloadItemComponent({
  item,
  queuePosition,
  isDownloading,
  isFailed,
  onPress,
  onMenuPress,
  onPauseResumePress,
  onRetryPress,
  onCancelPress,
}: OfflineDownloadItemProps) {
  const liveProgress = useDownloadProgress(item.id);
  const currentStatus = isFailed
    ? "failed"
    : (liveProgress?.status ?? (isDownloading ? "downloading" : "downloaded"));

  const isPaused = currentStatus === "paused";
  const isQueued = currentStatus === "pending";
  const isActivelyDownloading = currentStatus === "downloading";
  const isDownloadingItem = isActivelyDownloading || isPaused || isQueued;

  const progress = liveProgress?.progress ?? 0;
  const totalBytes =
    liveProgress?.totalBytes ||
    (item.size && item.size > 0 ? item.size : undefined);
  const downloadedBytes =
    liveProgress?.downloadedBytes ||
    (totalBytes && progress > 0
      ? Math.round((totalBytes * progress) / 100)
      : undefined);
  const speed = liveProgress?.speed;

  return (
    <VStack className="py-2.5">
      <FadeOutScaleDown
        onPress={isDownloadingItem ? undefined : onPress}
        disabled={isDownloadingItem}
        className="flex-row items-center justify-between"
      >
        {/* Left: Artwork + Title & Status */}
        <HStack className="items-center flex-1 mr-3">
          <Box className="w-14 h-14 rounded-xl overflow-hidden aspect-square bg-[#1F1433] items-center justify-center">
            {item.coverArt ? (
              <Image
                source={{ uri: artworkUrl(item.coverArt) }}
                className="w-full h-full"
                alt={item.title || "Track cover"}
              />
            ) : (
              <Disc3 size={24} color="#8B5CF6" />
            )}
          </Box>
          <VStack className="ml-3.5 flex-1 justify-center">
            <Text
              className="text-white font-semibold text-base leading-tight"
              numberOfLines={1}
            >
              {item.title}
            </Text>

            {/* States metadata */}
            {isActivelyDownloading ? (
              <VStack className="mt-1">
                <Text
                  className="text-zinc-400 text-xs leading-tight"
                  numberOfLines={1}
                >
                  Downloading • {progress}%
                </Text>
                {totalBytes ? (
                  <Text
                    className="text-zinc-400 text-xs mt-0.5 leading-tight"
                    numberOfLines={1}
                  >
                    {niceBytes(downloadedBytes ?? 0)} / {niceBytes(totalBytes)}
                    {speed && speed > 0 ? ` • ${niceBytes(speed)}/s` : ""}
                  </Text>
                ) : null}
              </VStack>
            ) : isPaused ? (
              <VStack className="mt-1">
                <Text className="text-zinc-400 text-xs leading-tight">
                  Paused
                </Text>
                {totalBytes ? (
                  <Text
                    className="text-zinc-400 text-xs mt-0.5 leading-tight"
                    numberOfLines={1}
                  >
                    {niceBytes(downloadedBytes ?? 0)} / {niceBytes(totalBytes)}
                  </Text>
                ) : null}
              </VStack>
            ) : isQueued ? (
              <Text className="text-zinc-400 text-xs mt-1 leading-tight">
                Waiting in queue
                {queuePosition !== undefined ? ` • #${queuePosition}` : ""}
              </Text>
            ) : currentStatus === "failed" ? (
              <Text className="text-red-400 text-xs mt-1 leading-tight">
                {liveProgress?.error
                  ? `Failed: ${liveProgress.error}`
                  : "Download failed"}
              </Text>
            ) : (
              <Text
                className="text-zinc-400 text-xs mt-1 leading-tight"
                numberOfLines={1}
              >
                {item.size
                  ? `Completed • ${niceBytes(item.size)}`
                  : "Completed"}
              </Text>
            )}
          </VStack>
        </HStack>

        {/* Right side controls */}
        {isActivelyDownloading || isPaused ? (
          <HStack className="items-center gap-x-2">
            <FadeOutScaleDown
              onPress={onPauseResumePress}
              className="w-8 h-8 rounded-full bg-[#181126] border border-[#8B5CF6]/30 items-center justify-center"
            >
              {isPaused ? (
                <Play size={12} color="#8B5CF6" fill="#8B5CF6" />
              ) : (
                <Pause size={12} color="#8B5CF6" fill="#8B5CF6" />
              )}
            </FadeOutScaleDown>
            {onMenuPress && (
              <FadeOutScaleDown onPress={onMenuPress} className="p-1 -mr-1">
                <EllipsisVertical size={20} color="#9CA3AF" />
              </FadeOutScaleDown>
            )}
          </HStack>
        ) : isQueued ? (
          <HStack className="items-center gap-x-2">
            <FadeOutScaleDown
              onPress={onCancelPress || onPauseResumePress}
              className="w-8 h-8 rounded-full bg-[#181126] border border-white/10 items-center justify-center"
            >
              <Download size={14} color="#9CA3AF" />
            </FadeOutScaleDown>
            {onMenuPress && (
              <FadeOutScaleDown onPress={onMenuPress} className="p-1 -mr-1">
                <EllipsisVertical size={20} color="#9CA3AF" />
              </FadeOutScaleDown>
            )}
          </HStack>
        ) : currentStatus === "failed" ? (
          <HStack className="items-center gap-x-2">
            {onRetryPress && (
              <FadeOutScaleDown
                onPress={onRetryPress}
                className="w-8 h-8 rounded-full bg-red-500/10 border border-red-500/30 items-center justify-center"
              >
                <RotateCcw size={14} color="#EF4444" />
              </FadeOutScaleDown>
            )}
            {onMenuPress && (
              <FadeOutScaleDown onPress={onMenuPress} className="p-1 -mr-1">
                <EllipsisVertical size={20} color="#9CA3AF" />
              </FadeOutScaleDown>
            )}
          </HStack>
        ) : (
          <HStack className="items-center">
            {/* Subtle Electric Purple Completed Checkmark */}
            <Box className="w-5 h-5 rounded-full bg-[#8B5CF6] items-center justify-center mr-3 shadow-sm">
              <Check size={12} color="#FFFFFF" strokeWidth={3} />
            </Box>
            {onMenuPress && (
              <FadeOutScaleDown onPress={onMenuPress} className="p-1 -mr-1">
                <EllipsisVertical size={20} color="#9CA3AF" />
              </FadeOutScaleDown>
            )}
          </HStack>
        )}
      </FadeOutScaleDown>

      {/* Real-time Progress Bar for active download */}
      {(isActivelyDownloading || isPaused) && (
        <Box className="w-full h-1 bg-white/[0.08] rounded-full overflow-hidden mt-2.5">
          <Box
            className="h-full bg-[#8B5CF6] rounded-full"
            style={{ width: `${Math.max(2, Math.min(100, progress))}%` }}
          />
        </Box>
      )}
    </VStack>
  );
}

export default memo(OfflineDownloadItemComponent);
