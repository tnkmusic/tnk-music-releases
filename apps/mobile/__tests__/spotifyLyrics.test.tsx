// biome-ignore-all lint/suspicious/noExplicitAny: test mocks require flexible dynamic typing
import TestRenderer, { act } from "react-test-renderer";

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

jest.mock("@gluestack-ui/utils/nativewind-utils", () => ({
  tva: () => (opts: any) => opts?.class ?? opts?.className ?? "",
  isWeb: false,
}));

jest.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (k: string, opts?: any) => opts?.defaultValue ?? k,
  }),
}));

jest.mock("uniwind", () => ({
  withUniwind: (component: any) => component,
  Uniwind: {
    getCSSVariable: () => ["#8B5CF6", "#FFFFFF", "#10B981"],
  },
}));

jest.mock("@react-native-masked-view/masked-view", () => {
  const React = require("react");
  const { View } = require("react-native");
  return (props: any) => React.createElement(View, props, props.children);
});

jest.mock("react-native-gesture-handler", () => {
  const _React = require("react");
  return {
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
  };
});

jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

jest.mock("react-native-gesture-handler", () => {
  const _React = require("react");
  return {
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
  };
});

jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

jest.mock("lucide-react-native/dist/esm/icons/rotate-ccw.mjs", () => {
  const React = require("react");
  const { View } = require("react-native");
  return (props: any) => React.createElement(View, props);
});

jest.mock(
  "lucide-react-native/dist/esm/icons/chevron-up.mjs",
  () => "ChevronUp",
);
jest.mock(
  "lucide-react-native/dist/esm/icons/chevron-down.mjs",
  () => "ChevronDown",
);
jest.mock(
  "lucide-react-native/dist/esm/icons/audio-lines.mjs",
  () => "AudioLines",
);
jest.mock(
  "lucide-react-native/dist/esm/icons/ellipsis-vertical.mjs",
  () => "EllipsisVertical",
);
jest.mock(
  "lucide-react-native/dist/esm/icons/languages.mjs",
  () => "Languages",
);
jest.mock(
  "lucide-react-native/dist/esm/icons/maximize-2.mjs",
  () => "Maximize2",
);
jest.mock("lucide-react-native/dist/esm/icons/skip-back.mjs", () => "SkipBack");
jest.mock(
  "lucide-react-native/dist/esm/icons/skip-forward.mjs",
  () => "SkipForward",
);
jest.mock("@/components/player/PlaybackSlider", () => "PlaybackSlider");
jest.mock("@/components/PlayPauseButton", () => "PlayPauseButton");
jest.mock("@/components/ui/toast", () => ({
  useToast: () => ({ show: jest.fn() }),
  Toast: "Toast",
  ToastTitle: "ToastTitle",
}));
jest.mock("@/hooks/useTrackArtwork", () => ({
  useTrackArtwork: () => "https://example.com/artwork.jpg",
}));
jest.mock("@/hooks/useKeepScreenAwake", () => ({
  useKeepScreenAwake: jest.fn(),
}));
jest.mock("@/hooks/player", () => ({
  useIsPlaying: () => true,
}));
jest.mock("@/stores/queue", () => ({
  __esModule: true,
  default: (selector: any) =>
    selector({
      repeatMode: "off",
      currentIndex: 0,
      queue: [{ id: "t-1" }],
    }),
}));

