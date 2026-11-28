import { Directory, File, Paths } from "expo-file-system";
import { sha256File } from "@/services/appUpdate/checksum";
import {
  AppUpdateError,
  type DownloadProgressHandler,
  type GithubReleaseAsset,
  type UpdateErrorCode,
} from "@/services/appUpdate/types";

export { AppUpdateError, type UpdateErrorCode };

// Downloads the release APK into the cache under a stable name and returns the
// local file. Progress is reported as a 0..1 fraction (skipped when the server
// omits Content-Length). The finished file's size and SHA-256 checksum are
// validated before handing off to Android's package installer; a partial or
// mismatched file is deleted so a retry starts clean.
export async function downloadApk(
  asset: GithubReleaseAsset,
  onProgress?: DownloadProgressHandler,
  signal?: AbortSignal,
): Promise<File> {
  const dir = new Directory(Paths.cache, "Updates");
  dir.create({ idempotent: true, intermediates: true });

  const target = new File(dir, asset.name);
  if (target.exists) target.delete();

  try {
    const file = await File.downloadFileAsync(
      asset.browser_download_url,
      target,
      {
        idempotent: true,
        signal,
        onProgress: onProgress
          ? ({ bytesWritten, totalBytes }) => {
              if (totalBytes > 0) {
                onProgress(Math.min(1, bytesWritten / totalBytes));
              }
            }
          : undefined,
      },
    );

    if (!file.exists || (asset.size > 0 && file.size !== asset.size)) {
      if (file.exists) file.delete();
      throw new AppUpdateError(
        "incompleteDownload",
        "Downloaded APK is incomplete",
      );
    }

    if (!asset.sha256 || !/^[a-f0-9]{64}$/i.test(asset.sha256)) {
      file.delete();
      throw new AppUpdateError(
        "missingChecksum",
        "APK SHA-256 checksum is missing or invalid",
      );
    }

    const actualSha256 = sha256File(file);

    if (actualSha256 !== asset.sha256.toLowerCase()) {
      file.delete();
      throw new AppUpdateError(
        "checksumMismatch",
        "APK SHA-256 checksum verification failed",
      );
    }

    return file;
  } catch (error) {
    if (target.exists) target.delete();
    throw error;
  }
}
