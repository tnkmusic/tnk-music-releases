import TestRenderer, { act } from "react-test-renderer";
import LyricsPreviewCard from "@/components/player/LyricsPreviewCard";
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

describe("LyricsPreviewCard Component", () => {
  const onShowLyrics = jest.fn();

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
      { start: 0, value: "Intro instrumental" },
      { start: 5000, value: "Every wrong became my right" },
      { start: 9000, value: "One sun and one moon tonight" },
      { start: 12000, value: "Pore dodankit ore pati iangit" },
      { start: 15000, value: "Ay (tere bin)" },
      { start: 20000, value: "Final outro" },
    ],
  };

  const unsyncedLyrics: StructuredLyrics = {
    lang: "en",
    synced: false,
    offset: 0,
    line: [
      { value: "First line of the poem" },
      { value: "Second line of the poem" },
      { value: "Third line of the poem" },
      { value: "Fourth line of the poem" },
    ],
  };

  it("renders synced lyrics with currently synchronized line highlighted based on playback position", () => {
    mockCurrentTime = 10; // 10s -> line 2: "One sun and one moon tonight"
    let renderer: TestRenderer.ReactTestRenderer =
      undefined as unknown as TestRenderer.ReactTestRenderer;
    act(() => {
      renderer = TestRenderer.create(
        <LyricsPreviewCard lyrics={syncedLyrics} onShowLyrics={onShowLyrics} />,
      );
    });

    const root = renderer.root;
    // Heading
    const heading = root.findByProps({ children: "Lyrics preview" });
    expect(heading).toBeTruthy();

    // Active line should carry text-white and font-bold
    const activeText = root.findByProps({
      children: "One sun and one moon tonight",
    });
    expect(activeText).toBeTruthy();
    expect(activeText.props.className).toContain("text-white");
    expect(activeText.props.className).toContain("font-bold");

    // Preceding line should be softer
    const softText = root.findByProps({
      children: "Every wrong became my right",
    });
    expect(softText).toBeTruthy();
    expect(softText.props.className).toContain("text-[#FFD1D5]/80");

    // Button should be present
    const button = root.findByProps({ testID: "player-show-lyrics-button" });
    expect(button).toBeTruthy();
  });

  it("dynamically advances active line when playback position updates", () => {
    mockCurrentTime = 6; // 6s -> line 1: "Every wrong became my right"
    let renderer: TestRenderer.ReactTestRenderer =
      undefined as unknown as TestRenderer.ReactTestRenderer;
    act(() => {
      renderer = TestRenderer.create(
        <LyricsPreviewCard lyrics={syncedLyrics} onShowLyrics={onShowLyrics} />,
      );
    });

    const root = renderer.root;
    const line1 = root.findByProps({ children: "Every wrong became my right" });
    expect(line1.props.className).toContain("font-bold");

    // Advance to 13s -> line 3: "Pore dodankit ore pati iangit"
    mockCurrentTime = 13;
    act(() => {
      for (const sub of subscribers) {
        sub();
      }
    });

    const line3 = root.findByProps({
      children: "Pore dodankit ore pati iangit",
    });
    expect(line3.props.className).toContain("font-bold");
    expect(line3.props.className).toContain("text-white");
  });

  it("renders embedded unsynced lyrics without simulated timestamp synchronization", () => {
    let renderer: TestRenderer.ReactTestRenderer =
      undefined as unknown as TestRenderer.ReactTestRenderer;
    act(() => {
      renderer = TestRenderer.create(
        <LyricsPreviewCard
          lyrics={unsyncedLyrics}
          onShowLyrics={onShowLyrics}
        />,
      );
    });

    const root = renderer.root;
    const l1 = root.findByProps({ children: "First line of the poem" });
    const l2 = root.findByProps({ children: "Second line of the poem" });
    const l3 = root.findByProps({ children: "Third line of the poem" });
    const l4 = root.findByProps({ children: "Fourth line of the poem" });

    expect(l1).toBeTruthy();
    expect(l2).toBeTruthy();
    expect(l3).toBeTruthy();
    expect(l4).toBeTruthy();

    // None should have active font-bold text-[20px] styling
    expect(l1.props.className).not.toContain("text-[20px]");
    expect(l1.props.className).toContain("text-[#FFD1D5]/80");

    const button = root.findByProps({ testID: "player-show-lyrics-button" });
    expect(button).toBeTruthy();
  });

  it("displays clean empty state when lyrics are unavailable", () => {
    let renderer: TestRenderer.ReactTestRenderer =
      undefined as unknown as TestRenderer.ReactTestRenderer;
    act(() => {
      renderer = TestRenderer.create(
        <LyricsPreviewCard lyrics={null} onShowLyrics={onShowLyrics} />,
      );
    });

    const root = renderer.root;
    expect(
      root.findByProps({ children: "Lyrics aren't available for this song" }),
    ).toBeTruthy();
    const buttons = root.findAllByProps({
      testID: "player-show-lyrics-button",
    });
    expect(buttons.length).toBe(0);
  });

  it("displays loading state while lyrics are being fetched", () => {
    let renderer: TestRenderer.ReactTestRenderer =
      undefined as unknown as TestRenderer.ReactTestRenderer;
    act(() => {
      renderer = TestRenderer.create(
        <LyricsPreviewCard
          lyrics={null}
          isLoading={true}
          onShowLyrics={onShowLyrics}
        />,
      );
    });

    const root = renderer.root;
    expect(root.findByProps({ children: "Loading lyrics..." })).toBeTruthy();
    const buttons = root.findAllByProps({
      testID: "player-show-lyrics-button",
    });
    expect(buttons.length).toBe(0);
  });

  it("triggers onShowLyrics when tapping 'Show lyrics' button or card", () => {
    let renderer: TestRenderer.ReactTestRenderer =
      undefined as unknown as TestRenderer.ReactTestRenderer;
    act(() => {
      renderer = TestRenderer.create(
        <LyricsPreviewCard lyrics={syncedLyrics} onShowLyrics={onShowLyrics} />,
      );
    });

    const root = renderer.root;
    const button = root.findByProps({ testID: "player-show-lyrics-button" });
    act(() => {
      button.props.onPress();
    });
    expect(onShowLyrics).toHaveBeenCalledTimes(1);

    const card = root.findByProps({ testID: "player-lyrics-preview-card" });
    act(() => {
      card.props.onPress();
    });
    expect(onShowLyrics).toHaveBeenCalledTimes(2);
  });
});
