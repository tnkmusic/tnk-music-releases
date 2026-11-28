import type { Line, StructuredLyrics } from "@/services/openSubsonic/types";
import {
  findCurrentLineIndex,
  hasLyricContent,
  isSyncedLyrics,
  parseLrcToStructuredLyrics,
  stripLyricTimeTokens,
} from "@/utils/lyrics";

describe("findCurrentLineIndex", () => {
  it("returns -1 before the first timestamp", () => {
    const lines: Line[] = [
      { value: "a", start: 1000 },
      { value: "b", start: 2000 },
    ];
    expect(findCurrentLineIndex(lines, 500)).toBe(-1);
  });

  it("returns the last line whose start is at or before the position", () => {
    const lines: Line[] = [
      { value: "a", start: 1000 },
      { value: "b", start: 2000 },
      { value: "c", start: 3000 },
    ];
    expect(findCurrentLineIndex(lines, 2500)).toBe(1);
    expect(findCurrentLineIndex(lines, 3000)).toBe(2);
  });

  it("highlights the first line of an equal-timestamp group (original language)", () => {
    const lines: Line[] = [
      { value: "original", start: 12000 },
      { value: "romanization", start: 12000 },
      { value: "translation", start: 12000 },
      { value: "next", start: 20000 },
    ];
    expect(findCurrentLineIndex(lines, 15000)).toBe(0);
    expect(findCurrentLineIndex(lines, 20000)).toBe(3);
  });

  it("returns -1 for an empty list", () => {
    expect(findCurrentLineIndex([], 1000)).toBe(-1);
  });

  // Missing starts coerce to 0, so untimed lines all compare equal and the
  // search resolves to a real index rather than -1. Callers must gate on
  // isSyncedLyrics instead of relying on this returning "no active line".
  it("cannot report the absence of an active line for untimed lines", () => {
    const lines: Line[] = [{ value: "a" }, { value: "b" }, { value: "c" }];
    expect(findCurrentLineIndex(lines, 30000)).not.toBe(-1);
  });
});

describe("isSyncedLyrics", () => {
  const build = (lyrics: Partial<StructuredLyrics>): StructuredLyrics => ({
    lang: "xxx",
    synced: false,
    line: [],
    ...lyrics,
  });

  it("is true when the layer is synced and carries timestamps", () => {
    expect(
      isSyncedLyrics(build({ synced: true, line: [{ value: "a", start: 0 }] })),
    ).toBe(true);
  });

  it("is false for an unsynced layer", () => {
    expect(
      isSyncedLyrics(build({ synced: false, line: [{ value: "a" }] })),
    ).toBe(false);
  });

  it("is false when a layer claims synced but carries no timestamps", () => {
    expect(
      isSyncedLyrics(
        build({ synced: true, line: [{ value: "a" }, { value: "b" }] }),
      ),
    ).toBe(false);
  });

  it("is true when only some lines carry timestamps", () => {
    expect(
      isSyncedLyrics(
        build({
          synced: true,
          line: [{ value: "a", start: 500 }, { value: "b" }],
        }),
      ),
    ).toBe(true);
  });

  it("is false for missing lyrics", () => {
    expect(isSyncedLyrics(null)).toBe(false);
    expect(isSyncedLyrics(undefined)).toBe(false);
  });
});

describe("stripLyricTimeTokens", () => {
  it("removes a bracketed stamp in leading, trailing and mid-line positions", () => {
    expect(stripLyricTimeTokens("[00:12.34]hello")).toBe("hello");
    expect(stripLyricTimeTokens("hello[00:12.34]")).toBe("hello");
    expect(stripLyricTimeTokens("hello [00:12.34] world")).toBe("hello world");
  });

  it("removes A2 word-level angle-bracket stamps", () => {
    expect(stripLyricTimeTokens("<00:12.34>hello <00:13.00>world")).toBe(
      "hello world",
    );
  });

  it("leaves ordinary text (including a colon) intact", () => {
    expect(stripLyricTimeTokens("meet me at 3:30 tonight")).toBe(
      "meet me at 3:30 tonight",
    );
  });
});

// A server that answers getLyricsBySongId with an entry holding no text (an
// empty LYRICS tag, an empty .lrc sidecar) used to win useSyncedLyrics'
// `list[0]` fallback and read as "the server has lyrics" — blanking the view and
// skipping the LRCLIB fallback for a track LRCLIB actually has.
describe("hasLyricContent", () => {
  const entry = (line: Line[]): StructuredLyrics => ({
    lang: "xxx",
    synced: false,
    line,
  });

  it("rejects an entry with no lines", () => {
    expect(hasLyricContent(entry([]))).toBe(false);
  });

  it("rejects an entry whose lines are all blank", () => {
    expect(hasLyricContent(entry([{ value: "" }, { value: "   " }]))).toBe(
      false,
    );
  });

  it("accepts an entry with any real text", () => {
    expect(hasLyricContent(entry([{ value: "" }, { value: "words" }]))).toBe(
      true,
    );
  });

  it("rejects null / undefined", () => {
    expect(hasLyricContent(null)).toBe(false);
    expect(hasLyricContent(undefined)).toBe(false);
  });
});

