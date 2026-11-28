import { usePathname } from "expo-router";
import {
  type PlaybackUIState,
  usePlaybackSession,
} from "@/stores/playbackSession";
import useQueue from "@/stores/queue";
import { hidesFloatingPlayer } from "@/utils/floatingPlayerRoutes";

export function isMiniPlayerVisibleState(
  pathname: string,
  playbackState: PlaybackUIState,
  isDismissed: boolean,
  hasTrack: boolean,
): boolean {
  if (hidesFloatingPlayer(pathname)) return false;
  if (!hasTrack || isDismissed) return false;
  return playbackState === "playing" || playbackState === "paused";
}

export function useIsMiniPlayerVisible(): boolean {
  const pathname = usePathname();
  const playbackState = usePlaybackSession((s) => s.playbackState);
  const isDismissed = usePlaybackSession((s) => s.isDismissed);
  const hasTrack = useQueue(
    (s) => s.currentIndex != null && s.queue.length > 0,
  );

  return isMiniPlayerVisibleState(
    pathname,
    playbackState,
    isDismissed,
    hasTrack,
  );
}
