// Mock MMKV-backed storage with an in-memory implementation
const mockStorageMap = new Map<string, string>();
jest.mock("@/config/storage", () => {
  const make = () => ({
    setItem: (k: string, v: string) => mockStorageMap.set(k, v),
    getItem: (k: string) => mockStorageMap.get(k) ?? null,
    removeItem: (k: string) => mockStorageMap.delete(k),
  });
  return {
    storage: {
      set: (k: string, v: string) => mockStorageMap.set(k, v),
      getString: (k: string) => mockStorageMap.get(k) ?? null,
      remove: (k: string) => mockStorageMap.delete(k),
    },
    zustandStorage: make(),
    createScopedStorage: () => make(),
    createDynamicScopedStorage: () => make(),
    getAuthScope: () => "scope",
  };
});

jest.mock("@/stores/auth", () => ({
  useAuthBase: { getState: () => ({ url: "u", username: "n" }) },
}));

import { isMiniPlayerVisibleState } from "@/hooks/player/useIsMiniPlayerVisible";
import usePlaybackSession from "@/stores/playbackSession";
import useQueue from "@/stores/queue";

describe("playbackSession store", () => {
  beforeEach(() => {
    mockStorageMap.clear();
    usePlaybackSession.getState().resetSession();
    useQueue.getState().clearQueue();
  });

  it("initializes with stopped state when queue is empty", () => {
    expect(usePlaybackSession.getState().isDismissed).toBe(false);
    expect(usePlaybackSession.getState().dismissedTrackId).toBeNull();
  });

  it("transitions to playing on onPlaybackStarted and clears dismissal", () => {
    // Manually set dismissed first
    usePlaybackSession.getState().dismissMiniPlayer("track-1");
    expect(usePlaybackSession.getState().isDismissed).toBe(true);
    expect(usePlaybackSession.getState().playbackState).toBe("dismissed");

    // Starting playback must clear dismissal and become playing
    usePlaybackSession.getState().onPlaybackStarted("track-2");
    expect(usePlaybackSession.getState().playbackState).toBe("playing");
    expect(usePlaybackSession.getState().isDismissed).toBe(false);
    expect(usePlaybackSession.getState().dismissedTrackId).toBeNull();
  });

  it("transitions from playing to paused on onPlaybackPaused", () => {
    usePlaybackSession.getState().onPlaybackStarted("track-1");
    expect(usePlaybackSession.getState().playbackState).toBe("playing");

    usePlaybackSession.getState().onPlaybackPaused();
    expect(usePlaybackSession.getState().playbackState).toBe("paused");
  });

  it("does not change to paused if playback was not playing", () => {
    usePlaybackSession.getState().setPlaybackState("stopped");
    usePlaybackSession.getState().onPlaybackPaused();
    expect(usePlaybackSession.getState().playbackState).toBe("stopped");

    usePlaybackSession.getState().setPlaybackState("restored");
    usePlaybackSession.getState().onPlaybackPaused();
    expect(usePlaybackSession.getState().playbackState).toBe("restored");
  });

  it("transitions to stopped on onPlaybackStopped", () => {
    usePlaybackSession.getState().onPlaybackStarted("track-1");
    usePlaybackSession.getState().onPlaybackStopped();
    expect(usePlaybackSession.getState().playbackState).toBe("stopped");
  });

  it("persists dismissal when user dismisses the mini player", () => {
    usePlaybackSession.getState().onPlaybackStarted("track-1");
    usePlaybackSession.getState().dismissMiniPlayer("track-1");

    expect(usePlaybackSession.getState().playbackState).toBe("dismissed");
    expect(usePlaybackSession.getState().isDismissed).toBe(true);
    expect(usePlaybackSession.getState().dismissedTrackId).toBe("track-1");
  });

  it("restores mini player when restoreMiniPlayer is called", () => {
    useQueue
      .getState()
      .setQueue(
        [{ id: "t1", url: "http://example.com/1.mp3", title: "Song 1" }],
        0,
      );

    usePlaybackSession.getState().dismissMiniPlayer("t1");
    expect(usePlaybackSession.getState().isDismissed).toBe(true);

    usePlaybackSession.getState().restoreMiniPlayer();
    expect(usePlaybackSession.getState().isDismissed).toBe(false);
    expect(usePlaybackSession.getState().playbackState).toBe("paused");
  });

  describe("isMiniPlayerVisibleState", () => {
    it("returns false on routes that hide the player", () => {
      expect(isMiniPlayerVisibleState("/player", "playing", false, true)).toBe(
        false,
      );
      expect(isMiniPlayerVisibleState("/lyrics", "playing", false, true)).toBe(
        false,
      );
    });

    it("returns false when there is no track", () => {
      expect(isMiniPlayerVisibleState("/home", "playing", false, false)).toBe(
        false,
      );
    });

    it("returns false when dismissed", () => {
      expect(isMiniPlayerVisibleState("/home", "playing", true, true)).toBe(
        false,
      );
    });

    it("returns false on cold launch when restored and inactive", () => {
      expect(isMiniPlayerVisibleState("/home", "restored", false, true)).toBe(
        false,
      );
    });

    it("returns false when stopped", () => {
      expect(isMiniPlayerVisibleState("/home", "stopped", false, true)).toBe(
        false,
      );
    });

    it("returns true when actively playing", () => {
      expect(isMiniPlayerVisibleState("/home", "playing", false, true)).toBe(
        true,
      );
    });

    it("returns true when paused during active session", () => {
      expect(isMiniPlayerVisibleState("/home", "paused", false, true)).toBe(
        true,
      );
    });
  });
});
