import {
  AppState,
  DeviceEventEmitter,
  NativeModules,
  Platform,
  TurboModuleRegistry,
} from "react-native";
import { queryClient } from "@/config/queryClient";
import {
  getPlaybackSnapshot,
  subscribePlaybackProgress,
  subscribePlaybackState,
} from "@/hooks/player/playbackSnapshot";
import {
  cachedArtworkUri,
  ensureArtworkCached,
} from "@/services/lockScreenArtwork";
import type { AlbumID3, Child, Playlist } from "@/services/openSubsonic/types";
import {
  playTracks,
  skipNext,
  skipPrevious,
  togglePlayPause,
} from "@/services/player";
import {
  customHeaderHostMap,
  subscribeCustomHeaders,
} from "@/services/serverHeaders";
import useAuth from "@/stores/auth";
import useOffline from "@/stores/offline";
import usePlayHistory, { type PlayHistoryEntry } from "@/stores/playHistory";
import useQueue, { type QueueTrack } from "@/stores/queue";
import useRecentPlays, { type RecentPlay } from "@/stores/recentPlays";
import { artworkUrl, resolveOfflineTrackArtwork } from "@/utils/artwork";
import { childToTrack } from "@/utils/childToTrack";

type RepeatMode = "off" | "all" | "one";
export type WidgetPlaybackState =
  | "playing"
  | "loading"
  | "paused"
  | "last_played"
  | "empty";

type TnkWidgetNativeModule = {
  notifyReady?: () => void;
  updateNowPlaying: (
    title: string,
    artist: string,
    album: string,
    coverUrl: string,
    playbackState: WidgetPlaybackState,
    isPlaying: boolean,
    shuffle: boolean,
    repeatMode: RepeatMode,
    positionSec: number,
    durationSec: number,
  ) => Promise<void>;
  setIsPlaying: (
    isPlaying: boolean,
    playbackState: WidgetPlaybackState,
  ) => Promise<void>;
  setPlaybackModes?: (
    shuffle: boolean,
    repeatMode: RepeatMode,
  ) => Promise<void>;
  setProgress: (positionSec: number, durationSec: number) => Promise<void>;
  setImageHeaders: (headersJson: string) => Promise<void>;
  updateRecent: (itemsJson: string) => Promise<void>;
};

export type WidgetRecentPayload = {
  title: string;
  coverUrl: string;
  deepLink: string;
};

type FallbackSong = (PlayHistoryEntry | Child) & {
  artwork?: string;
};

const PROGRESS_DELTA_SEC = 2;
const RECENT_TILE_LIMIT = 4;

let initialized = false;
let cleanupFns: Array<() => void> = [];
let lastTrackSignature = "";
let lastIsPlaying: boolean | null = null;
let lastPlaybackState: WidgetPlaybackState | null = null;
let lastModesSignature = "";
let lastProgressPosSec = -1;
let lastProgressDurSec = -1;
let lastHeadersJson = "";
let lastRecentJson = "";
const mirroringUrls = new Set<string>();

function getNativeWidget(): TnkWidgetNativeModule | undefined {
  if (Platform.OS !== "android") return undefined;
  const legacy = (NativeModules as { TnkWidget?: TnkWidgetNativeModule })
    .TnkWidget;
  if (legacy) return legacy;
  try {
    if (typeof TurboModuleRegistry?.get === "function") {
      return TurboModuleRegistry.get("TnkWidget") as
        | TnkWidgetNativeModule
        | undefined;
    }
  } catch {
    return undefined;
  }
  return undefined;
}

function isDirectImageUri(uri: string): boolean {
  return /^(https?:|file:|content:|\/)/i.test(uri);
}

function isLocalImageUri(uri: string): boolean {
  return /^(file:|content:|\/)/i.test(uri);
}

function warmArtworkMirror(remoteUrl: string, onCached: () => void): void {
  if (!/^https?:/i.test(remoteUrl) || mirroringUrls.has(remoteUrl)) return;
  mirroringUrls.add(remoteUrl);
  void ensureArtworkCached(remoteUrl)
    .then((localUri) => {
      if (localUri) onCached();
    })
    .catch(() => {})
    .finally(() => {
      mirroringUrls.delete(remoteUrl);
    });
}

function resolveImageWithMirror(
  candidateUrl: string | undefined,
  onCached: () => void,
): string {
  if (!candidateUrl) return "";
  if (isLocalImageUri(candidateUrl)) return candidateUrl;
  const mirrored = cachedArtworkUri(candidateUrl, { verify: true });
  if (mirrored) return mirrored;
  warmArtworkMirror(candidateUrl, onCached);
  return candidateUrl;
}

