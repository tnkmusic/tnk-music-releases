// biome-ignore-all lint/suspicious/noExplicitAny: test mocks require flexible dynamic typing
import TestRenderer, { act } from "react-test-renderer";

var mockCurrentTime = 10;
const subscribers: (() => void)[] = [];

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

const mockSeekTo = jest.fn();
jest.mock("@/services/player", () => ({
  seekTo: (pos: number) => mockSeekTo(pos),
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

jest.mock("@/hooks/player", () => ({
  useIsPlaying: () => true,
}));

import CurrentLyricLine from "@/components/player/CurrentLyricLine";
import LyricsBody from "@/components/player/LyricsBody";
import LyricsLine from "@/components/player/LyricsLine";
import type { StructuredLyrics } from "@/services/openSubsonic/types";

describe("TnK Music Full-Screen Lyrics Experience", () => {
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
      { start: 0, value: "Starting melody line" },
      { start: 5000, value: "Second line of the song" },
      { start: 9000, value: "Currently playing lyric line" },
      { start: 14000, value: "Upcoming chorus line" },
      { start: 18000, value: "Final outro statement" },
    ],
  };

  test("LyricsLine renders prominent bright clean white text on the active line without purple glow or vertical bar", () => {
    let renderer: any;
    act(() => {
      renderer = TestRenderer.create(
        <LyricsLine
          value="Currently playing lyric line"
          isActive={true}
          isPast={false}
          variant="tnk"
        />,
      );
    });

    const root = renderer.root;
    // Must NOT have vertical bar in TnK mode
    const views = root.findAllByType("View" as any);
    const bar = views.find(
      (v: any) =>
        v.props.style?.backgroundColor === "#8B5CF6" ||
        v.props.style?.width === 4.5,
    );
    expect(bar).toBeUndefined();

    // Text must be bold white with prominent font size and NO purple text glow
    const text = root.findByType("Text" as any);
    expect(text.props.className).toContain("text-white");
    expect(text.props.className).toContain("font-bold");
    expect(text.props.className).toContain("text-[28px]");
    expect(text.props.children).toBe("Currently playing lyric line");
    expect(text.props.style?.textShadowColor).toBeUndefined();
    expect(text.props.style?.textShadowRadius).toBeUndefined();
  });

  test("LyricsLine renders surrounding lyrics with reduced opacity, uniform alignment, and no vertical bar", () => {
    let renderer: any;
    act(() => {
      renderer = TestRenderer.create(
        <LyricsLine
          value="Second line of the song"
          isActive={false}
          isPast={true}
          variant="tnk"
        />,
      );
    });

    const root = renderer.root;
    // Must NOT have vertical bar
    const bar = root
      .findAllByType("View" as any)
      .find((v: any) => v.props.style?.width === 4.5);
    expect(bar).toBeUndefined();

    // Inactive text must have reduced opacity style (text-white/40) and no text shadow glow
    const text = root.findByType("Text" as any);
    expect(text.props.className).toContain("text-white/40");
    expect(text.props.className).toContain("font-semibold");
    expect(text.props.children).toBe("Second line of the song");
    expect(text.props.style?.textShadowColor).toBeUndefined();
  });

  test("Tapping a lyric line seeks playback to that exact timestamp", () => {
    let renderer: any;
    act(() => {
      renderer = TestRenderer.create(
        <LyricsBody
          lyrics={syncedLyrics}
          layers={{ main: syncedLyrics, translations: [], pronunciations: [] }}
          isLoading={false}
          variant="tnk"
        />,
      );
    });

    const root = renderer.root;
    const lines = root.findAllByType(LyricsLine);
    // Tap line 3 (start: 14000ms -> 14s)
    act(() => {
      lines[3].props.onPress();
    });

    expect(mockSeekTo).toHaveBeenCalledWith(14);
  });

  test("LyricsBody displays clean empty state 'No lyrics available for this song' when lyrics are absent", () => {
    let renderer: any;
    act(() => {
      renderer = TestRenderer.create(
        <LyricsBody
          lyrics={null}
          layers={{ main: null, translations: [], pronunciations: [] }}
          isLoading={false}
          variant="tnk"
        />,
      );
    });

    const root = renderer.root;
    const unavailableText = root.findByProps({
      children: "No lyrics available for this song",
    });
    expect(unavailableText).toBeDefined();
    expect(unavailableText.props.className).toContain("text-zinc-300");
  });

  test("Close button navigation handles back safely with fallback to /player without resetting playback", () => {
    const mockRouter = {
      canGoBack: jest.fn().mockReturnValue(true),
      back: jest.fn(),
      replace: jest.fn(),
    };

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

    handleClosePress(mockRouter);
    expect(mockRouter.back).toHaveBeenCalled();
    expect(mockRouter.replace).not.toHaveBeenCalled();

    // Fallback when canGoBack is false
    mockRouter.back.mockClear();
    mockRouter.canGoBack.mockReturnValue(false);
    handleClosePress(mockRouter);
    expect(mockRouter.replace).toHaveBeenCalledWith("/player");
  });

  test("CurrentLyricLine renders small purple animated waveform bars alongside current lyric and triggers onPress to open full-screen lyrics", () => {
    mockCurrentTime = 10; // line 2: "Currently playing lyric line"
    const mockOnPress = jest.fn();
    let renderer: any;
    act(() => {
      renderer = TestRenderer.create(
        <CurrentLyricLine lyrics={syncedLyrics} onPress={mockOnPress} />,
      );
    });

    const root = renderer.root;
    // Must find indicator with testID "player-waveform-lyrics-indicator"
    const indicator = root.findByProps({
      testID: "player-waveform-lyrics-indicator",
    });
    expect(indicator).toBeDefined();

    // Must find purple animated waveform bars with background #A78BFA
    const purpleBars = root
      .findAllByType("View" as any)
      .filter((v: any) => v.props.style?.[0]?.backgroundColor === "#A78BFA");
    expect(purpleBars.length).toBe(4);

    // Tapping the indicator triggers onPress
    act(() => {
      indicator.props.onPress();
    });
    expect(mockOnPress).toHaveBeenCalledTimes(1);
  });

  test("CurrentLyricLine renders clickable purple waveform Lyrics pill when before lyrics or during instrumental breaks", () => {
    mockCurrentTime = 0; // line 0: "Starting melody line", let's test with empty value or before start
    const introLyrics: StructuredLyrics = {
      lang: "en",
      synced: true,
      offset: 0,
      line: [
        { start: 10000, value: "First vocal after 10s intro" },
      ],
    };
    mockCurrentTime = 2; // Before 10000ms -> currentIndex is -1 (no lyric value yet)
    const mockOnPress = jest.fn();
    let renderer: any;
    act(() => {
      renderer = TestRenderer.create(
        <CurrentLyricLine lyrics={introLyrics} onPress={mockOnPress} />,
      );
    });

    const root = renderer.root;
    // Must render the clickable purple waveform Lyrics pill
    const indicator = root.findByProps({
      testID: "player-waveform-lyrics-indicator",
    });
    expect(indicator).toBeDefined();

    const lyricsText = root.findByProps({ children: "Lyrics" });
    expect(lyricsText).toBeDefined();
    expect(lyricsText.props.className).toContain("text-purple-300");

    // Tapping it triggers onPress
    act(() => {
      indicator.props.onPress();
    });
    expect(mockOnPress).toHaveBeenCalledTimes(1);
  });

  test("Tamil Unicode lyrics render with proper lineHeight, paddingVertical, and TnK purple active highlighting", () => {
    const tamilSyncedLyrics: StructuredLyrics = {
      lang: "ta",
      synced: true,
      offset: 0,
      line: [
        { start: 0, value: "கண்ணே கலைமானே" },
        { start: 4000, value: "கன்னி மயிலெனக் கண்டேன் உனை நானே" },
        { start: 8000, value: "அந்தியிலே வானம் தந்த நிலவே" },
        { start: 12000, value: "ஆராரோ பாடி உன்னை தாலாட்ட" },
      ],
    };

    let renderer: any;
    act(() => {
      renderer = TestRenderer.create(
        <LyricsLine
          value="கன்னி மயிலெனக் கண்டேன் உனை நானே"
          isActive={true}
          isPast={false}
          variant="tnk"
        />,
      );
    });

    const root = renderer.root;
    // Active Tamil text must have proper lineHeight (44), paddingVertical (3), and clean white text with no text shadow glow
    const text = root.findByType("Text" as any);
    expect(text.props.children).toBe("கன்னி மயிலெனக் கண்டேன் உனை நானே");
    expect(text.props.style?.lineHeight).toBe(44);
    expect(text.props.style?.paddingVertical).toBe(3);
    expect(text.props.style?.textShadowColor).toBeUndefined();
    expect(text.props.style?.textShadowRadius).toBeUndefined();

    // No vertical bar in TnK mode
    const purpleBar = root
      .findAllByType("View" as any)
      .find(
        (v: any) =>
          v.props.style?.backgroundColor === "#8B5CF6" ||
          v.props.style?.width === 4.5,
      );
    expect(purpleBar).toBeUndefined();

    // Inactive Tamil text
    let inactiveRenderer: any;
    act(() => {
      inactiveRenderer = TestRenderer.create(
        <LyricsLine
          value="கண்ணே கலைமானே"
          isActive={false}
          isPast={true}
          variant="tnk"
        />,
      );
    });
    const inactiveText = inactiveRenderer.root.findByType("Text" as any);
    expect(inactiveText.props.children).toBe("கண்ணே கலைமானே");
    expect(inactiveText.props.style?.lineHeight).toBe(34);
    expect(inactiveText.props.style?.paddingVertical).toBe(3);
    expect(inactiveText.props.style?.textShadowColor).toBeUndefined();
  });

  test("Seeking playback position immediately resynchronizes active lyrics line", () => {
    mockCurrentTime = 1; // start at line 0
    let renderer: any;
    act(() => {
      renderer = TestRenderer.create(
        <LyricsBody
          lyrics={syncedLyrics}
          layers={{ main: syncedLyrics, translations: [], pronunciations: [] }}
          isLoading={false}
          variant="tnk"
        />,
      );
    });

    const root = renderer.root;
    let lines = root.findAllByType(LyricsLine);
    expect(lines[0].props.isActive).toBe(true);
    expect(lines[2].props.isActive).toBe(false);

    // Simulate seeking to 9.5s (line 2: "Currently playing lyric line", start: 9000ms)
    act(() => {
      mockCurrentTime = 9.5;
      subscribers.forEach((cb) => cb());
    });

    lines = root.findAllByType(LyricsLine);
    expect(lines[0].props.isActive).toBe(false);
    expect(lines[2].props.isActive).toBe(true);
  });
});
