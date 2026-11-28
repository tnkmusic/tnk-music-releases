const mockFetchStableManifest = jest.fn();
const mockFetchLatestRelease = jest.fn();

jest.mock("expo-application", () => ({
  nativeApplicationVersion: "1.4.0",
}));

jest.mock("@/services/appUpdate/server", () => ({
  fetchStableManifest: (...args: unknown[]) => mockFetchStableManifest(...args),
}));

jest.mock("@/services/appUpdate/github", () => ({
  UPDATE_REPO: "",
  GITHUB_BACKUP_REPO: "nirmal-simats/tnk-music-releases",
  releasesPageUrl:
    "https://github.com/nirmal-simats/tnk-music-releases/releases",
  isGithubRateLimited: (error: unknown) =>
    (error as { status?: number })?.status === 403 ||
    (error as { status?: number })?.status === 429,
  fetchLatestRelease: (...args: unknown[]) => mockFetchLatestRelease(...args),
}));

const mockPickApkAsset = jest.fn();
const mockDownloadApk = jest.fn();
const mockInstallApk = jest.fn();

jest.mock("@/services/appUpdate/arch", () => ({
  pickApkAsset: (...args: unknown[]) => mockPickApkAsset(...args),
}));

jest.mock("@/services/appUpdate/download", () => {
  const actual = jest.requireActual("@/services/appUpdate/download");
  return {
    AppUpdateError: actual.AppUpdateError,
    downloadApk: (...args: unknown[]) => mockDownloadApk(...args),
  };
});

jest.mock("@/services/appUpdate/install", () => ({
  installApk: (...args: unknown[]) => mockInstallApk(...args),
}));

jest.mock("@/services/appUpdate/store", () => ({
  isStoreUpdateAvailable: jest.fn(),
  startStoreUpdate: jest.fn(),
}));

import { checkForGithubUpdate, downloadAndInstall } from "@/services/appUpdate";

const checksum = "a".repeat(64);

const serverManifest = {
  channel: "stable" as const,
  version: "1.5.0",
  releaseNotes: "TnK Music improvements.",
  assets: [
    {
      abi: "arm64-v8a" as const,
      filename: "tnk-music-1.5.0-arm64-v8a.apk",
      size: 150000000,
      sha256: checksum,
      url: "https://updates.tnk21.com/stable/tnk-music-1.5.0-arm64-v8a.apk",
    },
  ],
};

const githubRelease = (digest?: string) => ({
  tag_name: "v1.5.0",
  name: "TnK Music 1.5.0",
  body: "Backup release notes.",
  html_url:
    "https://github.com/nirmal-simats/tnk-music-releases/releases/tag/v1.5.0",
  prerelease: false,
  draft: false,
  assets: [
    {
      name: "tnk-music-1.5.0-arm64-v8a.apk",
      size: 150000000,
      browser_download_url:
        "https://github.com/nirmal-simats/tnk-music-releases/releases/download/v1.5.0/tnk-music-1.5.0-arm64-v8a.apk",
      content_type: "application/vnd.android.package-archive",
      ...(digest ? { digest } : {}),
    },
  ],
});