export function deepLinkFor(item: RecentPlay): string {
  switch (item.type) {
    case "album":
      return `tnk-music://albums/${encodeURIComponent(item.id)}`;
    case "artist":
      return `tnk-music://artists/${encodeURIComponent(item.id)}`;
    case "playlist":
      return `tnk-music://playlists/${encodeURIComponent(item.id)}`;
    case "favorites":
      return "tnk-music://favorites";
    case "internetRadioStation": {
      const params = new URLSearchParams();
      if (item.streamUrl) params.set("streamUrl", item.streamUrl);
      if (item.title) params.set("name", item.title);
      if (item.homePageUrl) params.set("homePageUrl", item.homePageUrl);
      if (item.coverArt) params.set("imageUrl", item.coverArt);
      if (item.tags) params.set("tags", item.tags);
      if (item.country) params.set("country", item.country);
      if (item.countrySubdivision) {
        params.set("countrySubdivision", item.countrySubdivision);
      }
      if (item.languages) params.set("languages", item.languages);
      if (item.source) params.set("source", item.source);
      const query = params.toString();
      const base = `tnk-music://internet-radio-stations/${encodeURIComponent(item.id)}`;
      return query ? `${base}?${query}` : base;
    }
  }
}

function getCachedQueriesByPrefix<T>(prefix: string): Array<{
  queryKey: readonly unknown[];
  data: T;
}> {
  try {
    const cache = queryClient.getQueryCache();
    if (!cache || typeof cache.findAll !== "function") return [];
    const results: Array<{ queryKey: readonly unknown[]; data: T }> = [];
    for (const query of cache.findAll({ queryKey: [prefix] })) {
      const data = query.state.data as T | undefined;
      if (data !== undefined) {
        results.push({ queryKey: query.queryKey, data });
      }
    }
    return results;
  } catch {
    return [];
  }
}

function getCachedRecentSongs(): Child[] {
  const entries = getCachedQueriesByPrefix<{ songs?: { song?: Child[] } }>(
    "recentlyPlayedSongs",
  );
  const songs: Child[] = [];
  for (const entry of entries) {
    const list = entry.data?.songs?.song;
    if (Array.isArray(list)) songs.push(...list);
  }
  return songs;
}

function resolveTrackCoverUrl(
  track: {
    coverArt?: string;
    artwork?: string;
    albumId?: string;
  },
  size = 400,
): string {
  const offlineCover = resolveOfflineTrackArtwork(track, useOffline.getState());
  if (offlineCover && isLocalImageUri(offlineCover)) {
    return offlineCover;
  }

  let candidate = offlineCover ?? "";
  if (!candidate && typeof track.coverArt === "string" && track.coverArt) {
    candidate = isDirectImageUri(track.coverArt)
      ? track.coverArt
      : (artworkUrl(track.coverArt, size) ?? "");
  }
  if (!candidate && typeof track.artwork === "string" && track.artwork) {
    candidate = isDirectImageUri(track.artwork)
      ? track.artwork
      : (artworkUrl(track.artwork, size) ?? "");
  }
  if (!candidate && typeof track.albumId === "string" && track.albumId) {
    candidate = artworkUrl(track.albumId, size) ?? "";
  }

  return resolveImageWithMirror(candidate, () => pushNowPlaying(true));
}

function resolveEntityCoverUrl(
  coverArt: string | undefined,
  albumId?: string,
  size = 200,
): string {
  const offline = useOffline.getState();
  const offlineResolved = resolveOfflineTrackArtwork(
    { coverArt, albumId },
    offline,
  );
  if (offlineResolved && isLocalImageUri(offlineResolved)) {
    return offlineResolved;
  }

  let candidate = "";
  if (coverArt) {
    candidate = isDirectImageUri(coverArt)
      ? coverArt
      : (artworkUrl(coverArt, size) ?? "");
  } else if (albumId) {
    candidate = artworkUrl(albumId, size) ?? "";
  } else if (offlineResolved) {
    candidate = offlineResolved;
  }

  return resolveImageWithMirror(candidate, () => pushRecent(true));
}

