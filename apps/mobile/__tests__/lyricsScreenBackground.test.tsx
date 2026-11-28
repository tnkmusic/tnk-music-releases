// biome-ignore-all lint/suspicious/noExplicitAny: test mocks require flexible dynamic typing
import React from "react";
import TestRenderer, { act } from "react-test-renderer";

var mockPlayingTrack: any = {
  id: "track-1",
  title: "Radhimaa",
  artist: "Sai Abhyankkar",
  artwork: "https://music.example.com/rest/getCoverArt?id=art-1",
};

var mockArtwork: string | undefined =
  "https://music.example.com/rest/getCoverArt?id=art-1";

jest.mock("react-native-reanimated", () =>
  require("react-native-reanimated/mock"),
);

jest.mock("react-native-worklets", () => ({
  scheduleOnRN: (fn: any, ...args: any[]) => fn(...args),
  scheduleOnUI: (fn: any, ...args: any[]) => fn(...args),
  createSerializable: (x: any) => x,
  serializableMappingCache: new Map(),
  isWorkletFunction: () => false,
  RuntimeKind: {},
}));

jest.mock("expo-router", () => ({
  useRouter: () => ({
    canGoBack: () => true,
    back: jest.fn(),
    replace: jest.fn(),
  }),
}));

jest.mock("@gluestack-ui/utils/nativewind-utils", () => ({
  tva: () => (opts: any) => opts?.class ?? opts?.className ?? "",
  isWeb: false,
}));

jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 40, bottom: 20, left: 0, right: 0 }),
}));

jest.mock("react-native-gesture-handler", () => ({
  GestureDetector: ({ children }: any) => children,
  Gesture: {
    Pan: () => {
      const pan: any = {};
      pan.activeOffsetY = () => pan;
      pan.failOffsetX = () => pan;
      pan.onUpdate = () => pan;
      pan.onEnd = () => pan;
      return pan;
    },
  },
}));

jest.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (k: string, opts?: any) => opts?.defaultValue ?? k,
  }),
}));

jest.mock("lucide-react-native/dist/esm/icons/audio-lines.mjs", () => {
  const React = require("react");
  const { View } = require("react-native");
  return (props: any) => React.createElement(View, props);
});
jest.mock("lucide-react-native/dist/esm/icons/chevron-down.mjs", () => {
  const React = require("react");
  const { View } = require("react-native");
  return (props: any) => React.createElement(View, props);
});
jest.mock("lucide-react-native/dist/esm/icons/skip-back.mjs", () => {
  const React = require("react");
  const { View } = require("react-native");
  return (props: any) => React.createElement(View, props);
});
jest.mock("lucide-react-native/dist/esm/icons/skip-forward.mjs", () => {
  const React = require("react");
  const { View } = require("react-native");
  return (props: any) => React.createElement(View, props);
});

jest.mock("expo-linear-gradient", () => {
  const React = require("react");
  const { View } = require("react-native");
  return {
    LinearGradient: (props: any) =>
      React.createElement(View, { ...props, testID: "linear-gradient" }),
  };
});

jest.mock("@/components/ui/image", () => {
  const React = require("react");
  const { View } = require("react-native");
  return {
    Image: (props: any) =>
      React.createElement(View, {
        ...props,
        testID: props.testID ?? "mock-ui-image",
      }),
  };
});

jest.mock("@/hooks/player", () => ({
  useIsPlaying: () => true,
  usePlayingTrack: () => mockPlayingTrack,
  useSyncedLyrics: () => ({
    lyrics: null,
    hasKaraoke: false,
    layers: { main: null, translations: [], pronunciations: [] },
    isLoading: false,
  }),
}));

jest.mock("@/hooks/useTrackArtwork", () => ({
  useTrackArtwork: () => mockArtwork,
}));

jest.mock("@/hooks/useKeepScreenAwake", () => ({
  useKeepScreenAwake: jest.fn(),
}));

jest.mock("@/stores/app", () => ({
  __esModule: true,
  default: (selector: any) =>
    selector({
      lyricsKeepScreenOn: false,
      karaokeEnabled: false,
      lyricsTranslationLang: null,
      lyricsShowPronunciation: false,
      waveformSeekbarEnabled: true,
    }),
}));

jest.mock("@/stores/queue", () => ({
  __esModule: true,
  default: (selector: any) =>
    selector({
      shuffle: false,
      setShuffle: jest.fn(),
      repeatMode: "off",
      setRepeatMode: jest.fn(),
      currentIndex: 0,
      queue: [mockPlayingTrack],
    }),
}));

jest.mock("@/components/player/LyricsBody", () => {
  const React = require("react");
  const { View } = require("react-native");
  return () => React.createElement(View, { testID: "lyrics-body" });
});

jest.mock("@/components/player/PlaybackSlider", () => {
  const React = require("react");
  const { View } = require("react-native");
  return (props: any) =>
    React.createElement(View, { ...props, testID: "playback-slider" });
});

jest.mock("@/components/player/PlayerSheets", () => {
  const React = require("react");
  const { View } = require("react-native");
  return () => React.createElement(View, { testID: "player-sheets" });
});

jest.mock("@/components/ShuffleToggle", () => {
  const React = require("react");
  const { View } = require("react-native");
  return () => React.createElement(View, { testID: "shuffle-toggle" });
});

