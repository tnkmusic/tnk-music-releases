import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { XMLValidator } from "fast-xml-parser";

const mockTnkWidget = {
  notifyReady: jest.fn(),
  updateNowPlaying: jest.fn((..._args: unknown[]) => Promise.resolve()),
  setIsPlaying: jest.fn((..._args: unknown[]) => Promise.resolve()),
  setPlaybackModes: jest.fn((..._args: unknown[]) => Promise.resolve()),
  setProgress: jest.fn((..._args: unknown[]) => Promise.resolve()),
  setImageHeaders: jest.fn((..._args: unknown[]) => Promise.resolve()),
  updateRecent: jest.fn((_json?: string) => Promise.resolve()),
};

const mockTogglePlayPause = jest.fn(() => Promise.resolve());
const mockPlayTracks = jest.fn((..._args: unknown[]) => true);
const mockSkipNext = jest.fn(() => Promise.resolve());
const mockSkipPrevious = jest.fn(() => Promise.resolve());
const mockCachedArtworkUri = jest.fn(
  (..._args: unknown[]) => undefined as string | undefined,
);
const mockEnsureArtworkCached = jest.fn((..._args: unknown[]) =>
  Promise.resolve(undefined as string | undefined),
);

let mockSnapshot = {
  playing: false,
  buffering: false,
  currentTime: 0,
  duration: 0,
};

const mockStateListeners = new Set<() => void>();
const mockProgressListeners = new Set<() => void>();
const mockQueueListeners = new Set<(state: typeof mockQueueState) => void>();
const mockHydrationListeners = new Set<() => void>();
const mockAuthListeners = new Set<(state: typeof mockAuthState) => void>();
const mockOfflineListeners = new Set<() => void>();
const mockHistoryListeners = new Set<
  (state: typeof mockHistoryState) => void
>();
const mockHistoryHydrationListeners = new Set<() => void>();
const mockRecentListeners = new Set<(state: typeof mockRecentState) => void>();
const mockRecentHydrationListeners = new Set<() => void>();
const mockQueryListeners = new Set<
  (event: { type?: string; query?: { queryKey?: unknown[] } }) => void
>();
const mockHeaderListeners = new Set<() => void>();
const mockAppStateListeners = new Set<(status: string) => void>();

let mockCurrentTrack: {
  id: string;
  url: string;
  title?: string;
  artist?: string;
  album?: string;
  albumId?: string;
  coverArt?: string;
  artwork?: string;
  duration?: number;
} | null = null;

const mockQueueState = {
  queue: [] as unknown[],
  currentIndex: null as number | null,
  shuffle: false,
  repeatMode: "off" as "off" | "all" | "one",
  getCurrent: () => mockCurrentTrack,
  setShuffle: jest.fn((enabled: boolean) => {
    mockQueueState.shuffle = enabled;
    for (const l of mockQueueListeners) l(mockQueueState);
  }),
  setRepeatMode: jest.fn((mode: "off" | "all" | "one") => {
    mockQueueState.repeatMode = mode;
    for (const l of mockQueueListeners) l(mockQueueState);
  }),
};

const mockAuthState = {
  isAuthenticated: true,
  url: "https://music.example.com",
  serverId: "srv-1",
};

const mockOfflineState = {
  offlineModeEnabled: false,
  tracks: {},
};

const mockHistoryState = {
  history: [] as Array<{
    id: string;
    title?: string;
    artist?: string;
    album?: string;
    albumId?: string;
    coverArt?: string;
    duration?: number;
    playedAt: number;
  }>,
};

const mockRecentState = {
  recentPlays: [] as Array<{
    id: string;
    title: string;
    type:
      | "album"
      | "artist"
      | "playlist"
      | "favorites"
      | "internetRadioStation";
    coverArt?: string;
    streamUrl?: string;
    source?: "server" | "radioBrowser";
  }>,
};

let mockCachedQueries: Array<{
  queryKey: unknown[];
  state: { data: unknown };
}> = [];
let mockHostHeaders: Record<string, Record<string, string>> = {};
const mockResolveOfflineArtwork = jest.fn(
  (..._args: unknown[]) => null as string | null,
);

jest.mock("@/config/queryClient", () => ({
  queryClient: {
    getQueryCache: () => ({
      findAll: ({ queryKey }: { queryKey: unknown[] }) =>
        mockCachedQueries.filter((q) => q.queryKey[0] === queryKey[0]),
      subscribe: (
        cb: (event: {
          type?: string;
          query?: { queryKey?: unknown[] };
        }) => void,
      ) => {
        mockQueryListeners.add(cb);
        return () => mockQueryListeners.delete(cb);
      },
    }),
  },
}));

jest.mock("@/services/player", () => ({
  togglePlayPause: () => mockTogglePlayPause(),
  playTracks: (...args: unknown[]) => mockPlayTracks(...args),
  skipNext: () => mockSkipNext(),
  skipPrevious: () => mockSkipPrevious(),
}));

jest.mock("@/services/lockScreenArtwork", () => ({
  cachedArtworkUri: (...args: unknown[]) => mockCachedArtworkUri(...args),
  ensureArtworkCached: (...args: unknown[]) => mockEnsureArtworkCached(...args),
}));

jest.mock("@/utils/childToTrack", () => ({
  childToTrack: (child: Record<string, unknown>) => ({
    id: child.id,
    url: `https://music.example.com/rest/stream?id=${String(child.id)}`,
    title: child.title ?? "Unknown",
    artist: child.artist ?? "",
    album: child.album ?? "",
    albumId: child.albumId,
    coverArt: child.coverArt,
    artwork: child.coverArt
      ? `https://music.example.com/rest/getCoverArt?id=${String(child.coverArt)}`
      : undefined,
    duration: child.duration,
  }),
}));

