import type { BackendCapabilities } from "@/services/backend/capabilities";
import type { AlbumID3, Genre } from "@/services/openSubsonic/types";

export type HomeSectionDescriptor =
  | { id: string; kind: "recentPlays" }
  | { id: string; kind: "recentlyPlayedTracks" }
  | { id: string; kind: "tracks" };

/**
 * A third-party account, rather than a server feature, that a section needs.
 *
 * Kept separate from BackendCapabilities because it answers a different
 * question: capabilities describe what the music server can do, integrations
 * whether the user has connected something else entirely.
 */
export type HomeSectionIntegration = "listenBrainz" | "lastFm";

// One entry per user-toggleable section, in feed order. `key` is the stable
// value persisted in stores/app.ts hiddenHomeSections.
const HOME_SECTION_CATALOG_ENTRIES = [
  {
    key: "recentPlays",
    labelKey: "app.settings.displaySettings.homeSections.recentPlays",
  },
  { key: "recentlyPlayedTracks", labelKey: "app.home.recentlyPlayed" },
  { key: "tracks", labelKey: "app.home.tracks" },
] as const satisfies readonly {
  key: string;
  labelKey: string;
  capability?: keyof BackendCapabilities;
  integration?: HomeSectionIntegration;
}[];

export type HomeSectionSettingKey =
  (typeof HOME_SECTION_CATALOG_ENTRIES)[number]["key"];

export interface HomeSectionCatalogEntry {
  key: HomeSectionSettingKey;
  labelKey: string;
  capability?: keyof BackendCapabilities;
  integration?: HomeSectionIntegration;
}

export const HOME_SECTION_CATALOG: readonly HomeSectionCatalogEntry[] =
  HOME_SECTION_CATALOG_ENTRIES;

export type HomeSectionAvailability = {
  capabilities: BackendCapabilities;
  integrations: Record<HomeSectionIntegration, boolean>;
};

/**
 * Whether a section can appear at all, ignoring the user's own preference.
 *
 * One function rather than the predicate inlined at each call site: the feed,
 * the settings sheet and the "N sections" badge all have to agree, and they
 * previously carried two verbatim copies of the capability half of this.
 */
export function isHomeSectionAvailable(
  entry: Pick<HomeSectionCatalogEntry, "capability" | "integration">,
  { capabilities, integrations }: HomeSectionAvailability,
): boolean {
  if (entry.capability && !capabilities[entry.capability]) return false;
  if (entry.integration && !integrations[entry.integration]) return false;
  return true;
}

export function availableHomeSections(
  availability: HomeSectionAvailability,
): readonly HomeSectionCatalogEntry[] {
  return HOME_SECTION_CATALOG.filter((entry) =>
    isHomeSectionAvailable(entry, availability),
  );
}

const HOME_SECTION_CATALOG_KEYS: readonly HomeSectionSettingKey[] =
  HOME_SECTION_CATALOG.map((entry) => entry.key);

function dedupe(keys: readonly string[]): string[] {
  return [...new Set(keys)];
}

/**
 * Orders catalog entries (what the settings sheet lists) by a saved key order.
 *
 * Entries whose key is missing from `order` keep their catalog position at the
 * end, which `Array.prototype.sort` being stable gives for free.
 */
export function orderHomeSectionEntries(
  entries: readonly HomeSectionCatalogEntry[],
  order: readonly string[],
): HomeSectionCatalogEntry[] {
  if (order.length === 0) return [...entries];
  const rank = new Map(order.map((key, index) => [key, index]));
  return [...entries].sort(
    (a, b) =>
      (rank.get(a.key) ?? Number.MAX_SAFE_INTEGER) -
      (rank.get(b.key) ?? Number.MAX_SAFE_INTEGER),
  );
}

/**
 * Applies a saved key order to an already-built feed.
 *
 * Descriptors are bucketed by their setting key, so the dynamic kinds that emit
 * several rows under one key (moreFromArtist, songsByGenre) keep their relative
 * order and land as one block at that key's slot. Keys missing from `order`
 * (sections shipped after it was saved) keep their built position at the end.
 * An empty `order` returns the feed untouched, which is what keeps the default
 * feed's interleaving of those dynamic rows intact.
 */
export function orderHomeSections(
  sections: HomeSectionDescriptor[],
  order: readonly string[],
): HomeSectionDescriptor[] {
  if (order.length === 0) return sections;

  const buckets = new Map<string, HomeSectionDescriptor[]>();
  for (const section of sections) {
    const key = homeSectionSettingKey(section);
    const bucket = buckets.get(key);
    if (bucket) {
      bucket.push(section);
    } else {
      buckets.set(key, [section]);
    }
  }

  const ordered: HomeSectionDescriptor[] = [];
  const placed = new Set<string>();
  for (const rawKey of order) {
    const key = rawKey === "albumList:recent" ? "recentlyPlayedTracks" : rawKey;
    if (placed.has(key)) continue;
    const bucket = buckets.get(key);
    if (!bucket) continue;
    placed.add(key);
    ordered.push(...bucket);
  }
  for (const section of sections) {
    if (!placed.has(homeSectionSettingKey(section))) ordered.push(section);
  }
  return ordered;
}

