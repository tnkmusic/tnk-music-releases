import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { zustandStorage } from "@/config/storage";
import useQueue from "@/stores/queue";
import createSelectors from "@/utils/createSelectors";

export type PlaybackUIState =
  | "playing"
  | "paused"
  | "stopped"
  | "dismissed"
  | "restored";

interface PlaybackSessionStore {
  playbackState: PlaybackUIState;
  isDismissed: boolean;
  dismissedTrackId: string | null;

  setPlaybackState: (state: PlaybackUIState) => void;
  onPlaybackStarted: (trackId?: string | null) => void;
  onPlaybackPaused: () => void;
  onPlaybackStopped: () => void;
  dismissMiniPlayer: (trackId?: string | null) => void;
  restoreMiniPlayer: () => void;
  resetSession: () => void;
}

const usePlaybackSessionBase = create<PlaybackSessionStore>()(
  persist(
    (set, get) => ({
      // On cold launch / fresh runtime, the initial in-memory state is "restored"
      // (or "stopped" if queue is empty), so the mini-player never shows stale
      // paused UI until the user actually plays a track or an active session is detected.
      playbackState: "restored",
      isDismissed: false,
      dismissedTrackId: null,

      setPlaybackState: (playbackState) => set({ playbackState }),

      onPlaybackStarted: (_trackId) =>
        set({
          playbackState: "playing",
          isDismissed: false,
          dismissedTrackId: null,
        }),

      onPlaybackPaused: () => {
        const { playbackState } = get();
        if (playbackState === "playing") {
          set({ playbackState: "paused" });
        }
      },

      onPlaybackStopped: () =>
        set({
          playbackState: "stopped",
        }),

      dismissMiniPlayer: (trackId) =>
        set({
          playbackState: "dismissed",
          isDismissed: true,
          dismissedTrackId: trackId ?? null,
        }),

      restoreMiniPlayer: () => {
        const hasTrack = !!useQueue.getState().getCurrent();
        set({
          isDismissed: false,
          dismissedTrackId: null,
          playbackState: hasTrack ? "paused" : "stopped",
        });
      },

      resetSession: () =>
        set({
          playbackState: "stopped",
          isDismissed: false,
          dismissedTrackId: null,
        }),
    }),
    {
      name: "playbackSession",
      storage: createJSONStorage(() => zustandStorage),
      // Only persist explicit user dismissal across app restarts.
      // playbackState remains runtime-only so cold restarts do not inherit stale "playing" or "paused" states.
      partialize: (state) => ({
        isDismissed: state.isDismissed,
        dismissedTrackId: state.dismissedTrackId,
      }),
      onRehydrateStorage: () => (state) => {
        if (!state) return;
        // If the user had explicitly swiped down to dismiss the mini-player,
        // keep it dismissed after rehydration.
        if (state.isDismissed) {
          state.playbackState = "dismissed";
        } else {
          const hasTrack = !!useQueue.getState().getCurrent();
          state.playbackState = hasTrack ? "restored" : "stopped";
        }
      },
    },
  ),
);

// Synchronize state once the queue store finishes hydration
if (useQueue?.persist) {
  if (!useQueue.persist.hasHydrated()) {
    useQueue.persist.onFinishHydration(() => {
      const { playbackState, isDismissed } = usePlaybackSessionBase.getState();
      if (playbackState === "playing") return;
      if (isDismissed) {
        usePlaybackSessionBase.setState({ playbackState: "dismissed" });
        return;
      }
      const hasTrack = !!useQueue.getState().getCurrent();
      usePlaybackSessionBase.setState({
        playbackState: hasTrack ? "restored" : "stopped",
      });
    });
  }
}

export const usePlaybackSession = createSelectors(usePlaybackSessionBase);
export default usePlaybackSessionBase;