jest.mock("@/hooks/player/playbackSnapshot", () => ({
  getPlaybackSnapshot: () => mockSnapshot,
  subscribePlaybackState: (cb: () => void) => {
    mockStateListeners.add(cb);
    return () => mockStateListeners.delete(cb);
  },
  subscribePlaybackProgress: (cb: () => void) => {
    mockProgressListeners.add(cb);
    return () => mockProgressListeners.delete(cb);
  },
}));

jest.mock("@/services/serverHeaders", () => ({
  customHeaderHostMap: () => mockHostHeaders,
  subscribeCustomHeaders: (cb: () => void) => {
    mockHeaderListeners.add(cb);
    return () => mockHeaderListeners.delete(cb);
  },
}));

jest.mock("@/stores/queue", () => ({
  __esModule: true,
  default: Object.assign(
    {
      getState: () => mockQueueState,
      subscribe: (cb: (s: typeof mockQueueState) => void) => {
        mockQueueListeners.add(cb);
        return () => mockQueueListeners.delete(cb);
      },
    },
    {
      persist: {
        onFinishHydration: (cb: () => void) => {
          mockHydrationListeners.add(cb);
          return () => mockHydrationListeners.delete(cb);
        },
      },
    },
  ),
}));

jest.mock("@/stores/auth", () => ({
  __esModule: true,
  default: {
    getState: () => mockAuthState,
    subscribe: (cb: (s: typeof mockAuthState) => void) => {
      mockAuthListeners.add(cb);
      return () => mockAuthListeners.delete(cb);
    },
  },
}));

jest.mock("@/stores/offline", () => ({
  __esModule: true,
  default: {
    getState: () => mockOfflineState,
    subscribe: (cb: () => void) => {
      mockOfflineListeners.add(cb);
      return () => mockOfflineListeners.delete(cb);
    },
  },
}));

jest.mock("@/stores/playHistory", () => ({
  __esModule: true,
  default: Object.assign(
    {
      getState: () => mockHistoryState,
      subscribe: (cb: (s: typeof mockHistoryState) => void) => {
        mockHistoryListeners.add(cb);
        return () => mockHistoryListeners.delete(cb);
      },
    },
    {
      persist: {
        onFinishHydration: (cb: () => void) => {
          mockHistoryHydrationListeners.add(cb);
          return () => mockHistoryHydrationListeners.delete(cb);
        },
      },
    },
  ),
}));

jest.mock("@/stores/recentPlays", () => ({
  __esModule: true,
  default: Object.assign(
    {
      getState: () => mockRecentState,
      subscribe: (cb: (s: typeof mockRecentState) => void) => {
        mockRecentListeners.add(cb);
        return () => mockRecentListeners.delete(cb);
      },
    },
    {
      persist: {
        onFinishHydration: (cb: () => void) => {
          mockRecentHydrationListeners.add(cb);
          return () => mockRecentHydrationListeners.delete(cb);
        },
      },
    },
  ),
}));

jest.mock("@/utils/artwork", () => ({
  artworkUrl: (id: string, size?: number) =>
    `https://music.example.com/rest/getCoverArt?id=${id}&size=${size ?? 300}`,
  resolveOfflineTrackArtwork: (...args: unknown[]) =>
    mockResolveOfflineArtwork(...args),
}));

import {
  AppState,
  DeviceEventEmitter,
  NativeModules,
  Platform,
} from "react-native";
import {
  __resetWidgetForTests,
  buildRecentWidgetItems,
  deepLinkFor,
  initWidget,
} from "@/services/widget";

function emitAll<T>(set: Set<(arg: T) => void>, arg: T): void {
  for (const listener of set) {
    listener(arg);
  }
}