function resolveDisplayTrack(): {
  track: QueueTrack | FallbackSong;
  isLiveQueue: boolean;
} | null {
  if (!useAuth.getState().isAuthenticated) return null;
  const current = useQueue.getState().getCurrent();
  if (current) {
    return { track: current, isLiveQueue: true };
  }

  const historyFirst = usePlayHistory.getState().history[0];
  if (historyFirst && (historyFirst.title || historyFirst.album)) {
    return { track: historyFirst, isLiveQueue: false };
  }

  const cachedSong = getCachedRecentSongs()[0];
  if (cachedSong && (cachedSong.title || cachedSong.album)) {
    return { track: cachedSong, isLiveQueue: false };
  }

  return null;
}

export function buildRecentWidgetItems(
  recentPlays: RecentPlay[] = useRecentPlays.getState().recentPlays,
  playHistory: PlayHistoryEntry[] = usePlayHistory.getState().history,
): WidgetRecentPayload[] {
  const items: WidgetRecentPayload[] = [];
  const seenKeys = new Set<string>();
  const seenTitles = new Set<string>();

  const pushUnique = (dedupeKey: string, payload: WidgetRecentPayload) => {
    if (items.length >= RECENT_TILE_LIMIT) return;
    const normalizedTitle = payload.title.trim().toLowerCase();
    if (
      !normalizedTitle ||
      !payload.coverUrl.trim() ||
      seenKeys.has(dedupeKey) ||
      seenTitles.has(normalizedTitle)
    ) {
      return;
    }
    seenKeys.add(dedupeKey);
    seenTitles.add(normalizedTitle);
    items.push({
      title: payload.title.trim(),
      coverUrl: payload.coverUrl,
      deepLink: payload.deepLink,
    });
  };

  // 1. Device play history tracks (distinct albums/tracks with real cover art)
  for (const entry of playHistory) {
    if (items.length >= RECENT_TILE_LIMIT) break;
    const key = entry.albumId ? `album:${entry.albumId}` : `track:${entry.id}`;
    const coverUrl = resolveEntityCoverUrl(entry.coverArt, entry.albumId, 200);
    if (!coverUrl) continue;
    pushUnique(key, {
      title: entry.album?.trim() || entry.title?.trim() || "",
      coverUrl,
      deepLink: entry.albumId
        ? `tnk-music://albums/${encodeURIComponent(entry.albumId)}`
        : "tnk-music://player",
    });
  }

  // 2. User-opened Recent Plays containers with real artwork (never synthesize a bare Favorites tile)
  for (const recent of recentPlays) {
    if (items.length >= RECENT_TILE_LIMIT) break;
    if (recent.type === "favorites") continue;
    const key =
      recent.type === "album"
        ? `album:${recent.id}`
        : `${recent.type}:${recent.id}`;
    const coverUrl = resolveEntityCoverUrl(recent.coverArt, undefined, 200);
    if (!coverUrl) continue;
    pushUnique(key, {
      title: recent.title,
      coverUrl,
      deepLink: deepLinkFor(recent),
    });
  }

  // 3. Cached server recently played songs, albums & playlists (hydrated in React Query cache)
  for (const song of getCachedRecentSongs()) {
    if (items.length >= RECENT_TILE_LIMIT) break;
    const key = song.albumId ? `album:${song.albumId}` : `track:${song.id}`;
    const coverUrl = resolveEntityCoverUrl(song.coverArt, song.albumId, 200);
    if (!coverUrl) continue;
    pushUnique(key, {
      title: song.album?.trim() || song.title?.trim() || "",
      coverUrl,
      deepLink: song.albumId
        ? `tnk-music://albums/${encodeURIComponent(song.albumId)}`
        : "tnk-music://player",
    });
  }

  const albumQueries = getCachedQueriesByPrefix<{
    albumList2?: { album?: AlbumID3[] };
  }>("albumList2");
  albumQueries.sort((a, b) => {
    const aType = (a.queryKey[1] as { type?: string } | undefined)?.type;
    const bType = (b.queryKey[1] as { type?: string } | undefined)?.type;
    if (aType === "recent" && bType !== "recent") return -1;
    if (bType === "recent" && aType !== "recent") return 1;
    return 0;
  });
  for (const query of albumQueries) {
    const albums = query.data?.albumList2?.album;
    if (!Array.isArray(albums)) continue;
    for (const album of albums) {
      if (items.length >= RECENT_TILE_LIMIT) break;
      const coverUrl = resolveEntityCoverUrl(album.coverArt, album.id, 200);
      if (!coverUrl) continue;
      pushUnique(`album:${album.id}`, {
        title: album.name,
        coverUrl,
        deepLink: `tnk-music://albums/${encodeURIComponent(album.id)}`,
      });
    }
  }

  for (const query of getCachedQueriesByPrefix<{
    playlists?: { playlist?: Playlist[] };
  }>("playlists")) {
    const playlists = query.data?.playlists?.playlist;
    if (!Array.isArray(playlists)) continue;
    for (const pl of playlists) {
      if (items.length >= RECENT_TILE_LIMIT) break;
      const coverUrl = resolveEntityCoverUrl(pl.coverArt, undefined, 200);
      if (!coverUrl) continue;
      pushUnique(`playlist:${pl.id}`, {
        title: pl.name,
        coverUrl,
        deepLink: `tnk-music://playlists/${encodeURIComponent(pl.id)}`,
      });
    }
  }

  return items.slice(0, RECENT_TILE_LIMIT);
}

