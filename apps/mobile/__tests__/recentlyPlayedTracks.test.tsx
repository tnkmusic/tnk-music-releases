import TestRenderer, { act } from "react-test-renderer";

jest.mock(
  "lucide-react-native/dist/esm/icons/chevron-right.mjs",
  () => "ChevronRight",
);
jest.mock("lucide-react-native/dist/esm/icons/user.mjs", () => "User");
jest.mock(
  "lucide-react-native/dist/esm/icons/audio-lines.mjs",
  () => "AudioLines",
);
jest.mock("lucide-react-native/dist/esm/icons/circle-x.mjs", () => "CircleX");
jest.mock(
  "lucide-react-native/dist/esm/icons/server-off.mjs",
  () => "ServerOff",
);
jest.mock("lucide-react-native/dist/esm/icons/wifi-off.mjs", () => "WifiOff");
jest.mock("@/components/ErrorDisplay", () => () => null);
jest.mock("@/components/home/sections/skeletons", () => ({
  SONG_CAROUSEL_SKELETON: null,
}));
jest.mock("@/config/i18n", () => ({
  __esModule: true,
  default: { t: (key: string) => key },
}));

jest.mock("@/config/storage", () => {
  const mem = new Map<string, string>();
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
    createThrottledScopedJSONStorage: () => make(),
    getAuthScope: () => "scope",
  };
});

const mockPlayTracks = jest.fn();

jest.mock("@/services/player", () => ({
  playTracks: (...args: unknown[]) => mockPlayTracks(...args),
}));

const mockHistory: Array<{
  id: string;
  title: string;
  artist: string;
  album: string;
  coverArt?: string;
}> = [];

jest.mock("@/stores/playHistory", () => ({
  __esModule: true,
  default: (selector: (state: { history: typeof mockHistory }) => unknown) =>
    selector({ history: mockHistory }),
}));

jest.mock("@/stores/musicFolders", () => ({
  useCurrentMusicFolderId: () => undefined,
}));

jest.mock("@/components/home/enabledSections", () => ({
  useSectionEnabled: () => true,
}));

var mockServerSongs: Array<{
  id: string;
  title: string;
  artist: string;
  coverArt?: string;
}> = [];
var mockIsLoading = false;
var mockError: Error | null = null;

jest.mock("@/hooks/backend/useLists", () => ({
  useRecentlyPlayedSongs: () => ({
    data: { songs: { song: mockServerSongs } },
    isLoading: mockIsLoading,
    error: mockError,
  }),
}));

jest.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string) =>
      key === "app.home.recentlyPlayed" ? "Recently played" : key,
  }),
}));

jest.mock("@/hooks/useIsOnline", () => ({
  useIsOnline: () => true,
}));

jest.mock("@/hooks/offline", () => ({
  useIsTrackAvailableOffline: () => false,
}));

jest.mock("@/utils/artwork", () => ({
  artworkUrl: (id?: string) => (id ? `https://art/${id}` : undefined),
}));

jest.mock("@/components/FadeOutScaleDown", () => {
  const { TouchableOpacity } = require("react-native");
  return function MockFadeOut(props: Record<string, unknown>) {
    return <TouchableOpacity {...props} />;
  };
});

jest.mock("@/components/ImageWithFallback", () => {
  const { View } = require("react-native");
  return function MockImage(props: Record<string, unknown>) {
    return <View testID="song-artwork" {...props} />;
  };
});

jest.mock("@/components/ui/box", () => {
  const { View } = require("react-native");
  return { Box: (props: Record<string, unknown>) => <View {...props} /> };
});

jest.mock("@/components/ui/heading", () => {
  const { Text } = require("react-native");
  return {
    Heading: (props: Record<string, unknown>) => (
      <Text testID="heading" {...props} />
    ),
  };
});

jest.mock("@/components/ui/text", () => {
  const { Text } = require("react-native");
  return {
    Text: (props: Record<string, unknown>) => <Text testID="text" {...props} />,
  };
});

jest.mock("@/components/ui/vstack", () => {
  const { View } = require("react-native");
  return { VStack: (props: Record<string, unknown>) => <View {...props} /> };
});

jest.mock("@/components/ui/hstack", () => {
  const { View } = require("react-native");
  return { HStack: (props: Record<string, unknown>) => <View {...props} /> };
});