describe("TnK Music widget bridge (services/widget.ts)", () => {
  const originalPlatformOs = Platform.OS;
  let addAppStateSpy: jest.SpyInstance | undefined;

  beforeAll(() => {
    Object.defineProperty(Platform, "OS", {
      configurable: true,
      get: () => "android",
    });
    addAppStateSpy = jest
      .spyOn(AppState, "addEventListener")
      .mockImplementation((_type, handler) => {
        mockAppStateListeners.add(handler as (status: string) => void);
        return {
          remove: () =>
            mockAppStateListeners.delete(handler as (status: string) => void),
        } as ReturnType<typeof AppState.addEventListener>;
      });
  });

  afterAll(() => {
    addAppStateSpy?.mockRestore();
    Object.defineProperty(Platform, "OS", {
      configurable: true,
      get: () => originalPlatformOs,
    });
  });

  beforeEach(() => {
    __resetWidgetForTests();
    jest.clearAllMocks();
    (NativeModules as Record<string, unknown>).TnkWidget = mockTnkWidget;

    mockSnapshot = {
      playing: false,
      buffering: false,
      currentTime: 0,
      duration: 0,
    };
    mockCurrentTrack = null;
    mockQueueState.queue = [];
    mockQueueState.currentIndex = null;
    mockQueueState.shuffle = false;
    mockQueueState.repeatMode = "off";
    mockAuthState.isAuthenticated = true;
    mockAuthState.url = "https://music.example.com";
    mockAuthState.serverId = "srv-1";
    mockHistoryState.history = [];
    mockRecentState.recentPlays = [];
    mockCachedQueries = [];
    mockHostHeaders = {};
    mockResolveOfflineArtwork.mockReturnValue(null);
    mockCachedArtworkUri.mockReturnValue(undefined);
    mockEnsureArtworkCached.mockResolvedValue(undefined);
  });

  afterEach(() => {
    __resetWidgetForTests();
  });

  it("initializes TnkWidget once and pushes genuine empty state only when queue and history are empty", () => {
    initWidget();
    initWidget();

    expect(mockTnkWidget.notifyReady).toHaveBeenCalledTimes(1);
    expect(mockTnkWidget.setImageHeaders).toHaveBeenCalledTimes(1);
    expect(mockTnkWidget.updateNowPlaying).toHaveBeenCalledWith(
      "",
      "",
      "",
      "",
      "empty",
      false,
      false,
      "off",
      0,
      0,
    );
    expect(mockTnkWidget.updateRecent).toHaveBeenCalledWith("[]");
  });

  it("pushes live queue metadata, shuffle/repeat modes, and offline or mirrored local artwork", async () => {
    mockResolveOfflineArtwork.mockReturnValue(
      "file:///storage/emulated/0/cover.jpg",
    );
    mockCurrentTrack = {
      id: "tr-1",
      url: "https://music.example.com/stream/tr-1",
      title: "Midnight Groove",
      artist: "TnK Trio",
      album: "Velvet Nights",
      coverArt: "cov-99",
      duration: 215,
    };
    mockSnapshot = {
      playing: true,
      buffering: false,
      currentTime: 12,
      duration: 215,
    };
    mockQueueState.queue = [mockCurrentTrack];
    mockQueueState.currentIndex = 0;
    mockQueueState.shuffle = true;
    mockQueueState.repeatMode = "one";

    initWidget();

    expect(mockTnkWidget.updateNowPlaying).toHaveBeenCalledWith(
      "Midnight Groove",
      "TnK Trio",
      "Velvet Nights",
      "file:///storage/emulated/0/cover.jpg",
      "playing",
      true,
      true,
      "one",
      12,
      215,
    );

    // When online remote cover is not mirrored yet, it uses mirrored local copy once downloaded
    mockResolveOfflineArtwork.mockReturnValue(null);
    mockEnsureArtworkCached.mockResolvedValue(
      "file:///data/cache/lockscreen-artwork/abc",
    );
    mockCurrentTrack = {
      id: "tr-2",
      url: "https://music.example.com/stream/tr-2",
      title: "Electric Sky",
      artist: "Nova",
      album: "Horizon",
      coverArt: "cov-100",
      duration: 190,
    };
    mockSnapshot = {
      playing: true,
      buffering: false,
      currentTime: 0,
      duration: 190,
    };
    mockQueueState.queue = [mockCurrentTrack];
    emitAll(mockQueueListeners, mockQueueState);

    expect(mockEnsureArtworkCached).toHaveBeenCalledWith(
      "https://music.example.com/rest/getCoverArt?id=cov-100&size=600",
    );

    mockCachedArtworkUri.mockReturnValue(
      "file:///data/cache/lockscreen-artwork/abc",
    );
    await Promise.resolve();
    await Promise.resolve();

    expect(mockTnkWidget.updateNowPlaying).toHaveBeenLastCalledWith(
      "Electric Sky",
      "Nova",
      "Horizon",
      "file:///data/cache/lockscreen-artwork/abc",
      "playing",
      true,
      true,
      "one",
      0,
      190,
    );
  });

  it("distinguishes buffering/loading from paused and playing states", () => {
    mockCurrentTrack = {
      id: "tr-buf",
      url: "https://music.example.com/stream/tr-buf",
      title: "Nebula",
      artist: "Orbit",
      duration: 210,
    };
    mockSnapshot = {
      playing: false,
      buffering: true,
      currentTime: 0,
      duration: 210,
    };
    mockQueueState.queue = [mockCurrentTrack];
    mockQueueState.currentIndex = 0;

    initWidget();
    expect(mockTnkWidget.updateNowPlaying).toHaveBeenLastCalledWith(
      "Nebula",
      "Orbit",
      "",
      "",
      "loading",
      false,
      false,
      "off",
      0,
      210,
    );

    mockSnapshot = { ...mockSnapshot, playing: true, buffering: false };
    emitAll(mockStateListeners, undefined);
    expect(mockTnkWidget.setIsPlaying).toHaveBeenLastCalledWith(
      true,
      "playing",
    );

    mockSnapshot = { ...mockSnapshot, playing: false, buffering: false };
    emitAll(mockStateListeners, undefined);
    expect(mockTnkWidget.setIsPlaying).toHaveBeenLastCalledWith(
      false,
      "paused",
    );
  });

  it("displays real last played track when queue is empty and plays it when user presses play", () => {
    mockHistoryState.history = [
      {
        id: "hist-1",
        title: "Amber Lights",
        artist: "Kiran",
        album: "Nightline",
        albumId: "alb-77",
        coverArt: "cov-77",
        duration: 240,
        playedAt: Date.now(),
      },
    ];

    initWidget();

    expect(mockTnkWidget.updateNowPlaying).toHaveBeenCalledWith(
      "Amber Lights",
      "Kiran",
      "Nightline",
      "https://music.example.com/rest/getCoverArt?id=cov-77&size=600",
      "last_played",
      false,
      false,
      "off",
      0,
      240,
    );

    DeviceEventEmitter.emit("TnkWidgetControl", { action: "play_pause" });
    expect(mockPlayTracks).toHaveBeenCalledTimes(1);
    expect(mockTogglePlayPause).not.toHaveBeenCalled();
  });

  it("throttles progress ticks to 2+ seconds and dispatches play_pause, next, prev, shuffle, and repeat", () => {
    mockCurrentTrack = {
      id: "tr-2",
      url: "https://music.example.com/stream/tr-2",
      title: "Pulse",
      artist: "SynthLab",
      duration: 180,
    };
    mockSnapshot = {
      playing: true,
      buffering: false,
      currentTime: 10,
      duration: 180,
    };
    mockQueueState.queue = [mockCurrentTrack];
    mockQueueState.currentIndex = 0;

    initWidget();
    mockTnkWidget.setProgress.mockClear();
    mockTnkWidget.setIsPlaying.mockClear();
    mockTnkWidget.setPlaybackModes.mockClear();

    mockSnapshot = { ...mockSnapshot, currentTime: 11 };
    emitAll(mockProgressListeners, undefined);
    expect(mockTnkWidget.setProgress).not.toHaveBeenCalled();

    mockSnapshot = { ...mockSnapshot, currentTime: 12.4 };
    emitAll(mockProgressListeners, undefined);
    expect(mockTnkWidget.setProgress).toHaveBeenCalledWith(12.4, 180);

    mockSnapshot = { ...mockSnapshot, playing: false };
    emitAll(mockStateListeners, undefined);
    expect(mockTnkWidget.setIsPlaying).toHaveBeenCalledWith(false, "paused");

    DeviceEventEmitter.emit("TnkWidgetControl", { action: "play_pause" });
    DeviceEventEmitter.emit("TnkWidgetControl", { action: "next" });
    DeviceEventEmitter.emit("TnkWidgetControl", { action: "prev" });
    DeviceEventEmitter.emit("TnkWidgetControl", { action: "shuffle" });
    DeviceEventEmitter.emit("TnkWidgetControl", { action: "repeat" });

    expect(mockTogglePlayPause).toHaveBeenCalledTimes(1);
    expect(mockSkipNext).toHaveBeenCalledTimes(1);
    expect(mockSkipPrevious).toHaveBeenCalledTimes(1);
    expect(mockQueueState.setShuffle).toHaveBeenCalledWith(true);
    expect(mockQueueState.setRepeatMode).toHaveBeenCalledWith("all");

    DeviceEventEmitter.emit("TnkWidgetControl", { action: "repeat" });
    expect(mockQueueState.setRepeatMode).toHaveBeenLastCalledWith("one");
    DeviceEventEmitter.emit("TnkWidgetControl", { action: "repeat" });
    expect(mockQueueState.setRepeatMode).toHaveBeenLastCalledWith("off");
    expect(mockTnkWidget.setPlaybackModes).toHaveBeenLastCalledWith(
      true,
      "off",
    );
  });

  it("populates Recently Played exclusively with real artwork items, deduplicates titles, and handles query hydration ('added' + 'updated')", () => {
    mockHistoryState.history = [
      {
        id: "song-1",
        title: "Track One",
        album: "Echoes",
        albumId: "alb-echo",
        coverArt: "cov-echo",
        playedAt: 200,
      },
      {
        id: "song-2",
        title: "Track Two (Same Album)",
        album: "Echoes",
        albumId: "alb-echo",
        coverArt: "cov-echo",
        playedAt: 150,
      },
    ];
    mockRecentState.recentPlays = [
      { id: "favorites", title: "Favorites", type: "favorites" },
      {
        id: "no-cover-artist",
        title: "Missing Cover Artist",
        type: "artist",
      },
      {
        id: "rad-1",
        title: "Indie FM",
        type: "internetRadioStation",
        coverArt: "https://img.example.com/radio.png",
        source: "radioBrowser",
      },
    ];
    mockCachedQueries = [
      {
        queryKey: ["albumList2", { type: "recent" }],
        state: {
          data: {
            albumList2: {
              album: [
                { id: "alb-echo-dupe", name: "Echoes", coverArt: "cov-echo" },
                { id: "alb-2", name: "Solaris", coverArt: "cov-solaris" },
                { id: "alb-3", name: "Prism", coverArt: "cov-prism" },
              ],
            },
          },
        },
      },
    ];

    const items = buildRecentWidgetItems();
    expect(items).toHaveLength(4);
    expect(items.map((item) => item.title)).toEqual([
      "Echoes",
      "Indie FM",
      "Solaris",
      "Prism",
    ]);
    expect(items.every((item) => item.coverUrl.length > 0)).toBe(true);
    expect(JSON.stringify(items)).not.toContain("Favorites");
    expect(JSON.stringify(items)).not.toContain("wavio://");

    // Re-updates automatically on React Query hydrate ("added") without ever inventing Favorites
    mockHistoryState.history = [];
    mockRecentState.recentPlays = [
      { id: "favorites", title: "Favorites", type: "favorites" },
    ];
    mockCachedQueries = [];
    initWidget();
    expect(mockTnkWidget.updateRecent).toHaveBeenLastCalledWith("[]");
    mockTnkWidget.updateRecent.mockClear();

    mockCachedQueries = [
      {
        queryKey: ["recentlyPlayedSongs", { size: 20 }],
        state: {
          data: {
            songs: {
              song: [
                {
                  id: "srv-s1",
                  title: "Starlight",
                  album: "Origin",
                  albumId: "alb-origin",
                  coverArt: "cov-origin",
                },
              ],
            },
          },
        },
      },
    ];
    emitAll(mockQueryListeners, {
      type: "added",
      query: { queryKey: ["recentlyPlayedSongs", { size: 20 }] },
    });

    const pushed = JSON.parse(
      mockTnkWidget.updateRecent.mock.calls[0]?.[0] ?? "[]",
    ) as Array<{ title: string; deepLink: string; coverUrl: string }>;
    expect(pushed).toHaveLength(1);
    expect(pushed[0]?.title).toBe("Origin");
    expect(pushed[0]?.deepLink).toBe("tnk-music://albums/alb-origin");

    // Also responds cleanly when persisted playHistory finishes async hydration
    mockTnkWidget.updateRecent.mockClear();
    mockHistoryState.history = [
      {
        id: "hist-hyd-1",
        title: "Daybreak",
        album: "Horizon LP",
        albumId: "alb-horizon",
        coverArt: "cov-horizon",
        playedAt: Date.now(),
      },
    ];
    emitAll(mockHistoryHydrationListeners, undefined);
    const hydratedRecent = JSON.parse(
      mockTnkWidget.updateRecent.mock.calls[0]?.[0] ?? "[]",
    ) as Array<{ title: string }>;
    expect(hydratedRecent.map((item) => item.title)).toEqual([
      "Horizon LP",
      "Origin",
    ]);
  });

  it("clears now playing and recent tiles cleanly when unauthenticated", () => {
    mockCurrentTrack = {
      id: "tr-3",
      url: "https://music.example.com/stream/tr-3",
      title: "Track 3",
      artist: "Artist 3",
      coverArt: "cov-3",
      duration: 120,
    };
    mockRecentState.recentPlays = [
      { id: "favorites", title: "Favorites", type: "favorites" },
    ];

    initWidget();
    mockTnkWidget.updateNowPlaying.mockClear();
    mockTnkWidget.updateRecent.mockClear();

    mockAuthState.isAuthenticated = false;
    emitAll(mockAuthListeners, mockAuthState);

    expect(mockTnkWidget.updateNowPlaying).toHaveBeenLastCalledWith(
      "",
      "",
      "",
      "",
      "empty",
      false,
      false,
      "off",
      0,
      0,
    );
    expect(mockTnkWidget.updateRecent).toHaveBeenLastCalledWith("[]");
  });

  it("builds valid tnk-music:// deep links for recent items", () => {
    expect(deepLinkFor({ id: "alb-1", title: "Album", type: "album" })).toBe(
      "tnk-music://albums/alb-1",
    );
    expect(deepLinkFor({ id: "art-1", title: "Artist", type: "artist" })).toBe(
      "tnk-music://artists/art-1",
    );
    expect(
      deepLinkFor({ id: "pl-1", title: "Playlist", type: "playlist" }),
    ).toBe("tnk-music://playlists/pl-1");
    expect(
      deepLinkFor({ id: "favorites", title: "Favorites", type: "favorites" }),
    ).toBe("tnk-music://favorites");
  });
});