function safeCall(promise: Promise<void> | undefined): void {
  if (!promise) return;
  promise.catch((err) => {
    if (__DEV__) console.warn("[widget] native call failed", err);
  });
}

function resolvePlaybackState(
  hasTrack: boolean,
  isLiveQueue: boolean,
  playing: boolean,
  buffering: boolean,
): WidgetPlaybackState {
  if (!hasTrack) return "empty";
  if (!isLiveQueue) return "last_played";
  if (buffering) return "loading";
  return playing ? "playing" : "paused";
}

function pushNowPlaying(force = false): void {
  const native = getNativeWidget();
  if (!native) return;

  const resolved = resolveDisplayTrack();
  const track = resolved?.track ?? null;
  const isLiveQueue = resolved?.isLiveQueue ?? false;
  const snap = getPlaybackSnapshot();
  const queueState = useQueue.getState();

  const title = track?.title ?? "";
  const artist = track?.artist ?? "";
  const album = track?.album ?? "";
  const coverUrl = track ? resolveTrackCoverUrl(track, 600) : "";
  const playbackState = resolvePlaybackState(
    Boolean(track),
    isLiveQueue,
    snap.playing,
    snap.buffering,
  );
  const isPlaying = isLiveQueue && snap.playing;
  const shuffle = Boolean(queueState.shuffle);
  const repeatMode = queueState.repeatMode ?? "off";
  const durationSec = Math.max(
    0,
    isLiveQueue && snap.duration > 0 ? snap.duration : (track?.duration ?? 0),
  );
  const positionSec = isLiveQueue ? Math.max(0, snap.currentTime) : 0;

  const signature = `${track?.id ?? ""}|${title}|${artist}|${album}|${coverUrl}|${Math.floor(durationSec)}|${isLiveQueue ? "live" : "last"}`;
  if (!force && signature === lastTrackSignature) {
    pushIsPlaying();
    pushPlaybackModes();
    return;
  }

  lastTrackSignature = signature;
  lastIsPlaying = isPlaying;
  lastPlaybackState = playbackState;
  lastModesSignature = `${shuffle}|${repeatMode}`;
  lastProgressPosSec = Math.floor(positionSec);
  lastProgressDurSec = Math.floor(durationSec);

  safeCall(
    native.updateNowPlaying(
      title,
      artist,
      album,
      coverUrl,
      playbackState,
      isPlaying,
      shuffle,
      repeatMode,
      positionSec,
      durationSec,
    ),
  );
}

function pushIsPlaying(): void {
  const native = getNativeWidget();
  if (!native) return;

  const resolved = resolveDisplayTrack();
  const snap = getPlaybackSnapshot();
  const isLiveQueue = resolved?.isLiveQueue ?? false;
  const nextState = resolvePlaybackState(
    Boolean(resolved),
    isLiveQueue,
    snap.playing,
    snap.buffering,
  );
  const nextPlaying = isLiveQueue && snap.playing;

  if (lastIsPlaying === nextPlaying && lastPlaybackState === nextState) return;
  lastIsPlaying = nextPlaying;
  lastPlaybackState = nextState;
  safeCall(native.setIsPlaying(nextPlaying, nextState));
}

function pushPlaybackModes(): void {
  const native = getNativeWidget();
  if (!native?.setPlaybackModes) return;

  const isAuthenticated = useAuth.getState().isAuthenticated;
  const queueState = useQueue.getState();
  const shuffle = isAuthenticated ? Boolean(queueState.shuffle) : false;
  const repeatMode = isAuthenticated ? (queueState.repeatMode ?? "off") : "off";
  const modesSig = `${shuffle}|${repeatMode}`;
  if (modesSig === lastModesSignature) return;
  lastModesSignature = modesSig;
  safeCall(native.setPlaybackModes(shuffle, repeatMode));
}

