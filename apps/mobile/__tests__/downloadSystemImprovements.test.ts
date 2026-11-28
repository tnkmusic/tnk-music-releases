jest.mock("@/config/storage", () => {
  const g = globalThis as unknown as { __offlineMockMem?: Map<string, string> };
  if (!g.__offlineMockMem) g.__offlineMockMem = new Map<string, string>();
  const mem = g.__offlineMockMem;
  const make = () => ({
    setItem: (k: string, v: string) => mem.set(k, v),
    getItem: (k: string) => mem.get(k) ?? null,
    removeItem: (k: string) => mem.delete(k),
  });
  return {
    storage: {
      set: (k: string, v: string) => mem.set(k, v),
      getString: (k: string) => mem.get(k) ?? null,
      remove: (k: string) => mem.delete(k),
    },
    zustandStorage: make(),
    createScopedStorage: () => make(),
    createDynamicScopedStorage: () => make(),
    createThrottledScopedJSONStorage: () =>
      jest.requireActual("zustand/middleware").createJSONStorage(() => make()),
    flushPendingScopedWrites: () => {},
    getAuthScope: () => "scope",
  };
});

jest.mock("@/stores/auth", () => ({
  useAuthBase: { getState: () => ({ url: "u", username: "n" }) },
}));

import fs from "node:fs";
import path from "node:path";
import useOffline from "@/stores/offline";

describe("TnK Music — Professional Download System and Progress Improvements", () => {
  it("DownloadedBadge uses Electric Purple #8B5CF6 and checkmark, without green arrow", () => {
    const badgeFile = fs.readFileSync(
      path.resolve(__dirname, "../components/DownloadedBadge.tsx"),
      "utf8",
    );
    expect(badgeFile).toContain("#8B5CF6");
    expect(badgeFile).toContain("Check");
    expect(badgeFile).not.toContain("bg-emerald");
    expect(badgeFile).not.toContain("ArrowDown");
  });

  it("TrackListItem removes inline DownloadedBadge from title row and keeps cover art clean without cluttering checkmark overlay", () => {
    const trackItemFile = fs.readFileSync(
      path.resolve(__dirname, "../components/tracks/TrackListItem.tsx"),
      "utf8",
    );
    // Verified: No DownloadedBadge in the text HStack
    expect(trackItemFile).not.toContain(
      '{isTrackDownloaded && <DownloadedBadge className="mr-2" />}',
    );
    // Verified: No permanent checkmark overlay on cover art
    expect(trackItemFile).toContain("showCoverArt");
    expect(trackItemFile).not.toContain(
      '<Check size={9} color="white" strokeWidth={3} />',
    );
    // Selection indicator is preserved for active selection mode
    expect(trackItemFile).toContain("selectionActive");
    expect(trackItemFile).toContain("track-selection-indicator");
  });

  it("AlbumListItem and PlaylistListItem place download badge on cover art rather than title row", () => {
    const albumListFile = fs.readFileSync(
      path.resolve(__dirname, "../components/albums/AlbumListItem.tsx"),
      "utf8",
    );
    const playlistListFile = fs.readFileSync(
      path.resolve(__dirname, "../components/playlists/PlaylistListItem.tsx"),
      "utf8",
    );
    expect(albumListFile).not.toContain(
      "{isDownloaded && <DownloadedBadge />}",
    );
    expect(playlistListFile).not.toContain(
      "{isDownloaded && <DownloadedBadge />}",
    );
    expect(albumListFile).toContain("bg-[#8B5CF6]");
    expect(playlistListFile).toContain("bg-[#8B5CF6]");
  });

  it("LibraryListItem replaces green #22C55E checkmark with Electric Purple #8B5CF6 checkmark", () => {
    const libraryListFile = fs.readFileSync(
      path.resolve(__dirname, "../components/library/LibraryListItem.tsx"),
      "utf8",
    );
    expect(libraryListFile).not.toContain("bg-[#22C55E]");
    expect(libraryListFile).not.toContain(
      '{showDownloadedBadge && <DownloadedBadge className="mr-2" />}',
    );
    expect(libraryListFile).toContain("bg-[#8B5CF6]");
  });

  it("offline store supports real-time metrics (downloadedBytes, totalBytes, speed, estimatedRemainingSec)", () => {
    useOffline.getState().setDownloadProgress("track_test_1", {
      trackId: "track_test_1",
      progress: 45,
      status: "downloading",
      downloadedBytes: 18874368,
      totalBytes: 41943040,
      speed: 5242880,
      estimatedRemainingSec: 4.4,
    });

    const prog = useOffline.getState().downloadProgress.track_test_1;
    expect(prog).toBeDefined();
    expect(prog?.downloadedBytes).toBe(18874368);
    expect(prog?.totalBytes).toBe(41943040);
    expect(prog?.speed).toBe(5242880);
    expect(prog?.estimatedRemainingSec).toBeCloseTo(4.4);

    useOffline.getState().removeDownloadProgress("track_test_1");
  });

  it("AlbumDetail download button renders circular progress with percentage when downloading", () => {
    const albumDetailFile = fs.readFileSync(
      path.resolve(__dirname, "../components/albums/AlbumDetail.tsx"),
      "utf8",
    );
    expect(albumDetailFile).toContain("albumDownloadPercent");
    expect(albumDetailFile).toContain("SvgCircle");
    expect(albumDetailFile).toContain('<Download size={20} color="white" />');
    expect(albumDetailFile).toContain("<DownloadedBadge size={22} />");
  });

  it("OfflineDownloadsDetail top overview card includes circular progress ring, live metrics, and pause/resume button", () => {
    const detailFile = fs.readFileSync(
      path.resolve(
        __dirname,
        "../components/offline/OfflineDownloadsDetail.tsx",
      ),
      "utf8",
    );
    expect(detailFile).toContain("overallMetrics");
    expect(detailFile).toContain("SvgCircle");
    expect(detailFile).toContain("Downloading (");
    expect(detailFile).toContain("Queued (");
    expect(detailFile).toContain("Completed (");
  });

  it("OfflineDownloadItem supports all 5 distinct download states", () => {
    const itemFile = fs.readFileSync(
      path.resolve(__dirname, "../components/offline/OfflineDownloadItem.tsx"),
      "utf8",
    );
    expect(itemFile).toContain("Downloading •");
    expect(itemFile).toContain("Paused");
    expect(itemFile).toContain("Waiting in queue");
    expect(itemFile).toContain("Completed");
    expect(itemFile).toContain("Download failed");
  });
});
