const mockDownloadFileAsync = jest.fn();
const mockDirCreate = jest.fn();
const mockSha256File = jest.fn();
const mockGetContentUriAsync = jest.fn();
const mockStartActivityAsync = jest.fn();

var mockTargetFile = {
  uri: "file:///cache/Updates/tnk-music-1.5.0-arm64-v8a.apk",
  exists: false,
  size: 0,
  delete: jest.fn(),
};

jest.mock("expo-file-system", () => ({
  Paths: { cache: "file:///cache" },
  Directory: jest.fn().mockImplementation(() => ({
    create: (...args: unknown[]) => mockDirCreate(...args),
  })),
  File: Object.assign(
    jest.fn().mockImplementation(() => mockTargetFile),
    {
      downloadFileAsync: (...args: unknown[]) => mockDownloadFileAsync(...args),
    },
  ),
}));

jest.mock("expo-file-system/legacy", () => ({
  getContentUriAsync: (...args: unknown[]) => mockGetContentUriAsync(...args),
}));

jest.mock("expo-intent-launcher", () => ({
  ResultCode: {
    Success: -1,
    Canceled: 0,
    FirstUser: 1,
  },
  startActivityAsync: (...args: unknown[]) => mockStartActivityAsync(...args),
}));

jest.mock("@/services/appUpdate/checksum", () => ({
  sha256File: (...args: unknown[]) => mockSha256File(...args),
}));

var mockSupportedCpuArchitectures: string[] | null = [
  "arm64-v8a",
  "armeabi-v7a",
];
jest.mock("expo-device", () => ({
  get supportedCpuArchitectures() {
    return mockSupportedCpuArchitectures;
  },
}));

import { pickApkAsset } from "@/services/appUpdate/arch";
import { AppUpdateError, downloadApk } from "@/services/appUpdate/download";
import { installApk } from "@/services/appUpdate/install";
import type { GithubReleaseAsset } from "@/services/appUpdate/types";

const validChecksum = "b".repeat(64);

const validAsset: GithubReleaseAsset = {
  name: "tnk-music-1.5.0-arm64-v8a.apk",
  size: 73425739,
  browser_download_url:
    "https://updates.tnk21.com/stable/tnk-music-1.5.0-arm64-v8a.apk",
  content_type: "application/vnd.android.package-archive",
  sha256: validChecksum,
};

