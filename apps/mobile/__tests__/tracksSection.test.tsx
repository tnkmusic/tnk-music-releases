import { Text } from "react-native";
import TestRenderer, { act } from "react-test-renderer";

jest.mock(
  "lucide-react-native/dist/esm/icons/chevron-right.mjs",
  () => "ChevronRight",
);
jest.mock(
  "lucide-react-native/dist/esm/icons/ellipsis-vertical.mjs",
  () => "EllipsisVertical",
);
jest.mock("lucide-react-native/dist/esm/icons/play.mjs", () => "Play");
jest.mock("lucide-react-native/dist/esm/icons/user.mjs", () => "User");
jest.mock(
  "lucide-react-native/dist/esm/icons/audio-lines.mjs",
  () => "AudioLines",
);
jest.mock("@/components/ErrorDisplay", () => () => null);
jest.mock("@/components/home/sections/skeletons", () => ({
  TRACK_LIST_SKELETON: null,
}));
jest.mock("@/config/i18n", () => ({
  __esModule: true,
  default: { t: (key: string, fallback?: string) => fallback ?? key },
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

const mockOpenTrackActions = jest.fn();

jest.mock("@/components/tracks/TrackActionsProvider", () => ({
  useTrackActions: () => ({
    open: (...args: unknown[]) => mockOpenTrackActions(...args),
  }),
}));

jest.mock("@/components/home/enabledSections", () => ({
  useSectionEnabled: () => true,
}));

jest.mock("@/stores/musicFolders", () => ({
  useCurrentMusicFolderId: () => undefined,
}));

var mockServerSongs: Array<{
  id: string;
  title: string;
  artist: string;
  coverArt?: string;
  duration?: number;
}> = [
  {
    id: "track-1",
    title: "Vennilavu",
    artist: "Sai Abhyankkar",
    coverArt: "art-1",
    duration: 215,
  },
  {
    id: "track-2",
    title: "Radhimaa",
    artist: "Sai Abhyankkar",
    coverArt: "art-2",
    duration: 259,
  },
];
var mockIsLoading = false;
var mockError: Error | null = null;

jest.mock("@/hooks/backend/useLists", () => ({
  useSongs: () => ({
    data: { songs: { song: mockServerSongs } },
    isLoading: mockIsLoading,
    error: mockError,
  }),
}));

jest.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, fallback?: string) =>
      key === "app.home.tracks" ? "Tracks" : (fallback ?? key),
  }),
}));

jest.mock("@/hooks/useIsOnline", () => ({
  useIsOnline: () => true,
}));

jest.mock("@/hooks/player", () => ({
  useIsCurrentTrack: () => false,
}));

jest.mock("@/hooks/offline", () => ({
  useIsTrackAvailableOffline: () => false,
  useOfflineTracks: () => null,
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
    return <View testID="track-artwork" {...props} />;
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
  return { Text: (props: Record<string, unknown>) => <Text {...props} /> };
});

jest.mock("@/components/ui/hstack", () => {
  const { View } = require("react-native");
  return { HStack: (props: Record<string, unknown>) => <View {...props} /> };
});

jest.mock("@/components/ui/vstack", () => {
  const { View } = require("react-native");
  return { VStack: (props: Record<string, unknown>) => <View {...props} /> };
});

import TracksSection from "@/components/home/sections/TracksSection";

describe("TracksSection", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockIsLoading = false;
    mockError = null;
  });

  it("renders the Tracks heading and See All link", () => {
    let root: TestRenderer.ReactTestRenderer | undefined;
    act(() => {
      root = TestRenderer.create(<TracksSection sectionIndex={2} />);
    });

    const textNodes = root?.root.findAllByType(Text) ?? [];
    const texts = textNodes.flatMap((n) => n.props.children);
    expect(texts).toContain("Tracks");
  });

  it("renders tracks with title and artist", () => {
    let root: TestRenderer.ReactTestRenderer | undefined;
    act(() => {
      root = TestRenderer.create(<TracksSection sectionIndex={2} />);
    });

    const textNodes = root?.root.findAllByType(Text) ?? [];
    const texts = textNodes.flatMap((n) => n.props.children);
    expect(texts).toContain("Vennilavu");
    expect(texts).toContain("Radhimaa");
  });

  it("plays track when tapped", () => {
    let root: TestRenderer.ReactTestRenderer | undefined;
    act(() => {
      root = TestRenderer.create(<TracksSection sectionIndex={2} />);
    });

    const touchables = root?.root.findAllByProps({ disabled: false }) ?? [];
    // First track touchable
    const trackTouchable = touchables.find((t) => t.props.onPress);
    expect(trackTouchable).toBeDefined();
    act(() => {
      trackTouchable?.props.onPress();
    });

    expect(mockPlayTracks).toHaveBeenCalledTimes(1);
  });

  it("opens options menu when three-dot button is pressed", () => {
    let root: TestRenderer.ReactTestRenderer | undefined;
    act(() => {
      root = TestRenderer.create(<TracksSection sectionIndex={2} />);
    });

    const optionButtons =
      root?.root.findAllByProps({
        accessibilityLabel: "Track options",
      }) ?? [];
    expect(optionButtons.length).toBeGreaterThan(0);

    act(() => {
      optionButtons[0]?.props.onPress();
    });

    expect(mockOpenTrackActions).toHaveBeenCalledWith(
      expect.objectContaining({ id: "track-1" }),
    );
  });
});