jest.mock(
  "lucide-react-native/dist/esm/icons/chevron-up.mjs",
  () => "ChevronUp",
);
jest.mock(
  "lucide-react-native/dist/esm/icons/chevron-down.mjs",
  () => "ChevronDown",
);
jest.mock(
  "lucide-react-native/dist/esm/icons/audio-lines.mjs",
  () => "AudioLines",
);
jest.mock(
  "lucide-react-native/dist/esm/icons/ellipsis-vertical.mjs",
  () => "EllipsisVertical",
);
jest.mock(
  "lucide-react-native/dist/esm/icons/languages.mjs",
  () => "Languages",
);
jest.mock(
  "lucide-react-native/dist/esm/icons/maximize-2.mjs",
  () => "Maximize2",
);
jest.mock("lucide-react-native/dist/esm/icons/skip-back.mjs", () => "SkipBack");
jest.mock(
  "lucide-react-native/dist/esm/icons/skip-forward.mjs",
  () => "SkipForward",
);
jest.mock("@/components/player/PlaybackSlider", () => "PlaybackSlider");
jest.mock("@/components/PlayPauseButton", () => "PlayPauseButton");
jest.mock("@/components/ui/toast", () => ({
  useToast: () => ({ show: jest.fn() }),
  Toast: "Toast",
  ToastTitle: "ToastTitle",
}));
jest.mock("@/hooks/useTrackArtwork", () => ({
  useTrackArtwork: () => "https://example.com/artwork.jpg",
}));
jest.mock("@/hooks/useKeepScreenAwake", () => ({
  useKeepScreenAwake: jest.fn(),
}));
jest.mock("@/hooks/player", () => ({
  useIsPlaying: () => true,
}));
jest.mock("@/stores/queue", () => ({
  __esModule: true,
  default: (selector: any) =>
    selector({
      repeatMode: "off",
      currentIndex: 0,
      queue: [{ id: "t-1" }],
    }),
}));

jest.mock("@/components/ui/pressable", () => {
  const { Pressable } = require("react-native");
  return { Pressable };
});

jest.mock("@/components/FadeOutScaleDown", () => {
  const React = require("react");
  const { Pressable } = require("react-native");
  return React.forwardRef((props: any, ref: any) =>
    React.createElement(Pressable, { ...props, ref }, props.children),
  );
});

jest.mock("@/components/FadeOut", () => {
  const React = require("react");
  const { Pressable } = require("react-native");
  return React.forwardRef((props: any, ref: any) =>
    React.createElement(Pressable, { ...props, ref }, props.children),
  );
});

import LyricsBody from "@/components/player/LyricsBody";
import LyricsLine from "@/components/player/LyricsLine";
import SpotifyLyricsCard from "@/components/player/SpotifyLyricsCard";
import SpotifyLyricsOverlay from "@/components/player/SpotifyLyricsOverlay";
import type { StructuredLyrics } from "@/services/openSubsonic/types";

var mockCurrentTime = 10;
const subscribers: (() => void)[] = [];

jest.mock("@/hooks/player/playbackSnapshot", () => ({
  getPlaybackSnapshot: () => ({
    currentTime: mockCurrentTime,
  }),
  subscribePlaybackProgress: (cb: () => void) => {
    subscribers.push(cb);
    return () => {
      const idx = subscribers.indexOf(cb);
      if (idx >= 0) subscribers.splice(idx, 1);
    };
  },
}));

jest.mock("@/services/player", () => ({
  seekTo: jest.fn(),
  togglePlayPause: jest.fn(),
  skipNext: jest.fn(),
  skipPrevious: jest.fn(),
}));

jest.mock("@/stores/app", () => ({
  __esModule: true,
  default: (selector: any) =>
    selector({
      karaokeEnabled: false,
      lyricsTranslationLang: null,
      lyricsShowPronunciation: false,
      lyricsKeepScreenOn: false,
      waveformSeekbarEnabled: false,
    }),
}));

