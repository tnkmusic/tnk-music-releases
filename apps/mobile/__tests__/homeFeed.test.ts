import {
  type BackendCapabilities,
  getCapabilities,
} from "@/services/backend/capabilities";
import {
  availableHomeSections,
  buildHomeFeed,
  HOME_SECTION_CATALOG,
  type HomeSectionAvailability,
  type HomeSectionCatalogEntry,
  homeSectionSettingKey,
  isHomeSectionAvailable,
  orderHomeSectionEntries,
  reorderHomeSectionKeys,
} from "@/utils/homeFeed";

const allCapabilities = Object.fromEntries(
  Object.keys(getCapabilities("navidrome")).map((key) => [key, true]),
) as BackendCapabilities;

const availability = (nowPlaying = true): HomeSectionAvailability => ({
  capabilities: { ...allCapabilities, nowPlaying },
  integrations: { listenBrainz: true, lastFm: true },
});

const build = (
  hiddenSections: readonly string[] = [],
  nowPlaying = true,
  order: readonly string[] = [],
) =>
  buildHomeFeed({
    availability: availability(nowPlaying),
    hiddenSections,
    order,
  });

describe("buildHomeFeed minimal clean feed", () => {
  it("returns only activity and shortcut sections, omitting favorites, nowPlaying, and all recommendations", () => {
    const ids = build().map((s) => s.id);
    // Preserved sections:
    expect(ids).toContain("recentPlays");
    expect(ids).toContain("recentlyPlayedTracks");
    expect(ids).toContain("tracks");
    expect(ids.indexOf("tracks")).toBeGreaterThan(
      ids.indexOf("recentlyPlayedTracks"),
    );

    // Sections removed:
    expect(ids).not.toContain("starred");
    expect(ids).not.toContain("nowPlaying");

    // All recommendations removed:
    expect(ids).not.toContain("mostPlayedTracks");
    expect(ids).not.toContain("randomArtists");
    expect(ids).not.toContain("playlists");
    expect(ids).not.toContain("albumList:frequent");
    expect(ids).not.toContain("albumList:newest");
    expect(ids).not.toContain("albumList:highest");
    expect(ids).not.toContain("albumList:random");
    expect(ids).not.toContain("randomSongs");
    expect(ids).not.toContain("podcasts");
    expect(ids).not.toContain("internetRadio");
    expect(ids).not.toContain("listenBrainzCreatedForYou");
    expect(ids).not.toContain("lastFmBecauseYouListened");
    expect(ids.some((id) => id.startsWith("moreFromArtist:"))).toBe(false);
    expect(ids.some((id) => id.startsWith("songsByGenre:"))).toBe(false);
    expect(ids.some((id) => id.startsWith("albumsByGenre:"))).toBe(false);
    expect(ids.some((id) => id.startsWith("albumsByDecade:"))).toBe(false);
  });

  it("removes exactly the hidden sections and preserves order", () => {
    const baseline = build().map((s) => s.id);
    const filtered = build(["recentlyPlayedTracks"]).map((s) => s.id);
    expect(filtered).toEqual(
      baseline.filter((id) => id !== "recentlyPlayedTracks"),
    );
    // Legacy key albumList:recent also hides recentlyPlayedTracks
    expect(build(["albumList:recent"]).map((s) => s.id)).not.toContain(
      "recentlyPlayedTracks",
    );
  });

  it("ignores unknown keys in the hidden list", () => {
    expect(build(["notARealSection"])).toEqual(build());
  });

  it("maps every produced section to a catalog key", () => {
    const catalogKeys = new Set<string>(
      HOME_SECTION_CATALOG.map((entry) => entry.key),
    );
    for (const section of build()) {
      expect(catalogKeys.has(homeSectionSettingKey(section))).toBe(true);
    }
  });
});

describe("isHomeSectionAvailable", () => {
  const capabilities = {
    ...allCapabilities,
    nowPlaying: false,
  } as BackendCapabilities;

  it.each([
    ["an ungated entry", {}, true],
    ["a met capability", { capability: "setRating" as const }, true],
    ["an unmet capability", { capability: "nowPlaying" as const }, false],
  ])("resolves %s", (_name, entry, expected) => {
    expect(
      isHomeSectionAvailable(
        entry as Pick<HomeSectionCatalogEntry, "capability" | "integration">,
        {
          capabilities,
          integrations: { listenBrainz: true, lastFm: true },
        },
      ),
    ).toBe(expected);
  });
});

const CATALOG_KEYS = HOME_SECTION_CATALOG.map((entry) => entry.key);

describe("buildHomeFeed section order", () => {
  const sorted = (ids: string[]) => [...ids].sort();

  it("leaves the feed untouched when no order is saved", () => {
    expect(build([], true, []).map((s) => s.id)).toEqual(
      build().map((s) => s.id),
    );
  });

  it("orders the whole feed by the saved keys", () => {
    const order = [...CATALOG_KEYS].reverse();
    const keys = build([], true, order).map((section) =>
      homeSectionSettingKey(section),
    );
    expect(keys).toEqual(order.filter((key) => keys.includes(key)));
  });

  it("composes with hidden sections", () => {
    const order = ["recentlyPlayedTracks", "recentPlays"];
    const ids = build(["recentlyPlayedTracks"], true, order).map((s) => s.id);
    expect(ids).toEqual(["recentPlays", "tracks"]);
  });

  it("ignores unknown keys and still renders sections the order omits", () => {
    const ids = build([], true, [
      "notARealSection",
      "recentlyPlayedTracks",
    ]).map((s) => s.id);
    expect(ids[0]).toBe("recentlyPlayedTracks");
    expect(sorted(ids)).toEqual(sorted(build().map((s) => s.id)));
  });
});

describe("orderHomeSectionEntries", () => {
  const entries = availableHomeSections(availability());

  it("returns the catalog order when nothing is saved", () => {
    expect(orderHomeSectionEntries(entries, []).map((e) => e.key)).toEqual(
      entries.map((e) => e.key),
    );
  });

  it("sorts by the saved order and appends unknown keys in catalog order", () => {
    const keys = orderHomeSectionEntries(entries, ["recentlyPlayedTracks"]).map(
      (e) => e.key,
    );
    expect(keys[0]).toBe("recentlyPlayedTracks");
    expect(keys.slice(1)).toEqual(
      entries.map((e) => e.key).filter((key) => key !== "recentlyPlayedTracks"),
    );
  });
});

describe("reorderHomeSectionKeys", () => {
  const visible = ["recentPlays", "recentlyPlayedTracks", "tracks"];

  it("seeds from the catalog when no order is stored", () => {
    const next = reorderHomeSectionKeys([], CATALOG_KEYS, 2, 0);
    expect(next[0]).toBe(CATALOG_KEYS[2]);
    expect([...next].sort()).toEqual([...CATALOG_KEYS].sort());
  });

  it("moves a key down", () => {
    expect(reorderHomeSectionKeys(visible, visible, 0, 2)).toEqual([
      "recentlyPlayedTracks",
      "tracks",
      "recentPlays",
    ]);
  });

  it("moves a key up", () => {
    expect(reorderHomeSectionKeys(visible, visible, 2, 0)).toEqual([
      "tracks",
      "recentPlays",
      "recentlyPlayedTracks",
    ]);
  });

  it("is a no-op for an out-of-range index", () => {
    expect(reorderHomeSectionKeys(visible, visible, 9, 0)).toEqual(visible);
  });
});
