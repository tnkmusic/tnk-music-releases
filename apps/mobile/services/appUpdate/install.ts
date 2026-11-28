import type { File } from "expo-file-system";
import { getContentUriAsync } from "expo-file-system/legacy";
import * as IntentLauncher from "expo-intent-launcher";

export type InstallApkResult = "launched" | "canceled";

// Hands the downloaded APK to Android's system package installer. The installer
// requires a `content://` URI (a raw `file://` throws FileUriExposedException on
// API 24+), which getContentUriAsync produces via Expo's built-in FileProvider.
// FLAG_GRANT_READ_URI_PERMISSION (1) lets the installer read it, and
// RETURN_RESULT requests an explicit cancel result if the user backs out before
// confirming installation.
export async function installApk(file: File): Promise<InstallApkResult> {
  const contentUri = await getContentUriAsync(file.uri);
  const result = await IntentLauncher.startActivityAsync(
    "android.intent.action.VIEW",
    {
      data: contentUri,
      flags: 1,
      type: "application/vnd.android.package-archive",
      extra: {
        "android.intent.extra.RETURN_RESULT": true,
      },
    },
  );
  if (result?.resultCode === IntentLauncher.ResultCode.Canceled) {
    return "canceled";
  }
  return "launched";
}
