// A downloadable binary attached to a GitHub release.
export type GithubReleaseAsset = {
  name: string;
  size: number;
  browser_download_url: string;
  content_type: string;
  // SHA-256 supplied by the trusted update manifest or GitHub release.
  sha256?: string;
  digest?: string | null;
};

// Subset of the GitHub "latest release" payload we rely on.
export type GithubRelease = {
  tag_name: string;
  name: string | null;
  body: string | null;
  html_url: string;
  prerelease: boolean;
  draft: boolean;
  assets: GithubReleaseAsset[];
};

export type SemVer = {
  major: number;
  minor: number;
  patch: number;
};

export type UpdateSource = "server" | "github";

// A newer release than the running version: the parsed version, the release
// metadata (for changelog + fallback link) and the arch-matched APK to install.
// `asset` is null when no published APK matches this device's ABI (e.g. an x86
// emulator) — the UI then offers only the browser fallback.
export type GithubUpdate = {
  version: string;
  release: GithubRelease;
  asset: GithubReleaseAsset | null;
  source?: UpdateSource;
};

export type UpdateErrorCode =
  | "incompleteDownload"
  | "missingChecksum"
  | "checksumMismatch"
  | "downloadFailed"
  | "installFailed";

/**
 * Typed error raised during APK download and integrity verification so the UI
 * can show specific size, checksum, or network diagnostics.
 */
export class AppUpdateError extends Error {
  readonly code: UpdateErrorCode;

  constructor(code: UpdateErrorCode, message: string) {
    super(message);
    this.name = "AppUpdateError";
    this.code = code;
  }
}

export type DownloadProgressHandler = (fraction: number) => void;