/**
 * Moves `visibleKeys[fromIndex]` to `toIndex` and returns the new full order.
 *
 * `visibleKeys` is only what the settings sheet shows on the current server, so
 * the move is replayed onto the stored order by re-inserting the key in front of
 * the visible key that now follows it. Keys the current server can't offer stay
 * pinned to that neighbour instead of being dropped, so editing the order on one
 * server never scrambles it on another.
 */
export function reorderHomeSectionKeys(
  stored: readonly string[],
  visibleKeys: readonly string[],
  fromIndex: number,
  toIndex: number,
): string[] {
  // Bail before seeding: an out-of-range drop (the sheet's list shrank mid-drag)
  // must leave an untouched order empty, or the feed would silently swap its
  // default interleaving for the grouped layout without the user moving a thing.
  const moved = visibleKeys[fromIndex];
  if (moved === undefined) return [...stored];

  const base = dedupe(stored.length ? stored : HOME_SECTION_CATALOG_KEYS);
  for (const key of visibleKeys) {
    if (!base.includes(key)) base.push(key);
  }

  const nextVisible = [...visibleKeys];
  nextVisible.splice(fromIndex, 1);
  const target = Math.min(Math.max(toIndex, 0), nextVisible.length);
  nextVisible.splice(target, 0, moved);

  const rest = base.filter((key) => key !== moved);
  const anchor = nextVisible[target + 1];
  const anchorIndex = anchor === undefined ? -1 : rest.indexOf(anchor);
  rest.splice(anchorIndex < 0 ? rest.length : anchorIndex, 0, moved);
  return rest;
}

export function homeSectionSettingKey(
  descriptor: HomeSectionDescriptor,
): HomeSectionSettingKey {
  return descriptor.kind;
}

export interface BuildHomeFeedInput {
  seedAlbums?: AlbumID3[];
  genres?: Genre[];
  availability: HomeSectionAvailability;
  sessionSeed?: number;
  hiddenSections?: readonly string[];
  order?: readonly string[];
}

export function pickDecade(
  seedAlbums: AlbumID3[],
  rand: () => number,
): { decade: number; fromYear: number; toYear: number } | null {
  const buckets = new Map<number, number>();
  for (const a of seedAlbums) {
    if (!a.year || a.year < 1950) continue;
    const decade = Math.floor(a.year / 10) * 10;
    buckets.set(decade, (buckets.get(decade) ?? 0) + 1);
  }
  const candidates = [...buckets.entries()].sort((a, b) => b[1] - a[1]);
  if (!candidates.length) return null;
  // Pick from top-3 decades to add variety per session.
  const top = candidates.slice(0, 3);
  const chosen = top[Math.floor(rand() * top.length)];
  const decade = chosen[0];
  return { decade, fromYear: decade, toYear: decade + 9 };
}

// "More from <artist>" for a compilation's album artist is "every compilation
// on the server": thousands of albums on a large library, all fetched in one
// getArtist and all rendered (issue #205). The OpenSubsonic flag is authoritative
// when present; the name check covers servers and local imports that don't set
// it but tag compilations the conventional way.
const COMPILATION_ARTIST_NAMES = new Set(["various artists", "various", "va"]);

export function isCompilationArtist(album: AlbumID3): boolean {
  if (album.isCompilation) return true;
  const name = album.artist?.trim().toLowerCase();
  return !!name && COMPILATION_ARTIST_NAMES.has(name);
}

export function buildHomeFeed({
  availability,
  hiddenSections = [],
  order = [],
}: BuildHomeFeedInput): HomeSectionDescriptor[] {
  const sections: HomeSectionDescriptor[] = [];

  sections.push({ id: "recentPlays", kind: "recentPlays" });
  sections.push({
    id: "recentlyPlayedTracks",
    kind: "recentlyPlayedTracks",
  });
  sections.push({ id: "tracks", kind: "tracks" });

  const hidden = new Set(hiddenSections);
  const byKey = new Map(
    HOME_SECTION_CATALOG.map((entry) => [entry.key, entry]),
  );
  const visible = sections.filter((section) => {
    const key = homeSectionSettingKey(section);
    if (hidden.has(key)) return false;
    if (key === "recentlyPlayedTracks" && hidden.has("albumList:recent")) {
      return false;
    }
    const entry = byKey.get(key);
    return !entry || isHomeSectionAvailable(entry, availability);
  });
  return orderHomeSections(visible, order);
}