describe("parseLrcToStructuredLyrics", () => {
  it("keeps text for trailing-timestamp lines instead of emptying them", () => {
    const record = {
      syncedLyrics: "覚めないように目蓋閉じれば[00:17.75]",
    };
    const result = parseLrcToStructuredLyrics(record);
    expect(result?.synced).toBe(true);
    expect(result?.line).toEqual([
      { value: "覚めないように目蓋閉じれば", start: 17750 },
    ]);
  });

  it("keeps same-timestamp lines in original order", () => {
    const record = {
      syncedLyrics: [
        "[00:17.75]覚めないように目蓋閉じれば",
        "[00:17.75]sa me na i yo u ni ma bu ta to ji re ba",
        "[00:17.75]仿佛未醒来般闭上眼帘",
      ].join("\n"),
    };
    const result = parseLrcToStructuredLyrics(record);
    expect(result?.line.map((l) => l.value)).toEqual([
      "覚めないように目蓋閉じれば",
      "sa me na i yo u ni ma bu ta to ji re ba",
      "仿佛未醒来般闭上眼帘",
    ]);
    expect(result?.line.every((l) => l.start === 17750)).toBe(true);
  });

  it("strips time tokens from plain (unsynced) lyrics", () => {
    const record = {
      plainLyrics: "line one[00:01.00]\n\nline two",
    };
    const result = parseLrcToStructuredLyrics(record);
    expect(result?.synced).toBe(false);
    expect(result?.line).toEqual([
      { value: "line one" },
      { value: "line two" },
    ]);
  });

  it("filters out all LRC metadata headers ([ti:], [ar:], [by:], [al:], [offset:])", () => {
    const rawLrc = [
      "[ti:Ala Bolelo]",
      "[ar:Anirudh Ravichander; Arunraja Kamaraj]",
      "[al:Jailer 2 (Original Motion Picture Soundtrack)]",
      "[by:SpotBye]",
      "[length:04:14]",
      "[re:MiniLyrics]",
      "[offset:250]",
      "",
      "[00:12.40]Aaah kambala bole",
      "[00:15.20]Pakkam pala bole",
      "[00:18.50]Rokkam pala boleyyy.. hey",
    ].join("\n");

    const result = parseLrcToStructuredLyrics({ syncedLyrics: rawLrc });
    expect(result?.synced).toBe(true);
    expect(result?.offset).toBe(250);
    expect(result?.line.length).toBe(3);
    expect(result?.line.map((l) => l.value)).toEqual([
      "Aaah kambala bole",
      "Pakkam pala bole",
      "Rokkam pala boleyyy.. hey",
    ]);
    // Ensure no metadata tag leaked into lines
    expect(
      result?.line.some(
        (l) =>
          l.value.includes("Ala Bolelo") ||
          l.value.includes("SpotBye") ||
          l.value.includes("Anirudh"),
      ),
    ).toBe(false);
  });

  it("accurately parses both 2-digit and 3-digit millisecond timestamps", () => {
    const rawLrc = [
      "[00:12.40]Centiseconds line",
      "[01:23.500]Milliseconds line",
      "[00:05.8]Single digit tenths line",
    ].join("\n");

    const result = parseLrcToStructuredLyrics({ syncedLyrics: rawLrc });
    expect(result?.synced).toBe(true);
    // Sorts chronologically: 00:05.8 (5800ms), 00:12.40 (12400ms), 01:23.500 (83500ms)
    expect(result?.line).toEqual([
      { value: "Single digit tenths line", start: 5800 },
      { value: "Centiseconds line", start: 12400 },
      { value: "Milliseconds line", start: 83500 },
    ]);
  });

  it("expands multiple timestamps on a single line into separate chronological entries", () => {
    const rawLrc = [
      "[00:10.00][00:30.00]Chorus line",
      "[00:20.00]Verse line",
    ].join("\n");

    const result = parseLrcToStructuredLyrics({ syncedLyrics: rawLrc });
    expect(result?.synced).toBe(true);
    expect(result?.line).toEqual([
      { value: "Chorus line", start: 10000 },
      { value: "Verse line", start: 20000 },
      { value: "Chorus line", start: 30000 },
    ]);
  });

  it("handles seeking forward and backward correctly with offset", () => {
    const rawLrc = [
      "[offset:100]",
      "[00:10.00]Line 1",
      "[00:20.00]Line 2",
      "[00:30.00]Line 3",
      "[00:40.00]Line 4",
    ].join("\n");

    const result = parseLrcToStructuredLyrics({ syncedLyrics: rawLrc });
    expect(result?.synced).toBe(true);
    const lines = result?.line ?? [];
    const offsetMs = result?.offset ?? 0;

    // Helper simulating player progress calculation:
    const getActiveIndex = (currentTimeSec: number) => {
      const posMs = currentTimeSec * 1000 + offsetMs;
      return findCurrentLineIndex(lines, posMs);
    };

    // Before line 1
    expect(getActiveIndex(5)).toBe(-1);
    // At line 1 (10s)
    expect(getActiveIndex(10)).toBe(0);
    // Seek forward to 25s (between line 2 and 3) -> should be Line 2 (index 1)
    expect(getActiveIndex(25)).toBe(1);
    // Seek forward to 35s -> Line 3 (index 2)
    expect(getActiveIndex(35)).toBe(2);
    // Seek backward to 15s -> Line 1 (index 0)
    expect(getActiveIndex(15)).toBe(0);
    // Seek backward before start -> -1
    expect(getActiveIndex(2)).toBe(-1);
  });

  it("preserves plain unsynced lyrics without inventing timestamps and strips metadata", () => {
    const plainText = [
      "[ti:Ala Bolelo]",
      "[ar:Anirudh]",
      "First line of lyrics",
      "Second line of lyrics",
      "Third line of lyrics",
    ].join("\n");

    const result = parseLrcToStructuredLyrics({ plainLyrics: plainText });
    expect(result?.synced).toBe(false);
    expect(result?.line).toEqual([
      { value: "First line of lyrics" },
      { value: "Second line of lyrics" },
      { value: "Third line of lyrics" },
    ]);
    expect(result?.line.every((l) => l.start === undefined)).toBe(true);
  });
});