jest.mock("@/components/ui/scroll-view", () => {
  const { ScrollView } = require("react-native");
  return {
    ScrollView: (props: Record<string, unknown>) => <ScrollView {...props} />,
  };
});

import RecentlyPlayedTracksSection from "@/components/home/sections/RecentlyPlayedTracksSection";

describe("RecentlyPlayedTracksSection", () => {
  beforeEach(() => {
    mockPlayTracks.mockReset();
    mockHistory.length = 0;
    mockServerSongs = [];
    mockIsLoading = false;
    mockError = null;
  });

  it("renders recently played tracks with title, artist and artwork", () => {
    mockHistory.push(
      {
        id: "t1",
        title: "Song Alpha",
        artist: "Artist One",
        album: "Album A",
        coverArt: "art-1",
      },
      {
        id: "t2",
        title: "Song Beta",
        artist: "Artist Two",
        album: "Album B",
        coverArt: "art-2",
      },
    );

    let renderer: TestRenderer.ReactTestRenderer = null as unknown as TestRenderer.ReactTestRenderer;
    act(() => {
      renderer = TestRenderer.create(
        <RecentlyPlayedTracksSection sectionIndex={1} />,
      );
    });

    const root = renderer.root;
    // Check section title
    const headings = root.findAllByProps({ testID: "heading" });
    const texts = root.findAllByProps({ testID: "text" });

    const headingTexts = headings.flatMap((h: TestRenderer.ReactTestInstance) => h.props.children);
    const textContents = texts.flatMap((t: TestRenderer.ReactTestInstance) => t.props.children);

    expect(headingTexts).toContain("Recently played");
    expect(headingTexts).toContain("Song Alpha");
    expect(headingTexts).toContain("Song Beta");
    expect(textContents).toContain("Artist One");
    expect(textContents).toContain("Artist Two");
  });

  it("plays specific track on tap via playTracks without navigating to album", () => {
    mockHistory.push({
      id: "track-tap-1",
      title: "Playable Song",
      artist: "Star Artist",
      album: "Star Album",
    });

    let renderer: TestRenderer.ReactTestRenderer = null as unknown as TestRenderer.ReactTestRenderer;
    act(() => {
      renderer = TestRenderer.create(
        <RecentlyPlayedTracksSection sectionIndex={1} />,
      );
    });

    const root = renderer.root;
    const pressables = root.findAll(
      (node: TestRenderer.ReactTestInstance) => typeof node.props?.onPress === "function",
    );
    // Tap on the song card
    act(() => {
      pressables[0].props.onPress();
    });

    expect(mockPlayTracks).toHaveBeenCalledTimes(1);
    const [passedTracks, passedIndex] = mockPlayTracks.mock.calls[0];
    expect(passedIndex).toBe(0);
    expect(passedTracks[0].id).toBe("track-tap-1");
    expect(passedTracks[0].title).toBe("Playable Song");
  });

  it("avoids duplicate tracks between client history and server history", () => {
    mockHistory.push({
      id: "dup-1",
      title: "Repeated Song",
      artist: "Same Artist",
      album: "Album 1",
    });
    mockServerSongs = [
      {
        id: "dup-1",
        title: "Repeated Song",
        artist: "Same Artist",
      },
      {
        id: "unique-server",
        title: "Unique Song",
        artist: "Server Artist",
      },
    ];

    let renderer: TestRenderer.ReactTestRenderer = null as unknown as TestRenderer.ReactTestRenderer;
    act(() => {
      renderer = TestRenderer.create(
        <RecentlyPlayedTracksSection sectionIndex={1} />,
      );
    });

    const root = renderer.root;
    // Find rendered track items by track prop
    const trackNodes = root.findAll((node: TestRenderer.ReactTestInstance) => Boolean(node.props?.track?.id));
    expect(trackNodes).toHaveLength(2);
    expect(trackNodes[0].props.track.title).toBe("Repeated Song");
    expect(trackNodes[1].props.track.title).toBe("Unique Song");
  });
});

describe("getRecentlyPlayedSongs backend services", () => {
  it("subsonic returns an empty songs envelope", async () => {
    const { getRecentlyPlayedSongs } = require("@/services/openSubsonic/lists");
    const res = await getRecentlyPlayedSongs();
    expect(res.status).toBe("ok");
    expect(res.songs).toEqual({ song: [] });
  });
});
