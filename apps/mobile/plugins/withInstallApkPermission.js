const { withAndroidManifest } = require("expo/config-plugins");

const PERMISSION = "android.permission.REQUEST_INSTALL_PACKAGES";

// Direct APK builds self-install updates (download APK → launch the system
// package installer), which requires REQUEST_INSTALL_PACKAGES on Android 8+.
// Store builds update via Google Play and must strip this restricted permission.
const withInstallApkPermission = (config) =>
  withAndroidManifest(config, (cfg) => {
    const manifest = cfg.modResults.manifest;
    const permissions = manifest["uses-permission"] || [];
    const isStore = process.env.EXPO_PUBLIC_DISTRIBUTION === "store";

    manifest["uses-permission"] = permissions.filter(
      (entry) => entry?.$?.["android:name"] !== PERMISSION,
    );
    if (!isStore) {
      manifest["uses-permission"].push({ $: { "android:name": PERMISSION } });
    }
    return cfg;
  });

module.exports = withInstallApkPermission;