function pushProgress(): void {
  const native = getNativeWidget();
  if (!native) return;

  const isAuthenticated = useAuth.getState().isAuthenticated;
  const track = isAuthenticated ? useQueue.getState().getCurrent() : null;
  if (!track) {
    if (lastProgressPosSec !== 0 || lastProgressDurSec !== 0) {
      lastProgressPosSec = 0;
      lastProgressDurSec = 0;
      safeCall(native.setProgress(0, 0));
    }
    return;
  }

  const snap = getPlaybackSnapshot();
  const durationSec = Math.max(
    0,
    snap.duration > 0 ? snap.duration : (track.duration ?? 0),
  );
  const positionSec = Math.max(0, snap.currentTime);
  const roundedPos = Math.floor(positionSec);
  const roundedDur = Math.floor(durationSec);

  const jumpedToStart = roundedPos === 0 && lastProgressPosSec !== 0;
  const posMovedEnough =
    Math.abs(roundedPos - lastProgressPosSec) >= PROGRESS_DELTA_SEC;
  const durationChanged = Math.abs(roundedDur - lastProgressDurSec) >= 1;

  if (!jumpedToStart && !posMovedEnough && !durationChanged) return;

  lastProgressPosSec = roundedPos;
  lastProgressDurSec = roundedDur;
  safeCall(native.setProgress(positionSec, durationSec));
}

function pushHeaders(force = false): void {
  const native = getNativeWidget();
  if (!native) return;

  const headersJson = JSON.stringify(customHeaderHostMap());
  if (!force && headersJson === lastHeadersJson) return;
  lastHeadersJson = headersJson;
  safeCall(native.setImageHeaders(headersJson));
}

function pushRecent(force = false): void {
  const native = getNativeWidget();
  if (!native) return;

  const isAuthenticated = useAuth.getState().isAuthenticated;
  const items = isAuthenticated ? buildRecentWidgetItems() : [];
  const itemsJson = JSON.stringify(items);

  if (!force && itemsJson === lastRecentJson) return;
  lastRecentJson = itemsJson;
  safeCall(native.updateRecent(itemsJson));
}

function nextRepeatMode(current: RepeatMode | undefined): RepeatMode {
  if (current === "off") return "all";
  if (current === "all") return "one";
  return "off";
}

function handleWidgetControl(action: unknown): void {
  if (action === "play_pause") {
    const current = useQueue.getState().getCurrent();
    if (current) {
      void togglePlayPause();
      return;
    }
    const fallback = resolveDisplayTrack()?.track;
    if (fallback) {
      playTracks([childToTrack(fallback as Child)], 0, {
        source: fallback.albumId
          ? {
              type: "album",
              id: fallback.albumId,
              name: fallback.album ?? fallback.title ?? "",
            }
          : null,
      });
      return;
    }
    void togglePlayPause();
    return;
  }

  if (action === "next") {
    void skipNext();
    return;
  }

  if (action === "prev") {
    void skipPrevious();
    return;
  }

  if (action === "shuffle") {
    const q = useQueue.getState();
    q.setShuffle(!q.shuffle);
    return;
  }

  if (action === "repeat") {
    const q = useQueue.getState();
    q.setRepeatMode(nextRepeatMode(q.repeatMode));
  }
}

export function syncWidgetNow(): void {
  if (!initialized) {
    initWidget();
    return;
  }
  pushHeaders();
  pushNowPlaying(true);
  pushRecent(true);
}

const RELEVANT_QUERY_PREFIXES = new Set([
  "recentlyPlayedSongs",
  "albumList2",
  "playlists",
]);