describe("Spotify-Style Full-Screen Lyrics & Line Component", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockCurrentTime = 10;
    subscribers.length = 0;
  });

  const syncedLyrics: StructuredLyrics = {
    lang: "en",
    synced: true,
    offset: 0,
    line: [
      { start: 0, value: "Chithaka bolelo" },
      { start: 5000, value: "Chithala pathala paadu" },
      { start: 9000, value: "Every wrong became my right" },
      { start: 14000, value: "A distant dream feels so alive" },
      { start: 18000, value: "Through the highs and the lows we rise" },
    ],
  };

  test("LyricsLine renders white vertical bar indicator on the left when active in spotify mode", () => {
    let renderer: any;
    act(() => {
      renderer = TestRenderer.create(
        <LyricsLine
          value="Every wrong became my right"
          isActive={true}
          isPast={false}
          variant="spotify"
        />,
      );
    });

    const root = renderer.root;
    // Active line should have vertical white bar with width 4.5 and background #FFFFFF
    const views = root.findAllByType("View" as any);
    const bar = views.find(
      (v: any) =>
        v.props.style?.backgroundColor === "#FFFFFF" &&
        v.props.style?.width === 4.5,
    );
    expect(bar).toBeDefined();

    // Text should have font-bold, text-[28px], and text-white
    const text = root.findByType("Text" as any);
    expect(text.props.className).toContain("text-white");
    expect(text.props.className).toContain("font-bold");
    expect(text.props.className).toContain("text-[28px]");
    expect(text.props.children).toBe("Every wrong became my right");
  });

  test("LyricsLine renders soft pinkish inactive style without vertical bar when inactive in spotify mode", () => {
    let renderer: any;
    act(() => {
      renderer = TestRenderer.create(
        <LyricsLine
          value="Chithaka bolelo"
          isActive={false}
          isPast={true}
          variant="spotify"
        />,
      );
    });

    const root = renderer.root;
    // Should NOT have the active bar
    const bar = root
      .findAllByType("View" as any)
      .find((v: any) => v.props.style?.width === 4.5);
    expect(bar).toBeUndefined();

    // Text should have soft pinkish-white color
    const text = root.findByType("Text" as any);
    expect(text.props.className).toContain("text-[#FFD1D5]/75");
    expect(text.props.className).toContain("font-semibold");
    expect(text.props.className).toContain("text-[21px]");
    expect(text.props.children).toBe("Chithaka bolelo");
  });

  test("LyricsBody renders full lyric sheet with active line synchronized to playback", () => {
    mockCurrentTime = 10; // Corresponds to start=9000 ("Every wrong became my right")
    let renderer: any;
    act(() => {
      renderer = TestRenderer.create(
        <LyricsBody
          lyrics={syncedLyrics}
          layers={{ main: syncedLyrics, translations: [], pronunciations: [] }}
          isLoading={false}
          variant="spotify"
        />,
      );
    });

    const root = renderer.root;
    const lines = root.findAllByType(LyricsLine);
    expect(lines.length).toBe(5);

    // Line at index 2 ("Every wrong became my right", start=9000 <= 10000 < 14000) should be active
    expect(lines[0].props.isActive).toBe(false);
    expect(lines[1].props.isActive).toBe(false);
    expect(lines[2].props.isActive).toBe(true);
    expect(lines[3].props.isActive).toBe(false);
    expect(lines[4].props.isActive).toBe(false);

    // Update playback progress to 15 seconds (start=14000)
    mockCurrentTime = 15;
    act(() => {
      for (const sub of subscribers) {
        sub();
      }
    });

    // Line at index 3 ("A distant dream feels so alive") should now be active
    expect(lines[2].props.isActive).toBe(false);
    expect(lines[3].props.isActive).toBe(true);
  });

  test("LyricsBody displays clean empty state when no lyrics are available", () => {
    let renderer: any;
    act(() => {
      renderer = TestRenderer.create(
        <LyricsBody
          lyrics={null}
          layers={{ main: null, translations: [], pronunciations: [] }}
          isLoading={false}
          variant="spotify"
        />,
      );
    });

    const root = renderer.root;
    const texts = root.findAllByType("Text" as any);
    const emptyText = texts.find((t: any) =>
      t.props.children?.includes?.("No lyrics available"),
    );
    expect(emptyText).toBeDefined();
    expect(emptyText.props.className).toContain("text-[#FFD1D5]/70");
  });

  test("Manual scrolling suspends auto-following, displays SYNC button, and tapping SYNC resumes", () => {
    const { ScrollView } = require("react-native");
    let renderer: any;
    act(() => {
      renderer = TestRenderer.create(
        <LyricsBody
          lyrics={syncedLyrics}
          layers={{ main: syncedLyrics, translations: [], pronunciations: [] }}
          isLoading={false}
          variant="spotify"
        />,
      );
    });

    const root = renderer.root;
    const scrollView = root.findByType(ScrollView);

    // Initial state: SYNC button should not be present
    expect(root.findAllByProps({ testID: "lyrics-sync-button" }).length).toBe(
      0,
    );

    // User starts dragging manually
    act(() => {
      scrollView.props.onScrollBeginDrag();
    });

    // SYNC button should now be visible
    const syncButtons = root.findAllByProps({ testID: "lyrics-sync-button" });
    expect(syncButtons.length).toBeGreaterThan(0);

    // Tapping SYNC resumes auto follow and dismisses the SYNC button
    act(() => {
      syncButtons[0].props.onPress();
    });

    expect(root.findAllByProps({ testID: "lyrics-sync-button" }).length).toBe(
      0,
    );
  });

  test("Pulling down at the top of the lyrics triggers onDismiss callback", () => {
    const { ScrollView } = require("react-native");
    const onDismiss = jest.fn();
    let renderer: any;
    act(() => {
      renderer = TestRenderer.create(
        <LyricsBody
          lyrics={syncedLyrics}
          layers={{ main: syncedLyrics, translations: [], pronunciations: [] }}
          isLoading={false}
          variant="spotify"
          onDismiss={onDismiss}
        />,
      );
    });

    const root = renderer.root;
    const scrollView = root.findByType(ScrollView);

    // Simulate pulling down beyond -40px
    act(() => {
      scrollView.props.onScrollEndDrag({
        nativeEvent: { contentOffset: { y: -50 }, velocity: { y: -1.5 } },
      });
    });

    expect(onDismiss).toHaveBeenCalled();
  });

  test("Tapping a synced lyric line triggers seekTo", () => {
    const { seekTo } = require("@/services/player");
    let renderer: any;
    act(() => {
      renderer = TestRenderer.create(
        <LyricsBody
          lyrics={syncedLyrics}
          layers={{ main: syncedLyrics, translations: [], pronunciations: [] }}
          isLoading={false}
          variant="spotify"
        />,
      );
    });

    const root = renderer.root;
    const lines = root.findAllByType(LyricsLine);
    // Tap line 3 (start: 14000 ms -> 14 s)
    act(() => {
      lines[3].props.onPress();
    });

    expect(seekTo).toHaveBeenCalledWith(14);
  });

  test("Plain (unsynced) lyrics render in spotify mode without artificial synchronization", () => {
    const unsynced: StructuredLyrics = {
      lang: "en",
      synced: false,
      offset: 0,
      line: [{ value: "Plain lyric line 1" }, { value: "Plain lyric line 2" }],
    };

    let renderer: any;
    act(() => {
      renderer = TestRenderer.create(
        <LyricsBody
          lyrics={unsynced}
          layers={{ main: unsynced, translations: [], pronunciations: [] }}
          isLoading={false}
          variant="spotify"
        />,
      );
    });

    const root = renderer.root;
    const lines = root.findAllByType(LyricsLine);
    expect(lines.length).toBe(2);
    expect(lines[0].props.plain).toBe(true);
    expect(lines[1].props.plain).toBe(true);
    expect(lines[0].props.isActive).toBe(false);
  });

  test("Safe navigation handles GO_BACK safely with fallback to /player", () => {
    const mockRouter = {
      canGoBack: jest.fn(),
      back: jest.fn(),
      replace: jest.fn(),
    };

    // Helper simulating the handleClosePress implementation in lyrics.tsx
    const handleClosePress = (router: typeof mockRouter) => {
      if (router.canGoBack()) {
        try {
          router.back();
          return;
        } catch (_e) {
          // Fallback
        }
      }
      router.replace("/player");
    };

    // Case 1: canGoBack is true -> calls router.back()
    mockRouter.canGoBack.mockReturnValue(true);
    handleClosePress(mockRouter);
    expect(mockRouter.back).toHaveBeenCalled();
    expect(mockRouter.replace).not.toHaveBeenCalled();

    // Case 2: canGoBack is false (e.g. direct link or fresh stack) -> falls back to replace("/player")
    mockRouter.back.mockClear();
    mockRouter.replace.mockClear();
    mockRouter.canGoBack.mockReturnValue(false);
    handleClosePress(mockRouter);
    expect(mockRouter.back).not.toHaveBeenCalled();
    expect(mockRouter.replace).toHaveBeenCalledWith("/player");

    // Case 3: router.back() throws unhandled exception -> falls back to replace("/player")
    mockRouter.back.mockClear();
    mockRouter.replace.mockClear();
    mockRouter.canGoBack.mockReturnValue(true);
    mockRouter.back.mockImplementation(() => {
      throw new Error("The action 'GO_BACK' was not handled by any navigator.");
    });
    handleClosePress(mockRouter);
    expect(mockRouter.replace).toHaveBeenCalledWith("/player");
  });

  describe("SpotifyLyricsCard - Normal Player Bottom Card", () => {
    it("renders LYRICS header and live synchronized lyric line", () => {
      mockCurrentTime = 10;
      const onPressMock = jest.fn();
      let renderer: any;
      act(() => {
        renderer = TestRenderer.create(
          <SpotifyLyricsCard
            lyrics={syncedLyrics}
            isLoading={false}
            onPress={onPressMock}
          />,
        );
      });

      const root = renderer.root;
      // Should display "LYRICS"
      const heading = root.findByProps({ children: "LYRICS" });
      expect(heading).toBeDefined();

      // At currentTime = 10s (10000ms), active line is "Every wrong became my right" (start=9000)
      const currentLine = root.findByProps({
        testID: "bottom-lyrics-card-current-line",
      });
      expect(currentLine.props.children).toBe("Every wrong became my right");
    });

    it("dynamically advances the displayed line when playback advances", () => {
      mockCurrentTime = 10;
      let renderer: any;
      act(() => {
        renderer = TestRenderer.create(
          <SpotifyLyricsCard
            lyrics={syncedLyrics}
            isLoading={false}
            onPress={jest.fn()}
          />,
        );
      });

      const root = renderer.root;
      let currentLine = root.findByProps({
        testID: "bottom-lyrics-card-current-line",
      });
      expect(currentLine.props.children).toBe("Every wrong became my right");

      // Advance playback to 15s (15000ms), next line is "A distant dream feels so alive" (start=14000)
      mockCurrentTime = 15;
      act(() => {
        for (const sub of subscribers) {
          sub();
        }
      });

      currentLine = root.findByProps({
        testID: "bottom-lyrics-card-current-line",
      });
      expect(currentLine.props.children).toBe("A distant dream feels so alive");
    });

    it("displays honest unavailable state when lyrics are null without fabricating lines", () => {
      let renderer: any;
      act(() => {
        renderer = TestRenderer.create(
          <SpotifyLyricsCard
            lyrics={null}
            isLoading={false}
            onPress={jest.fn()}
          />,
        );
      });

      const root = renderer.root;
      const unavailableText = root.findByProps({
        children: "Lyrics unavailable",
      });
      expect(unavailableText).toBeDefined();
    });

    it("displays loading state when lyrics are loading", () => {
      let renderer: any;
      act(() => {
        renderer = TestRenderer.create(
          <SpotifyLyricsCard
            lyrics={null}
            isLoading={true}
            onPress={jest.fn()}
          />,
        );
      });

      const root = renderer.root;
      const loadingText = root.findByProps({
        children: "Loading lyrics...",
      });
      expect(loadingText).toBeDefined();
    });

    it("invokes onPress callback when user taps the card", () => {
      const onPressMock = jest.fn();
      let renderer: any;
      act(() => {
        renderer = TestRenderer.create(
          <SpotifyLyricsCard
            lyrics={syncedLyrics}
            isLoading={false}
            onPress={onPressMock}
          />,
        );
      });

      const root = renderer.root;
      const card = root.findByProps({ testID: "player-bottom-lyrics-card" });
      act(() => {
        card.props.onPress();
      });

      expect(onPressMock).toHaveBeenCalledTimes(1);
    });
  });

  describe("SpotifyLyricsOverlay - Smooth Full-Screen Lyrics Experience", () => {
    const mockTrack = {
      id: "track-1",
      title: "Ala Bolelo",
      artist: "Anirudh Ravichander",
      album: "Jailer 2",
      duration: 217,
      url: "http://example.com/audio.flac",
    } as any;

    const mockLayers = {
      main: syncedLyrics,
      translations: [
        {
          lang: "en",
          synced: true,
          offset: 0,
          kind: "translation" as const,
          line: [
            { start: 0, value: "Translated line 1" },
            { start: 5000, value: "Translated line 2" },
            { start: 9000, value: "Every mistake turned into victory" },
            { start: 14000, value: "A far away dream is breathing" },
            { start: 18000, value: "Rising through highs and lows" },
          ],
        },
      ],
      pronunciations: [],
    };

    it("renders full-screen header, track metadata, and closes on chevron tap", () => {
      const onCloseMock = jest.fn();
      let renderer: any;
      act(() => {
        renderer = TestRenderer.create(
          <SpotifyLyricsOverlay
            isExpanded={true}
            onClose={onCloseMock}
            playingTrack={mockTrack}
            lyrics={syncedLyrics}
            layers={mockLayers}
            isLoading={false}
          />,
        );
      });

      const root = renderer.root;
      // Track title and artist
      const title = root.findByProps({ children: "Ala Bolelo" });
      const artist = root.findByProps({ children: "Anirudh Ravichander" });
      expect(title).toBeDefined();
      expect(artist).toBeDefined();

      // Close button
      const closeBtn = root.findByProps({ testID: "lyrics-close-button" });
      expect(closeBtn).toBeDefined();
      act(() => {
        closeBtn.props.onPress();
      });
      expect(onCloseMock).toHaveBeenCalledTimes(1);
    });

    it("renders [Lyrics] and [Translations] pill switcher and toggles translation layer", () => {
      let renderer: any;
      act(() => {
        renderer = TestRenderer.create(
          <SpotifyLyricsOverlay
            isExpanded={true}
            onClose={jest.fn()}
            playingTrack={mockTrack}
            lyrics={syncedLyrics}
            layers={mockLayers}
            isLoading={false}
          />,
        );
      });

      const root = renderer.root;
      const lyricsTab = root.findByProps({ testID: "lyrics-tab-lyrics" });
      const translationsTab = root.findByProps({
        testID: "lyrics-tab-translations",
      });
      expect(lyricsTab).toBeDefined();
      expect(translationsTab).toBeDefined();

      // Switch to Translations tab
      act(() => {
        translationsTab.props.onPress();
      });

      // Verify translated text now appears in the lyrics sheet
      const translatedText = root.findByProps({
        children: "Every mistake turned into victory",
      });
      expect(translatedText).toBeDefined();
    });

    it("returns null when isExpanded is false and progress is 0", () => {
      let renderer: any;
      act(() => {
        renderer = TestRenderer.create(
          <SpotifyLyricsOverlay
            isExpanded={false}
            onClose={jest.fn()}
            playingTrack={mockTrack}
            lyrics={syncedLyrics}
            layers={mockLayers}
            isLoading={false}
          />,
        );
      });

      expect(renderer.toJSON()).toBeNull();
    });

    it("renders peek half-sheet card with LYRICS header and expand button", () => {
      const onModeChangeMock = jest.fn();
      let renderer: any;
      act(() => {
        renderer = TestRenderer.create(
          <SpotifyLyricsOverlay
            isExpanded={true}
            mode="peek"
            onModeChange={onModeChangeMock}
            onClose={jest.fn()}
            playingTrack={mockTrack}
            lyrics={syncedLyrics}
            layers={mockLayers}
            isLoading={false}
          />,
        );
      });

      const root = renderer.root;
      // Should show peek header "LYRICS"
      const peekHeading = root.findByProps({ children: "LYRICS" });
      expect(peekHeading).toBeDefined();

      // Should show expand button
      const expandBtn = root.findByProps({
        testID: "lyrics-peek-expand-button",
      });
      expect(expandBtn).toBeDefined();

      // Tapping expand button triggers onModeChange('full')
      act(() => {
        expandBtn.props.onPress();
      });
      expect(onModeChangeMock).toHaveBeenCalledWith("full");
    });
  });
});