describe("appUpdate download, arch, and install", () => {
  beforeEach(() => {
    mockDownloadFileAsync.mockReset();
    mockDirCreate.mockReset();
    mockSha256File.mockReset();
    mockGetContentUriAsync.mockReset();
    mockStartActivityAsync.mockReset();
    mockSupportedCpuArchitectures = ["arm64-v8a", "armeabi-v7a"];
    mockTargetFile = {
      uri: "file:///cache/Updates/tnk-music-1.5.0-arm64-v8a.apk",
      exists: false,
      size: 0,
      delete: jest.fn(),
    };
  });

  it("downloads, verifies size and SHA-256, and reports progress", async () => {
    const downloadedFile = {
      uri: mockTargetFile.uri,
      exists: true,
      size: validAsset.size,
      delete: jest.fn(),
    };
    mockDownloadFileAsync.mockImplementation(
      async (
        _url: string,
        _target: unknown,
        opts: {
          onProgress?: (p: {
            bytesWritten: number;
            totalBytes: number;
          }) => void;
        },
      ) => {
        opts.onProgress?.({
          bytesWritten: validAsset.size / 2,
          totalBytes: validAsset.size,
        });
        opts.onProgress?.({
          bytesWritten: validAsset.size,
          totalBytes: validAsset.size,
        });
        return downloadedFile;
      },
    );
    mockSha256File.mockReturnValue(validChecksum);

    const onProgress = jest.fn();
    const result = await downloadApk(validAsset, onProgress);

    expect(result).toBe(downloadedFile);
    expect(onProgress).toHaveBeenCalledWith(0.5);
    expect(onProgress).toHaveBeenCalledWith(1);
    expect(downloadedFile.delete).not.toHaveBeenCalled();
  });

  it("rejects and deletes APK when downloaded file size is wrong", async () => {
    const downloadedFile = {
      uri: mockTargetFile.uri,
      exists: true,
      size: 12345,
      delete: jest.fn(),
    };
    mockDownloadFileAsync.mockResolvedValue(downloadedFile);

    await expect(downloadApk(validAsset)).rejects.toMatchObject({
      name: "AppUpdateError",
      code: "incompleteDownload",
      message: "Downloaded APK is incomplete",
    });
    expect(downloadedFile.delete).toHaveBeenCalled();
  });

  it("rejects and deletes APK when SHA-256 checksum mismatches", async () => {
    const downloadedFile = {
      uri: mockTargetFile.uri,
      exists: true,
      size: validAsset.size,
      delete: jest.fn(),
    };
    mockDownloadFileAsync.mockResolvedValue(downloadedFile);
    mockSha256File.mockReturnValue("f".repeat(64));

    await expect(downloadApk(validAsset)).rejects.toMatchObject({
      name: "AppUpdateError",
      code: "checksumMismatch",
      message: "APK SHA-256 checksum verification failed",
    });
    expect(downloadedFile.delete).toHaveBeenCalled();
  });

  it("rejects when asset SHA-256 checksum is missing", async () => {
    const downloadedFile = {
      uri: mockTargetFile.uri,
      exists: true,
      size: validAsset.size,
      delete: jest.fn(),
    };
    mockDownloadFileAsync.mockResolvedValue(downloadedFile);

    const err = await downloadApk({ ...validAsset, sha256: undefined }).catch(
      (e) => e,
    );
    expect(err).toBeInstanceOf(AppUpdateError);
    expect(err.code).toBe("missingChecksum");
    expect(downloadedFile.delete).toHaveBeenCalled();
  });

  it("cleans up partial target file on download network failure", async () => {
    mockTargetFile.exists = true;
    mockDownloadFileAsync.mockRejectedValue(new Error("Connection reset"));

    await expect(downloadApk(validAsset)).rejects.toThrow("Connection reset");
    expect(mockTargetFile.delete).toHaveBeenCalled();
  });

  it("selects arm64-v8a first and returns null for unsupported architectures", () => {
    const armv7Asset: GithubReleaseAsset = {
      ...validAsset,
      name: "tnk-music-1.5.0-armeabi-v7a.apk",
    };

    expect(pickApkAsset([armv7Asset, validAsset])?.name).toBe(
      "tnk-music-1.5.0-arm64-v8a.apk",
    );

    mockSupportedCpuArchitectures = ["armeabi-v7a"];
    expect(pickApkAsset([validAsset])).toBeNull();
    expect(pickApkAsset([armv7Asset, validAsset])?.name).toBe(
      "tnk-music-1.5.0-armeabi-v7a.apk",
    );

    mockSupportedCpuArchitectures = ["x86_64"];
    expect(pickApkAsset([armv7Asset, validAsset])).toBeNull();
  });

  it("opens Android installer with content URI and detects cancellation", async () => {
    mockGetContentUriAsync.mockResolvedValue(
      "content://com.tnk.music.FileSystemFileProvider/cache/Updates/tnk-music-1.5.0-arm64-v8a.apk",
    );
    mockStartActivityAsync.mockResolvedValueOnce({ resultCode: 0 });

    const canceledResult = await installApk(mockTargetFile as never);
    expect(canceledResult).toBe("canceled");
    expect(mockStartActivityAsync).toHaveBeenCalledWith(
      "android.intent.action.VIEW",
      {
        data: "content://com.tnk.music.FileSystemFileProvider/cache/Updates/tnk-music-1.5.0-arm64-v8a.apk",
        flags: 1,
        type: "application/vnd.android.package-archive",
        extra: {
          "android.intent.extra.RETURN_RESULT": true,
        },
      },
    );

    mockStartActivityAsync.mockResolvedValueOnce({ resultCode: -1 });
    const launchedResult = await installApk(mockTargetFile as never);
    expect(launchedResult).toBe("launched");
  });
});