export function initWidget(): void {
  const native = getNativeWidget();
  if (!native || initialized) return;
  initialized = true;

  native.notifyReady?.();

  let prevQueue = useQueue.getState().queue;
  let prevIndex = useQueue.getState().currentIndex;
  let prevShuffle = useQueue.getState().shuffle;
  let prevRepeat = useQueue.getState().repeatMode;
  const unsubQueue = useQueue.subscribe((state) => {
    const trackChanged =
      state.queue !== prevQueue || state.currentIndex !== prevIndex;
    const modesChanged =
      state.shuffle !== prevShuffle || state.repeatMode !== prevRepeat;
    prevQueue = state.queue;
    prevIndex = state.currentIndex;
    prevShuffle = state.shuffle;
    prevRepeat = state.repeatMode;

    if (trackChanged) {
      pushNowPlaying();
      pushRecent();
    } else if (modesChanged) {
      pushPlaybackModes();
    }
  });

  const unsubPlaybackState = subscribePlaybackState(() => {
    pushIsPlaying();
  });

  const unsubProgress = subscribePlaybackProgress(() => {
    pushProgress();
  });

  let prevAuthKey = `${useAuth.getState().isAuthenticated}|${useAuth.getState().url}|${useAuth.getState().serverId}`;
  const unsubAuth = useAuth.subscribe((state) => {
    const authKey = `${state.isAuthenticated}|${state.url}|${state.serverId}`;
    if (authKey === prevAuthKey) return;
    prevAuthKey = authKey;
    pushHeaders();
    pushNowPlaying(true);
    pushRecent(true);
  });

  const unsubOffline = useOffline.subscribe(() => {
    pushNowPlaying();
    pushRecent();
  });

  let prevHistory = usePlayHistory.getState().history;
  const unsubHistory = usePlayHistory.subscribe((state) => {
    if (state.history === prevHistory) return;
    prevHistory = state.history;
    pushRecent();
    if (!useQueue.getState().getCurrent()) {
      pushNowPlaying();
    }
  });

  let prevRecent = useRecentPlays.getState().recentPlays;
  const unsubRecent = useRecentPlays.subscribe((state) => {
    if (state.recentPlays === prevRecent) return;
    prevRecent = state.recentPlays;
    pushRecent();
  });

  let unsubQueryCache = () => {};
  try {
    const cache = queryClient.getQueryCache();
    if (cache && typeof cache.subscribe === "function") {
      unsubQueryCache = cache.subscribe((event) => {
        if (event?.type !== "added" && event?.type !== "updated") return;
        const prefix = event.query?.queryKey?.[0];
        if (typeof prefix === "string" && RELEVANT_QUERY_PREFIXES.has(prefix)) {
          pushRecent();
          if (
            prefix === "recentlyPlayedSongs" &&
            !useQueue.getState().getCurrent()
          ) {
            pushNowPlaying();
          }
        }
      });
    }
  } catch {
    unsubQueryCache = () => {};
  }

  const unsubHeaders = subscribeCustomHeaders(() => {
    pushHeaders();
    pushNowPlaying(true);
    pushRecent(true);
  });

  const appStateSub = AppState?.addEventListener?.("change", (status) => {
    if (status === "active") {
      pushHeaders();
      pushNowPlaying(true);
      pushRecent(true);
    }
  });

  const unsubQueueHydration =
    useQueue.persist?.onFinishHydration?.(() => {
      pushNowPlaying(true);
      pushRecent(true);
    }) ?? (() => {});

  const unsubHistoryHydration =
    usePlayHistory.persist?.onFinishHydration?.(() => {
      pushRecent(true);
      if (!useQueue.getState().getCurrent()) {
        pushNowPlaying(true);
      }
    }) ?? (() => {});

  const unsubRecentHydration =
    useRecentPlays.persist?.onFinishHydration?.(() => {
      pushRecent(true);
    }) ?? (() => {});

  const controlSub = DeviceEventEmitter.addListener(
    "TnkWidgetControl",
    (event?: { action?: string }) => {
      handleWidgetControl(event?.action);
    },
  );

  cleanupFns = [
    unsubQueue,
    unsubPlaybackState,
    unsubProgress,
    unsubAuth,
    unsubOffline,
    unsubHistory,
    unsubRecent,
    unsubQueryCache,
    unsubHeaders,
    unsubQueueHydration,
    unsubHistoryHydration,
    unsubRecentHydration,
    () => appStateSub?.remove?.(),
    () => controlSub.remove(),
  ];

  pushHeaders(true);
  pushNowPlaying(true);
  pushRecent(true);
}

/** Test-only helper: tears down subscriptions and resets cached deltas. */
export function __resetWidgetForTests(): void {
  for (const cleanup of cleanupFns) {
    try {
      cleanup();
    } catch {}
  }
  cleanupFns = [];
  initialized = false;
  lastTrackSignature = "";
  lastIsPlaying = null;
  lastPlaybackState = null;
  lastModesSignature = "";
  lastProgressPosSec = -1;
  lastProgressDurSec = -1;
  lastHeadersJson = "";
  lastRecentJson = "";
  mirroringUrls.clear();
}