jest.mock("@/components/RepeatToggle", () => {
  const React = require("react");
  const { View } = require("react-native");
  return () => React.createElement(View, { testID: "repeat-toggle" });
});

jest.mock("@/components/PlayPauseButton", () => {
  const React = require("react");
  const { View } = require("react-native");
  return () => React.createElement(View, { testID: "play-pause-button" });
});

jest.mock("@/components/FadeOutScaleDown", () => {
  const React = require("react");
  const { View } = require("react-native");
  return ({ children, ...props }: any) =>
    React.createElement(View, props, children);
});

jest.mock("@/components/FadeOut", () => {
  const React = require("react");
  const { View } = require("react-native");
  return ({ children, ...props }: any) =>
    React.createElement(View, props, children);
});

jest.mock("@/services/player", () => ({
  togglePlayPause: jest.fn(),
  skipNext: jest.fn(),
  skipPrevious: jest.fn(),
}));

import LyricsScreen from "@/app/(app)/lyrics";

describe("LyricsScreen Dynamic Background Artwork", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockPlayingTrack = {
      id: "track-1",
      title: "Radhimaa",
      artist: "Sai Abhyankkar",
      artwork: "https://music.example.com/rest/getCoverArt?id=art-1",
    };
    mockArtwork = "https://music.example.com/rest/getCoverArt?id=art-1";
  });

  test("Renders dynamic album artwork as full-screen blurred background with dark translucent gradient overlay", () => {
    let renderer: any;
    act(() => {
      renderer = TestRenderer.create(<LyricsScreen />);
    });

    const root = renderer.root;
    const images = root.findAllByProps({ testID: "mock-ui-image" });

    // Background Image verification
    const bgImage = images.find((img: any) => img.props.blurRadius === 28);
    expect(bgImage).toBeDefined();
    expect(bgImage.props.source).toEqual({
      uri: "https://music.example.com/rest/getCoverArt?id=art-1",
    });
    expect(bgImage.props.contentFit).toBe("cover");

    const bgStyle = Array.isArray(bgImage.props.style)
      ? Object.assign({}, ...bgImage.props.style)
      : bgImage.props.style;
    expect(bgStyle.position).toBe("absolute");
    expect(bgStyle.transform).toEqual([{ scale: 1.25 }]);

    // Header thumbnail verification
    const thumbnail = images.find(
      (img: any) => img.props.style?.width === 42 && img.props.style?.height === 42,
    );
    expect(thumbnail).toBeDefined();
    expect(thumbnail.props.source).toEqual({
      uri: "https://music.example.com/rest/getCoverArt?id=art-1",
    });

    // Overlay verification: translucent LinearGradient present, NO solid opaque 82% box
    const gradients = root.findAllByProps({ testID: "linear-gradient" });
    expect(gradients.length).toBeGreaterThanOrEqual(1);

    const overlayGradient = gradients.find(
      (g: any) =>
        Array.isArray(g.props.colors) &&
        g.props.colors[0] === "rgba(8, 4, 14, 0.45)",
    );
    expect(overlayGradient).toBeDefined();
    expect(overlayGradient.props.pointerEvents).toBe("none");

    // Ensure no opaque 0.82 blocking overlay exists
    const views = root.findAllByType("View" as any);
    const opaqueBox = views.find(
      (v: any) =>
        v.props.style?.backgroundColor === "rgba(10, 6, 20, 0.82)" ||
        (Array.isArray(v.props.style) &&
          v.props.style.some(
            (s: any) => s?.backgroundColor === "rgba(10, 6, 20, 0.82)",
          )),
    );
    expect(opaqueBox).toBeUndefined();
  });

  test("Renders fallback ambient gradient when artwork is null or unavailable without crashing", () => {
    mockArtwork = undefined;

    let renderer: any;
    act(() => {
      renderer = TestRenderer.create(<LyricsScreen />);
    });

    const root = renderer.root;
    // With no artwork, background image is not rendered; fallback gradient is rendered instead
    const images = root.findAllByProps({ testID: "mock-ui-image" });
    expect(images.length).toBe(0); // neither background nor thumbnail

    const gradients = root.findAllByProps({ testID: "linear-gradient" });
    const fallbackGradient = gradients.find(
      (g: any) =>
        Array.isArray(g.props.colors) &&
        g.props.colors.includes("#1B0D2E") &&
        g.props.colors.includes("#08040C"),
    );
    expect(fallbackGradient).toBeDefined();
  });

  test("Automatically switches background artwork when playing track changes", () => {
    let renderer: any;
    act(() => {
      renderer = TestRenderer.create(<LyricsScreen />);
    });

    let bgImage = renderer.root.findAllByProps({ testID: "mock-ui-image" })[0];
    expect(bgImage.props.source.uri).toBe(
      "https://music.example.com/rest/getCoverArt?id=art-1",
    );

    // Switch to different song & artwork
    mockArtwork = "https://music.example.com/rest/getCoverArt?id=art-new-track";
    mockPlayingTrack = {
      id: "track-2",
      title: "Pavazha Malli",
      artist: "Anirudh",
      artwork: "https://music.example.com/rest/getCoverArt?id=art-new-track",
    };

    act(() => {
      renderer.update(<LyricsScreen />);
    });

    bgImage = renderer.root.findAllByProps({ testID: "mock-ui-image" })[0];
    expect(bgImage.props.source.uri).toBe(
      "https://music.example.com/rest/getCoverArt?id=art-new-track",
    );
  });
});
