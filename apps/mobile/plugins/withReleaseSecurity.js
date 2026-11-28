const { withAppBuildGradle, withDangerousMod } = require("expo/config-plugins");
const fs = require("node:fs");
const path = require("node:path");

const PROGUARD_RULES = `
# Expo Modules Architecture & JNI bindings
-keep class expo.modules.** { *; }
-keep interface expo.modules.** { *; }
-keepclassmembers class * {
    @com.facebook.react.bridge.ReactMethod *;
    @com.facebook.react.bridge.ReactModule *;
    @com.facebook.proguard.annotations.DoNotStrip *;
    native <methods>;
}

# Android Auto & MediaSession
-keep class androidx.media.** { *; }
-keep class android.support.v4.media.** { *; }

# Local Native Modules
-keep class expo.modules.audiotagger.** { *; }
-keep class expo.modules.upnpcast.** { *; }
-keep class expo.modules.smb.** { *; }
-keep class expo.modules.carauto.** { *; }
-keep class expo.modules.audiometadata.** { *; }
-keep class expo.modules.scanservice.** { *; }
-keep class expo.modules.audiowaveform.** { *; }
-keep class expo.modules.ssltrust.** { *; }

# MMKV & Nitro Modules
-keep class com.tencent.mmkv.** { *; }
-keep class com.margelo.nitro.** { *; }

# SMB & Optional Dependencies (SMBJ, MBassador)
-dontwarn javax.el.**
-dontwarn org.ietf.jgss.**
`;

function withReleaseSigning(config) {
  return withAppBuildGradle(config, (cfg) => {
    let contents = cfg.modResults.contents;
    // Replace debug signing fallback in release build type
    contents = contents.replace(
      /release\s*\{[\s\S]*?signingConfig signingConfigs\.debug/,
      (match) =>
        match.replace(
          "signingConfig signingConfigs.debug",
          `if (findProperty('MYAPP_RELEASE_STORE_FILE') || System.getenv("RELEASE_STORE_FILE")) {\n                signingConfig signingConfigs.release\n            }`,
        ),
    );

    // Add release signingConfig block if not present
    if (
      !contents.includes(
        "storeFile file(findProperty('MYAPP_RELEASE_STORE_FILE')",
      )
    ) {
      contents = contents.replace(
        /signingConfigs\s*\{/,
        `signingConfigs {\n        release {\n            if (findProperty('MYAPP_RELEASE_STORE_FILE') || System.getenv("RELEASE_STORE_FILE")) {\n                storeFile file(findProperty('MYAPP_RELEASE_STORE_FILE') ?: System.getenv("RELEASE_STORE_FILE"))\n                storePassword findProperty('MYAPP_RELEASE_STORE_PASSWORD') ?: System.getenv("RELEASE_STORE_PASSWORD")\n                keyAlias findProperty('MYAPP_RELEASE_KEY_ALIAS') ?: System.getenv("RELEASE_KEY_ALIAS")\n                keyPassword findProperty('MYAPP_RELEASE_KEY_PASSWORD') ?: System.getenv("RELEASE_KEY_PASSWORD")\n            }\n        }`,
      );
    }
    cfg.modResults.contents = contents;
    return cfg;
  });
}

function withReleaseProguard(config) {
  return withDangerousMod(config, [
    "android",
    async (cfg) => {
      const proguardPath = path.join(
        cfg.modRequest.platformProjectRoot,
        "app",
        "proguard-rules.pro",
      );
      if (fs.existsSync(proguardPath)) {
        let content = fs.readFileSync(proguardPath, "utf8");
        if (!content.includes("expo.modules.ssltrust")) {
          content += `\n${PROGUARD_RULES}\n`;
          fs.writeFileSync(proguardPath, content, "utf8");
        }
      }
      return cfg;
    },
  ]);
}

module.exports = function withReleaseSecurity(config) {
  return withReleaseProguard(withReleaseSigning(config));
};