describe("TnK update source integration", () => {
  beforeEach(() => {
    mockFetchStableManifest.mockReset();
    mockFetchLatestRelease.mockReset();
    mockDownloadApk.mockReset();
    mockInstallApk.mockReset();
    mockPickApkAsset.mockImplementation(
      (assets: { name: string }[]) =>
        assets.find((asset) => asset.name.includes("arm64-v8a")) ?? null,
    );
  });

  it("uses the TnK server when it has a newer stable release", async () => {
    mockFetchStableManifest.mockResolvedValue(serverManifest);

    const result = await checkForGithubUpdate();

    expect(result?.version).toBe("1.5.0");
    expect(result?.asset?.sha256).toBe(checksum);
    expect(result?.release.html_url).toBe("https://updates.tnk21.com/stable/");
    expect(mockFetchLatestRelease).not.toHaveBeenCalled();
  });

  it("does not query GitHub when the valid server manifest is current", async () => {
    mockFetchStableManifest.mockResolvedValue({
      ...serverManifest,
      version: "1.4.0",
      assets: [
        {
          ...serverManifest.assets[0],
          filename: "tnk-music-1.4.0-arm64-v8a.apk",
          url: "https://updates.tnk21.com/stable/tnk-music-1.4.0-arm64-v8a.apk",
        },
      ],
    });

    await expect(checkForGithubUpdate()).resolves.toBeNull();
    expect(mockFetchLatestRelease).not.toHaveBeenCalled();
  });

  it("uses GitHub when the TnK server is unavailable", async () => {
    mockFetchStableManifest.mockRejectedValue(new Error("Server unavailable"));
    mockFetchLatestRelease.mockResolvedValue(
      githubRelease(`sha256:${checksum}`),
    );

    const result = await checkForGithubUpdate();

    expect(mockFetchLatestRelease).toHaveBeenCalledWith(
      "nirmal-simats/tnk-music-releases",
    );
    expect(result?.version).toBe("1.5.0");
    expect(result?.asset?.sha256).toBe(checksum);
    expect(result?.release.html_url).toContain("github.com");
  });

  it("offers browser fallback when GitHub has no SHA-256 digest", async () => {
    mockFetchStableManifest.mockRejectedValue(new Error("Server unavailable"));
    mockFetchLatestRelease.mockResolvedValue(githubRelease());

    const result = await checkForGithubUpdate();

    expect(result?.version).toBe("1.5.0");
    expect(result?.asset).toBeNull();
  });

  it("does not report an update when GitHub backup has no newer release", async () => {
    mockFetchStableManifest.mockRejectedValue(new Error("Server unavailable"));
    mockFetchLatestRelease.mockResolvedValue(null);

    await expect(checkForGithubUpdate()).rejects.toThrow("Server unavailable");
  });

  it("reports failure when both update sources are unavailable", async () => {
    mockFetchStableManifest.mockRejectedValue(new Error("Server unavailable"));
    mockFetchLatestRelease.mockRejectedValue(new Error("GitHub unavailable"));

    await expect(checkForGithubUpdate()).rejects.toThrow("GitHub unavailable");
  });

  it("rejects older releases than the installed version", async () => {
    mockFetchStableManifest.mockResolvedValue({
      ...serverManifest,
      version: "1.3.9",
      assets: [
        {
          ...serverManifest.assets[0],
          filename: "tnk-music-1.3.9-arm64-v8a.apk",
          url: "https://updates.tnk21.com/stable/tnk-music-1.3.9-arm64-v8a.apk",
        },
      ],
    });

    await expect(checkForGithubUpdate()).resolves.toBeNull();
  });

  it("returns null asset when device architecture is unsupported", async () => {
    mockFetchStableManifest.mockResolvedValue(serverManifest);
    mockPickApkAsset.mockReturnValueOnce(null);

    const result = await checkForGithubUpdate();

    expect(result?.version).toBe("1.5.0");
    expect(result?.asset).toBeNull();
    if (!result) throw new Error("Expected update to be defined");
    await expect(downloadAndInstall(result)).rejects.toThrow(
      "No verified APK is available for this device",
    );
  });

  it("runs install start callback and returns canceled outcome", async () => {
    mockFetchStableManifest.mockResolvedValue(serverManifest);
    const fakeFile = { uri: "file:///cache/Updates/tnk-music-1.5.0.apk" };
    mockDownloadApk.mockResolvedValue(fakeFile);
    mockInstallApk.mockResolvedValue("canceled");

    const update = await checkForGithubUpdate();
    if (!update) throw new Error("Expected update to be defined");
    const onInstallStart = jest.fn();
    const outcome = await downloadAndInstall(
      update,
      undefined,
      undefined,
      onInstallStart,
    );

    expect(onInstallStart).toHaveBeenCalledTimes(1);
    expect(mockInstallApk).toHaveBeenCalledWith(fakeFile);
    expect(outcome).toBe("canceled");
  });
});