describe("TnK Music Android widgets config plugin (plugins/withWidgets.js)", () => {
  type DangerousModFn = (config: Record<string, unknown>) => unknown;

  function runPluginWithPkg(pkg: string) {
    const tmpRoot = fs.mkdtempSync(
      path.join(os.tmpdir(), "tnk-widget-plugin-"),
    );
    const mainDir = path.join(tmpRoot, "app", "src", "main");
    const resDir = path.join(mainDir, "res");
    const widgetDir = path.join(mainDir, "java", ...pkg.split("."), "widget");

    // Pre-seed legacy Wavio & old 4-widget files to confirm cleanup on incremental prebuilds
    fs.mkdirSync(path.join(resDir, "xml"), { recursive: true });
    fs.mkdirSync(path.join(resDir, "xml-v31"), { recursive: true });
    fs.mkdirSync(path.join(resDir, "layout"), { recursive: true });
    fs.mkdirSync(path.join(resDir, "drawable"), { recursive: true });
    fs.mkdirSync(widgetDir, { recursive: true });
    fs.writeFileSync(
      path.join(resDir, "xml", "widget_now_playing_info.xml"),
      "<old/>",
    );
    fs.writeFileSync(
      path.join(resDir, "xml", "widget_tnk_compact_info.xml"),
      "<old/>",
    );
    fs.writeFileSync(
      path.join(resDir, "layout", "widget_tnk_large.xml"),
      "<old/>",
    );
    fs.writeFileSync(
      path.join(resDir, "drawable", "ic_widget_logo.xml"),
      "<old/>",
    );
    fs.writeFileSync(
      path.join(widgetDir, "NowPlayingWidgetProvider.kt"),
      "old",
    );
    fs.writeFileSync(
      path.join(widgetDir, "TnkCompactWidgetProvider.kt"),
      "old",
    );
    fs.writeFileSync(
      path.join(widgetDir, "TnkStandardWidgetProvider.kt"),
      "old",
    );
    fs.writeFileSync(path.join(widgetDir, "TnkLargeWidgetProvider.kt"), "old");
    fs.writeFileSync(path.join(widgetDir, "WavioWidgetModule.kt"), "old");
    // Pre-seed another package's stale widget folder, unlisted drawable preview, and unlisted layout
    const legacyWavioWidgetDir = path.join(
      mainDir,
      "java",
      "com",
      "jmercier",
      "wavio",
      "widget",
    );
    fs.mkdirSync(legacyWavioWidgetDir, { recursive: true });
    fs.writeFileSync(
      path.join(legacyWavioWidgetDir, "NowPlayingWidgetProvider.kt"),
      "old",
    );
    fs.writeFileSync(
      path.join(resDir, "layout", "widget_tnk_duplicate_minimal.xml"),
      "<old/>",
    );
    fs.writeFileSync(
      path.join(resDir, "drawable", "tnk_widget_preview_compact.xml"),
      "<old/>",
    );

    const handlers: {
      dangerous?: DangerousModFn;
      manifest?: DangerousModFn;
      gradle?: DangerousModFn;
      mainApp?: DangerousModFn;
    } = {};

    jest.isolateModules(() => {
      jest.doMock("@expo/config-plugins", () => ({
        withDangerousMod: (
          cfg: Record<string, unknown>,
          [, fn]: [string, DangerousModFn],
        ) => {
          handlers.dangerous = fn;
          return cfg;
        },
        withAndroidManifest: (
          cfg: Record<string, unknown>,
          fn: DangerousModFn,
        ) => {
          handlers.manifest = fn;
          return cfg;
        },
        withAppBuildGradle: (
          cfg: Record<string, unknown>,
          fn: DangerousModFn,
        ) => {
          handlers.gradle = fn;
          return cfg;
        },
        withMainApplication: (
          cfg: Record<string, unknown>,
          fn: DangerousModFn,
        ) => {
          handlers.mainApp = fn;
          return cfg;
        },
      }));

      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const withWidgets = require("@/plugins/withWidgets");
      withWidgets({ android: { package: pkg } });
    });

    const manifestResult = {
      manifest: {
        application: [
          {
            receiver: [
              { $: { "android:name": ".widget.NowPlayingWidgetProvider" } },
              { $: { "android:name": ".widget.RecentPlaysWidgetProvider" } },
              {
                $: {
                  "android:name":
                    "com.jmercier.wavio.widget.NowPlayingWidgetProvider",
                },
              },
              {
                $: {
                  "android:name": `${pkg}.widget.TnkCompactWidgetProvider`,
                },
              },
              { $: { "android:name": ".widget.TnkCompactWidgetProvider" } },
              { $: { "android:name": ".widget.TnkStandardWidgetProvider" } },
              { $: { "android:name": ".widget.TnkLargeWidgetProvider" } },
              {
                $: { "android:name": ".custom.DuplicateAppWidget" },
                "intent-filter": [
                  {
                    action: [
                      {
                        $: {
                          "android:name":
                            "android.appwidget.action.APPWIDGET_UPDATE",
                        },
                      },
                    ],
                  },
                ],
                "meta-data": [
                  {
                    $: {
                      "android:name": "android.appwidget.provider",
                      "android:resource": "@xml/widget_old_info",
                    },
                  },
                ],
              },
              { $: { "android:name": ".other.UnrelatedReceiver" } },
            ],
          },
        ],
      },
    };
    const gradleResult = {
      contents:
        'android {}\ndependencies {\n    implementation("androidx.core:core-ktx:1.12.0")\n}\n',
    };
    const mainAppResult = {
      contents: `package ${pkg}\nimport com.facebook.react.PackageList\nimport ${pkg}.widget.WavioWidgetPackage\nimport ${pkg}.widget.TnkWidgetPackage\n\nclass MainApplication {\n  val packages = PackageList(this).packages.apply {\n              add(WavioWidgetPackage())\n              add(TnkWidgetPackage())\n  }\n}\n`,
    };

    const runModsOnce = () => {
      handlers.dangerous?.({
        android: { package: pkg },
        modRequest: { platformProjectRoot: tmpRoot },
      });
      handlers.manifest?.({
        android: { package: pkg },
        modResults: manifestResult,
      });
      handlers.gradle?.({
        android: { package: pkg },
        modResults: gradleResult,
      });
      handlers.mainApp?.({
        android: { package: pkg },
        modResults: mainAppResult,
      });
    };

    runModsOnce();
    runModsOnce();

    return {
      tmpRoot,
      resDir,
      widgetDir,
      manifestResult,
      gradleResult,
      mainAppResult,
    };
  }

  function walkXmlFiles(dir: string): string[] {
    const out: string[] = [];
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) out.push(...walkXmlFiles(full));
      else if (entry.name.endsWith(".xml")) out.push(full);
    }
    return out;
  }

  it("generates all 3 premium TnK widgets (Artwork First, Immersive Player, Minimal Now Playing), removes legacy/obsolete providers, and validates XML and Kotlin code", () => {
    const {
      tmpRoot,
      resDir,
      widgetDir,
      manifestResult,
      gradleResult,
      mainAppResult,
    } = runPluginWithPkg("com.tnk.music");

    try {
      // Legacy Wavio & superseded 4-widget files must be deleted
      expect(
        fs.existsSync(path.join(resDir, "xml", "widget_now_playing_info.xml")),
      ).toBe(false);
      expect(
        fs.existsSync(path.join(resDir, "xml", "widget_tnk_compact_info.xml")),
      ).toBe(false);
      expect(
        fs.existsSync(path.join(resDir, "layout", "widget_tnk_large.xml")),
      ).toBe(false);
      expect(
        fs.existsSync(path.join(resDir, "drawable", "ic_widget_logo.xml")),
      ).toBe(false);
      expect(
        fs.existsSync(path.join(widgetDir, "NowPlayingWidgetProvider.kt")),
      ).toBe(false);
      expect(
        fs.existsSync(path.join(widgetDir, "TnkCompactWidgetProvider.kt")),
      ).toBe(false);
      expect(
        fs.existsSync(path.join(widgetDir, "TnkStandardWidgetProvider.kt")),
      ).toBe(false);
      expect(
        fs.existsSync(path.join(widgetDir, "TnkLargeWidgetProvider.kt")),
      ).toBe(false);
      expect(fs.existsSync(path.join(widgetDir, "WavioWidgetModule.kt"))).toBe(
        false,
      );
      expect(
        fs.existsSync(
          path.join(
            tmpRoot,
            "app",
            "src",
            "main",
            "java",
            "com",
            "jmercier",
            "wavio",
            "widget",
          ),
        ),
      ).toBe(false);
      expect(
        fs.existsSync(
          path.join(resDir, "layout", "widget_tnk_duplicate_minimal.xml"),
        ),
      ).toBe(false);
      expect(
        fs.existsSync(
          path.join(resDir, "drawable", "tnk_widget_preview_compact.xml"),
        ),
      ).toBe(false);

      const xmlFiles = walkXmlFiles(resDir);
      expect(xmlFiles.length).toBeGreaterThanOrEqual(40);
      for (const file of xmlFiles) {
        const xml = fs.readFileSync(file, "utf8");
        expect(XMLValidator.validate(xml)).toBe(true);
        expect(xml).not.toMatch(/\bwavio\b/i);
        expect(xml).not.toContain("#10B981");
        expect(xml).not.toContain("#3B82F6");
        expect(xml).not.toContain("Tap to open your library");
      }

      expect(
        fs.existsSync(path.join(resDir, "drawable", "ic_tnk_widget_heart.xml")),
      ).toBe(false);
      expect(
        fs.existsSync(
          path.join(resDir, "drawable", "tnk_widget_favorites_tile.xml"),
        ),
      ).toBe(false);

      // Exact TnK brand palette across day + night resources
      const baseColors = fs.readFileSync(
        path.join(resDir, "values", "widget_colors.xml"),
        "utf8",
      );
      const nightColors = fs.readFileSync(
        path.join(resDir, "values-night", "widget_colors.xml"),
        "utf8",
      );
      for (const hex of [
        "#09090B",
        "#13131A",
        "#1B1B24",
        "#292936",
        "#5425D8",
        "#853BFA",
        "#FF665A",
        "#FFFFFF",
      ]) {
        expect(baseColors).toContain(hex);
      }
      expect(nightColors).toContain(
        '<color name="tnk_widget_bg">#09090B</color>',
      );
      expect(nightColors).toContain(
        '<color name="tnk_widget_surface">#13131A</color>',
      );

      // Cover placeholder carries fixed intrinsic bounds and double-eighth-note drawable
      const placeholderXml = fs.readFileSync(
        path.join(resDir, "drawable", "tnk_widget_cover_placeholder.xml"),
        "utf8",
      );
      expect(placeholderXml).toContain('android:width="92dp"');
      expect(placeholderXml).toContain('android:height="92dp"');
      expect(placeholderXml).toContain('android:width="24dp"');
      expect(placeholderXml).toContain("ic_tnk_widget_note");

      const repeatOneXml = fs.readFileSync(
        path.join(resDir, "drawable", "ic_tnk_widget_repeat_one.xml"),
        "utf8",
      );
      expect(repeatOneXml).toContain("M11.6,9.5 L12.9,9.5");
      expect(repeatOneXml).toContain("#FF665A");

      // Design A: Artwork First (left 88dp cover, middle info+progress+times, right brand+transport)
      const artworkFirstXml = fs.readFileSync(
        path.join(resDir, "layout", "widget_tnk_artwork_first.xml"),
        "utf8",
      );
      expect(artworkFirstXml).toContain('android:layout_width="88dp"');
      expect(artworkFirstXml).toContain("@+id/widget_album");
      expect(artworkFirstXml).toContain("@+id/widget_times_row");
      expect(artworkFirstXml).toContain("@+id/widget_elapsed");
      expect(artworkFirstXml).toContain("@+id/widget_duration");
      expect(artworkFirstXml).toContain("@+id/widget_brand_row");

      // Design B: Immersive Player (hero CenterCrop artwork + scrim + overlay metadata + 5-control deck + expandable recent grid)
      const immersiveXml = fs.readFileSync(
        path.join(resDir, "layout", "widget_tnk_immersive.xml"),
        "utf8",
      );
      expect(immersiveXml).toContain("@drawable/tnk_widget_hero_scrim");
      expect(immersiveXml).toContain("@drawable/tnk_widget_brand_pill_bg");
      expect(immersiveXml).toContain('android:scaleType="centerCrop"');
      expect(immersiveXml).toContain("@+id/widget_cover_empty_icon");
      expect(immersiveXml).toContain("@+id/widget_status_pill");
      expect(immersiveXml).toContain("@+id/btn_shuffle");
      expect(immersiveXml).toContain("@+id/btn_repeat");
      expect(immersiveXml).toContain("@+id/recent_section");
      expect(immersiveXml).toContain("@+id/recent_grid");
      expect(immersiveXml).toContain("@+id/cell_0");
      expect(immersiveXml).toContain("@+id/cell_3");

      // Design C: Minimal Now Playing (40dp art, title/artist, prev/play/next, 2dp progress, no logo/album/recent)
      const minimalXml = fs.readFileSync(
        path.join(resDir, "layout", "widget_tnk_minimal.xml"),
        "utf8",
      );
      expect(minimalXml).toContain('android:layout_width="40dp"');
      expect(minimalXml).not.toContain("ic_tnk_widget_mark");
      expect(minimalXml).not.toContain("@+id/widget_album");
      expect(minimalXml).not.toContain("@+id/recent_section");

      for (const layoutName of [
        "widget_tnk_artwork_first.xml",
        "widget_tnk_immersive.xml",
        "widget_tnk_minimal.xml",
      ]) {
        const layoutXml = fs.readFileSync(
          path.join(resDir, "layout", layoutName),
          "utf8",
        );
        expect(layoutXml).not.toMatch(/<View[\s/>]/);
        expect(layoutXml).toContain("@+id/btn_prev");
        expect(layoutXml).toContain("@+id/btn_play_pause");
        expect(layoutXml).toContain("@+id/btn_next");
        expect(layoutXml).toContain("@+id/widget_progress");
      }

      // Kotlin sources use BaseReactPackage + @ReactModule + GranularRoundedCorners + resize + recreate handlers
      const pkgKt = fs.readFileSync(
        path.join(widgetDir, "TnkWidgetPackage.kt"),
        "utf8",
      );
      expect(pkgKt).toContain("class TnkWidgetPackage : BaseReactPackage()");
      const modKt = fs.readFileSync(
        path.join(widgetDir, "TnkWidgetModule.kt"),
        "utf8",
      );
      expect(modKt).toContain(
        "@ReactModule(name = TnkWidgetModule.MODULE_NAME)",
      );
      expect(modKt).toContain("playbackState: String");
      expect(modKt).toContain("fun setPlaybackModes(");
      const baseProviderKt = fs.readFileSync(
        path.join(widgetDir, "BaseTnkWidgetProvider.kt"),
        "utf8",
      );
      expect(baseProviderKt).toContain("onAppWidgetOptionsChanged");
      expect(baseProviderKt).toContain("onRestored");
      const rendererKt = fs.readFileSync(
        path.join(widgetDir, "TnkWidgetRenderer.kt"),
        "utf8",
      );
      expect(rendererKt).toContain("tnk_widget_art");
      expect(rendererKt).toContain("GranularRoundedCorners");
      expect(rendererKt).toContain("applyResponsiveSizing");
      expect(rendererKt).toContain("effectivePlaybackState");
      expect(rendererKt).toContain("lastRenderedUrls");
      expect(rendererKt).toContain("lastRenderedTrackKeys");

      const receivers = manifestResult.manifest.application[0]
        .receiver as Array<{
        $: Record<string, string>;
        "intent-filter"?: Array<{
          action?: Array<{ $: Record<string, string> }>;
        }>;
        "meta-data"?: Array<{ $: Record<string, string> }>;
      }>;
      const receiverNames = receivers.map((r) => r.$["android:name"]);
      expect(receiverNames).toEqual([
        ".other.UnrelatedReceiver",
        ".widget.TnkMinimalWidgetProvider",
        ".widget.TnkArtworkFirstWidgetProvider",
        ".widget.TnkImmersiveWidgetProvider",
        ".widget.WidgetActionReceiver",
      ]);

      // Exactly three enabled AppWidgetProvider receivers with distinct labels
      const appWidgetReceivers = receivers.filter((r) =>
        (r["intent-filter"] ?? []).some((f) =>
          (f.action ?? []).some(
            (a) =>
              a.$["android:name"] ===
              "android.appwidget.action.APPWIDGET_UPDATE",
          ),
        ),
      );
      expect(appWidgetReceivers).toHaveLength(3);
      for (const r of appWidgetReceivers) {
        expect(r.$["android:enabled"]).toBe("true");
        expect(r.$["android:exported"]).toBe("true");
      }

      const widgetStringsXml = fs.readFileSync(
        path.join(resDir, "values", "widget_strings.xml"),
        "utf8",
      );
      const resolvedLabels = appWidgetReceivers.map((r) => {
        const key = r.$["android:label"].replace("@string/", "");
        const m = widgetStringsXml.match(
          new RegExp(`<string name="${key}">([^<]+)</string>`),
        );
        return m?.[1] ?? "";
      });
      expect(resolvedLabels).toEqual([
        "TnK Minimal Now Playing",
        "TnK Artwork First",
        "TnK Immersive Player",
      ]);
      expect(new Set(resolvedLabels).size).toBe(3);

      expect(gradleResult.contents).toContain(
        "com.github.bumptech.glide:glide:4.16.0",
      );
      expect(mainAppResult.contents).toContain(
        "import com.tnk.music.widget.TnkWidgetPackage",
      );
      expect(mainAppResult.contents).toContain("add(TnkWidgetPackage())");
      expect(
        mainAppResult.contents.match(/add\(TnkWidgetPackage\(\)\)/g),
      ).toHaveLength(1);
      expect(mainAppResult.contents).not.toContain("WavioWidgetPackage");
    } finally {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  });

  it("rewrites package IDs cleanly for non-production app variants", () => {
    const { tmpRoot, widgetDir, manifestResult, mainAppResult } =
      runPluginWithPkg("com.tnk.music.preview");

    try {
      const receiverKt = fs.readFileSync(
        path.join(widgetDir, "WidgetActionReceiver.kt"),
        "utf8",
      );
      expect(receiverKt).toContain("package com.tnk.music.preview.widget");
      expect(receiverKt).toContain("import com.tnk.music.preview.MainActivity");
      expect(receiverKt).toContain(
        'const val ACTION_SHUFFLE = "com.tnk.music.preview.widget.SHUFFLE"',
      );
      expect(receiverKt).toContain(
        'const val ACTION_REPEAT = "com.tnk.music.preview.widget.REPEAT"',
      );
      expect(mainAppResult.contents).toContain(
        "import com.tnk.music.preview.widget.TnkWidgetPackage",
      );
      expect(
        manifestResult.manifest.application[0].receiver.some(
          (r) => r.$["android:name"] === ".widget.WidgetActionReceiver",
        ),
      ).toBe(true);
    } finally {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  });
});
