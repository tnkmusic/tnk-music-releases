import {
  parseStableManifest,
  type StableManifest,
} from "@/services/appUpdate/manifest";

const validManifest: StableManifest = {
  channel: "stable",
  version: "1.5.0",
  releaseNotes: "Performance improvements and bug fixes.",
  assets: [
    {
      abi: "arm64-v8a",
      filename: "tnk-music-1.5.0-arm64-v8a.apk",
      size: 150000000,
      sha256: "a".repeat(64),
      url: "https://updates.tnk21.com/stable/tnk-music-1.5.0-arm64-v8a.apk",
    },
  ],
};

describe("appUpdate/manifest", () => {
  it("accepts a valid stable manifest", () => {
    expect(parseStableManifest(validManifest)).toEqual(validManifest);
  });

  it("normalizes the checksum to lowercase", () => {
    const input = {
      ...validManifest,
      assets: [
        {
          ...validManifest.assets[0],
          sha256: "A".repeat(64),
        },
      ],
    };

    expect(parseStableManifest(input).assets[0].sha256).toBe("a".repeat(64));
  });

  it("rejects a non-stable channel", () => {
    expect(() =>
      parseStableManifest({ ...validManifest, channel: "beta" }),
    ).toThrow("Unsupported update channel");
  });

  it("rejects an invalid version", () => {
    expect(() =>
      parseStableManifest({ ...validManifest, version: "latest" }),
    ).toThrow("Invalid update version");
  });

  it("rejects a missing checksum", () => {
    const input = {
      ...validManifest,
      assets: [{ ...validManifest.assets[0], sha256: "" }],
    };

    expect(() => parseStableManifest(input)).toThrow(
      "Invalid APK SHA-256 checksum",
    );
  });

  it("rejects an untrusted download host", () => {
    const input = {
      ...validManifest,
      assets: [
        {
          ...validManifest.assets[0],
          url: "https://example.com/stable/tnk-music-1.5.0-arm64-v8a.apk",
        },
      ],
    };

    expect(() => parseStableManifest(input)).toThrow(
      "APK download URL is not trusted",
    );
  });

  it.each([
    "http://updates.tnk21.com/stable/tnk-music-1.5.0-arm64-v8a.apk",
    "https://updates.tnk21.com:8443/stable/tnk-music-1.5.0-arm64-v8a.apk",
    "https://updates.tnk21.com/stable/android/tnk-music-1.5.0-arm64-v8a.apk",
    "https://updates.tnk21.com/stable/tnk-music-1.5.0-arm64-v8a.apk?cache=bust",
    "https://user:pass@updates.tnk21.com/stable/tnk-music-1.5.0-arm64-v8a.apk",
    "not-a-valid-url",
  ])("rejects invalid download URL: %s", (badUrl) => {
    const input = {
      ...validManifest,
      assets: [{ ...validManifest.assets[0], url: badUrl }],
    };

    expect(() => parseStableManifest(input)).toThrow();
  });

  it("rejects an incorrect filename", () => {
    const input = {
      ...validManifest,
      assets: [
        {
          ...validManifest.assets[0],
          filename: "../malicious.apk",
        },
      ],
    };

    expect(() => parseStableManifest(input)).toThrow("Invalid APK filename");
  });

  it("rejects duplicate architectures", () => {
    const input = {
      ...validManifest,
      assets: [
        ...validManifest.assets,
        {
          ...validManifest.assets[0],
          filename: "tnk-music-1.5.0-arm64-v8a.apk",
        },
      ],
    };

    expect(() => parseStableManifest(input)).toThrow(
      "Duplicate APK architecture",
    );
  });

  it("rejects an invalid file size", () => {
    const input = {
      ...validManifest,
      assets: [{ ...validManifest.assets[0], size: -1 }],
    };

    expect(() => parseStableManifest(input)).toThrow("Invalid APK file size");
  });

  it("rejects an empty asset list", () => {
    expect(() => parseStableManifest({ ...validManifest, assets: [] })).toThrow(
      "Update manifest contains no APK assets",
    );
  });
});
