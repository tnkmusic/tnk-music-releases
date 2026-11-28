import * as Application from "expo-application";
import { pickApkAsset } from "@/services/appUpdate/arch";
import {
  AppUpdateError,
  downloadApk,
  type UpdateErrorCode,
} from "@/services/appUpdate/download";
import {
  fetchLatestRelease,
  GITHUB_BACKUP_REPO,
  isGithubRateLimited,
  releasesPageUrl,
  UPDATE_REPO,
} from "@/services/appUpdate/github";
import {
  type InstallApkResult,
  installApk,
} from "@/services/appUpdate/install";
import {
  checkUpdateServerHealth,
  fetchStableManifest,
} from "@/services/appUpdate/server";
import type {
  DownloadProgressHandler,
  GithubRelease,
  GithubReleaseAsset,
  GithubUpdate,
  UpdateSource,
} from "@/services/appUpdate/types";
import { isNewer } from "@/services/appUpdate/version";

export {
  isStoreUpdateAvailable,
  startStoreUpdate,
} from "@/services/appUpdate/store";
export type {
  GithubUpdate,
  UpdateSource,
} from "@/services/appUpdate/types";
export {
  AppUpdateError,
  checkUpdateServerHealth,
  GITHUB_BACKUP_REPO,
  type InstallApkResult,
  isGithubRateLimited,
  releasesPageUrl,
  UPDATE_REPO,
  type UpdateErrorCode,
};

function makeUpdate(
  release: GithubRelease,
  assets: GithubReleaseAsset[],
  source?: UpdateSource,
): GithubUpdate | null {
  const current = Application.nativeApplicationVersion;

  if (!isNewer(release.tag_name, current)) return null;

  return {
    version: release.tag_name.replace(/^v/, ""),
    release,
    asset: pickApkAsset(assets),
    ...(source ? { source } : {}),
  };
}

function githubAssetsWithChecksums(
  assets: GithubReleaseAsset[],
): GithubReleaseAsset[] {
  return assets.map((asset) => {
    const digest = asset.digest ?? "";
    const match = /^sha256:([a-f0-9]{64})$/i.exec(digest);

    return {
      ...asset,
      sha256: asset.sha256 ?? match?.[1]?.toLowerCase(),
    };
  });
}

async function checkGithubBackup(): Promise<GithubUpdate | null> {
  const release = await fetchLatestRelease(GITHUB_BACKUP_REPO);
  if (!release) return null;

  const assets = githubAssetsWithChecksums(release.assets ?? []);
  const update = makeUpdate(release, assets, "github");

  if (!update) return null;

  // Never offer automatic APK installation without a verifiable checksum.
  if (!update.asset?.sha256) {
    return { ...update, asset: null };
  }

  return update;
}

// The TnK server is primary. GitHub is consulted only when the server request
// or manifest validation fails.
export async function checkForGithubUpdate(): Promise<GithubUpdate | null> {
  try {
    const manifest = await fetchStableManifest();

    const assets: GithubReleaseAsset[] = manifest.assets.map((asset) => ({
      name: asset.filename,
      size: asset.size,
      browser_download_url: asset.url,
      content_type: "application/vnd.android.package-archive",
      sha256: asset.sha256,
    }));

    const release: GithubRelease = {
      tag_name: manifest.version,
      name: `TnK Music ${manifest.version}`,
      body: manifest.releaseNotes,
      html_url: "https://updates.tnk21.com/stable/",
      prerelease: false,
      draft: false,
      assets,
    };

    // A valid primary manifest is authoritative. Do not query GitHub just
    // because this installed version is already current.
    return makeUpdate(release, assets, "server");
  } catch (serverError) {
    try {
      const backup = await checkGithubBackup();

      if (backup) return backup;

      // A GitHub 404/no-release response cannot prove the app is current when
      // the primary server is unavailable.
      throw serverError;
    } catch (githubError) {
      if (isGithubRateLimited(githubError)) throw githubError;
      throw githubError === serverError ? serverError : githubError;
    }
  }
}

export async function downloadAndInstall(
  update: GithubUpdate,
  onProgress?: DownloadProgressHandler,
  signal?: AbortSignal,
  onInstallStart?: () => void,
): Promise<InstallApkResult> {
  if (!update.asset) {
    throw new Error("No verified APK is available for this device");
  }

  const file = await downloadApk(update.asset, onProgress, signal);
  onInstallStart?.();
  return installApk(file);
}
