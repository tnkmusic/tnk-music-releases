import fs from "node:fs";
import path from "node:path";

describe("Offline 4th Bottom Navigation Tab & Redesigned UI", () => {
  const tabsLayoutPath = path.resolve(
    __dirname,
    "../app/(app)/(tabs)/_layout.tsx",
  );
  const offlineDir = path.resolve(__dirname, "../app/(app)/(tabs)/(offline)");
  const screenPath = path.resolve(
    __dirname,
    "../components/offline/OfflineScreen.tsx",
  );
  const headerPath = path.resolve(
    __dirname,
    "../components/offline/OfflineHeader.tsx",
  );

  test("tabs layout registers 4 permanent tabs in exact order: Home, Search, Offline, Library", () => {
    const content = fs.readFileSync(tabsLayoutPath, "utf-8");

    // Check imports
    expect(content).toContain(
      'import Download from "lucide-react-native/dist/esm/icons/download.mjs"',
    );

    // Check tab order
    const homeIndex = content.indexOf('name="(home)"');
    const searchIndex = content.indexOf('name="(search)"');
    const offlineIndex = content.indexOf('name="(offline)"');
    const libraryIndex = content.indexOf('name="(library)"');

    expect(homeIndex).toBeGreaterThan(-1);
    expect(searchIndex).toBeGreaterThan(homeIndex);
    expect(offlineIndex).toBeGreaterThan(searchIndex);
    expect(libraryIndex).toBeGreaterThan(offlineIndex);
  });

  test("offline tab uses Download icon and Electric Purple active tint", () => {
    const content = fs.readFileSync(tabsLayoutPath, "utf-8");

    expect(content).toMatch(
      /name="\(offline\)"[\s\S]*?tabBarIcon:[\s\S]*?Download/,
    );
    expect(content).toContain('tabBarActiveTintColor: "#8B5CF6"');
    expect(content).toContain('tabBarInactiveTintColor: "#A1A1AA"');
  });

  test("offline route directory contains all necessary stack screens", () => {
    expect(fs.existsSync(path.join(offlineDir, "_layout.tsx"))).toBe(true);
    expect(fs.existsSync(path.join(offlineDir, "index.tsx"))).toBe(true);
    expect(fs.existsSync(path.join(offlineDir, "albums/[id].tsx"))).toBe(true);
    expect(fs.existsSync(path.join(offlineDir, "artists/[id].tsx"))).toBe(true);
    expect(
      fs.existsSync(path.join(offlineDir, "playlists/[id]/index.tsx")),
    ).toBe(true);
    expect(fs.existsSync(path.join(offlineDir, "download-settings.tsx"))).toBe(
      true,
    );
    expect(fs.existsSync(path.join(offlineDir, "downloaded-storage.tsx"))).toBe(
      true,
    );
    expect(fs.existsSync(path.join(offlineDir, "offline-downloads.tsx"))).toBe(
      true,
    );
  });

  test("OfflineHeader component contains translucent glass, Cast, and live ServerStatusIndicator", () => {
    expect(fs.existsSync(headerPath)).toBe(true);
    const headerContent = fs.readFileSync(headerPath, "utf-8");
    expect(headerContent).toContain("ServerStatusIndicator");
    expect(headerContent).toContain("rgba(18, 14, 28, 0.58)");
    expect(headerContent).toContain("Offline Music");
    expect(headerContent).toContain("<Cast");
  });

  test("OfflineScreen contains Offline Library Introduction title without subtitle", () => {
    expect(fs.existsSync(screenPath)).toBe(true);
    const screenContent = fs.readFileSync(screenPath, "utf-8");
    expect(screenContent).toContain("Your Offline Library");
    expect(screenContent).not.toContain(
      "Music downloaded on this device • Available without internet",
    );
  });

  test("OfflineScreen renders clickable Downloaded songs statistics card navigating to downloaded-songs", () => {
    const screenContent = fs.readFileSync(screenPath, "utf-8");
    expect(screenContent).toContain("Downloaded songs");
    expect(screenContent).toContain('router.push("/downloaded-songs")');
    expect(screenContent).toContain("downloadedCount");
    expect(screenContent).toContain("niceBytes(totalDownloadSize)");
    expect(screenContent).toContain("niceBytes(totalDisk)");
    expect(screenContent).toContain("usagePercent");
    expect(screenContent).toContain("bg-[#8B5CF6]");
  });

  test("OfflineScreen contains 4 category shortcuts in a 2x2 grid with ChevronRight and color themes", () => {
    const screenContent = fs.readFileSync(screenPath, "utf-8");
    // Songs: Electric Purple (#8B5CF6)
    expect(screenContent).toContain("#8B5CF6");
    expect(screenContent).toContain("Songs");
    // Albums: Blue (#3B82F6)
    expect(screenContent).toContain("#3B82F6");
    expect(screenContent).toContain("Albums");
    // Artists: Pink (#EC4899)
    expect(screenContent).toContain("#EC4899");
    expect(screenContent).toContain("Artists");
    // Playlists: Teal (#14B8A6)
    expect(screenContent).toContain("#14B8A6");
    expect(screenContent).toContain("Playlists");
    // ChevronRight icons
    expect(screenContent).toContain("ChevronRight");
  });

  test("OfflineScreen track overflow sheet uses dark purple glass design", () => {
    const screenContent = fs.readFileSync(screenPath, "utf-8");
    expect(screenContent).toContain('backgroundColor: "#17121F"');
    expect(screenContent).toContain('backgroundColor: "#A78BFA"');
    expect(screenContent).toContain("Remove download");
    expect(screenContent).toContain("Add to playlist");
    expect(screenContent).toContain("Add to queue");
    expect(screenContent).toContain("Track information");
  });

  test("DownloadedSongsScreen component exists and is routed across tab stacks", () => {
    const downloadedSongsCompPath = path.resolve(
      __dirname,
      "../components/offline/DownloadedSongsScreen.tsx",
    );
    expect(fs.existsSync(downloadedSongsCompPath)).toBe(true);

    const offlineRoutePath = path.resolve(
      __dirname,
      "../app/(app)/(tabs)/(offline)/downloaded-songs.tsx",
    );
    expect(fs.existsSync(offlineRoutePath)).toBe(true);

    const homeRoutePath = path.resolve(
      __dirname,
      "../app/(app)/(tabs)/(home)/downloaded-songs.tsx",
    );
    expect(fs.existsSync(homeRoutePath)).toBe(true);
  });

  test("OfflineScreen includes local offline search with clear button", () => {
    const screenContent = fs.readFileSync(screenPath, "utf-8");
    expect(screenContent).toContain('placeholder="Search offline music..."');
    expect(screenContent).toContain("searchQuery");
    expect(screenContent).toContain("setSearchQuery");
  });

  test("OfflineScreen includes sorting controls (Recently Downloaded, Recently Added, A–Z, Sliders)", () => {
    const screenContent = fs.readFileSync(screenPath, "utf-8");
    expect(screenContent).toContain("Recently Downloaded");
    expect(screenContent).toContain("Recently Added");
    expect(screenContent).toContain("A–Z");
    expect(screenContent).toContain("SlidersHorizontal");
  });

  test("OfflineScreen includes Recently downloaded carousel and All downloaded songs list", () => {
    const screenContent = fs.readFileSync(screenPath, "utf-8");
    expect(screenContent).toContain("Recently downloaded");
    expect(screenContent).toContain("All downloaded songs");
    expect(screenContent).toContain("recentlyDownloadedTracks");
    expect(screenContent).toContain("CircleCheck");
    expect(screenContent).toContain("formatSeconds");
  });

  test("OfflineScreen reuses existing player engine and local track converter", () => {
    const screenContent = fs.readFileSync(screenPath, "utf-8");
    expect(screenContent).toContain("playTracks");
    expect(screenContent).toContain("offlineTrackToChild");
    expect(screenContent).toContain("childToTrack");
  });
});
