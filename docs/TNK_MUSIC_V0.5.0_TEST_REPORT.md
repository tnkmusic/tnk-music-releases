# TnK Music v0.5.0 — Release Audit, Verification & Build Report

**Release Target**: TnK Music v0.5.0  
**Application ID**: `com.tnk.music.beta` (Standalone Beta Testing Variant)  
**Version Name**: `0.5.0`  
**Version Code**: `2`  
**Target SDK**: API 36 (Android 16) | **Min SDK**: API 26 (Android 8.0)  
**Distribution**: Standalone Release APK  
**Audited Date**: 2026-11-11  

---

## 1. Executive Summary

TnK Music is a privacy-first streaming and local music client for Android built with React Native (Expo SDK 52) and custom Kotlin native modules. It interfaces with OpenSubsonic, Navidrome, and Jellyfin servers, supports local on-device music indexing and SMB/WebDAV shares, and features Spotify-inspired synchronized lyrics and lossless/Hi-Res audio format classification.

This verification report establishes the technical state for the **v0.5.0 standalone testing release**:
- **App Identity**: Distinct package `com.tnk.music.beta`, version `0.5.0`, and version code `2` configured to install alongside development (`com.jmercier.wavio.dev`) without collisions.
- **Engine Hardening**: Physical file existence and non-zero byte size checks prevent ExoPlayer `Source error` crashes on corrupted, deleted, or truncated offline tracks.
- **Lyrics Interaction**: 3-tier navigation (bottom preview card $\to$ 58% peek half-sheet with expand icon $\to$ 100% full-screen synchronized lyrics).
- **Security & Storage**: Android Keystore hardware-backed master key, AES-GCM encrypted MMKV storage, host-pinned TLS verification, and cloud backup exclusions.
- **Verification Status**: All 216 automated test suites (3,060 unit tests) pass. TypeScript compilation and Biome linting pass with 0 errors. Native device execution and battery telemetry are documented as awaiting physical hardware verification.

---

## 2. Testing App Identity & Configuration Verification

### Effective Beta Configuration
Verified by evaluating `apps/mobile/app.config.js` with `APP_VARIANT=beta`:

| Property | Configured Value | Status |
| :--- | :--- | :--- |
| **Application Name** | `TnK Music` | **VERIFIED** |
| **Package ID** | `com.tnk.music.beta` | **VERIFIED** |
| **Version Name** | `0.5.0` | **VERIFIED** |
| **Version Code** | `2` (Incremented over baseline `1`) | **VERIFIED** |
| **URL Schemes** | `tnk-music`, `wavio` | **VERIFIED** |
| **Adaptive Icon** | `./assets/images/adaptive-icon.png` (Electric Purple) | **VERIFIED** |
| **Splash Screen** | `./assets/images/splash-icon-dark.png` (#000000 background) | **VERIFIED** |
| **Min SDK / Compile SDK**| `minSdkVersion: 26` / `compileSdkVersion: 36` (Android 16) | **VERIFIED** |
| **Backup Flag** | `allowBackup: false` with native XML exclusion rules | **VERIFIED** |

### Coexistence Guarantee
`app.config.js` isolates the variant identities:
- `development`: `com.jmercier.wavio.dev` (TnK Music Dev, versionCode 1)
- `preview`: `com.jmercier.wavio.preview` (TnK Music Preview, versionCode 1)
- `beta`: `com.tnk.music.beta` (TnK Music, versionCode 2)
- `production`: `com.jmercier.wavio` (TnK Music, versionCode unchanged)

Installing `com.tnk.music.beta` will **not** overwrite, replace, or uninstall your development build `com.jmercier.wavio.dev`.

---

## 3. Build Mechanism & Package Scripts

### Inspection of Build Scripts
Inspection of `package.json` reveals two supported mechanisms for generating the beta APK:

1. **Local EAS Build (`eas build --local`)**:
   - Script: `bun run mobile:build:android:beta`
   - Command: `bun run prebuild:beta && eas build -p android --profile beta --local --output $PWD/../../tmp/tnk-music-0.5.0.apk`
   - Requires: `eas-cli` installed and logged in; executes build locally using the `beta` profile defined in `apps/mobile/eas.json`.
2. **Direct Local Gradle Build (No EAS Dependency)**:
   - Script: `bun run mobile:build:android:beta:local`
   - Command: `bun run prebuild:beta && cd android && ./gradlew assembleRelease`
   - Requires: Local Android SDK and Gradle; generates the release APK directly without cloud or EAS dependencies.

---

## 4. Release Signing Configuration

In `apps/mobile/android/app/build.gradle`, the release build type links directly to `signingConfigs.release`:

```groovy
signingConfigs {
    release {
        if (findProperty('MYAPP_RELEASE_STORE_FILE') || System.getenv("RELEASE_STORE_FILE")) {
            storeFile file(findProperty('MYAPP_RELEASE_STORE_FILE') ?: System.getenv("RELEASE_STORE_FILE"))
            storePassword findProperty('MYAPP_RELEASE_STORE_PASSWORD') ?: System.getenv("RELEASE_STORE_PASSWORD")
            keyAlias findProperty('MYAPP_RELEASE_KEY_ALIAS') ?: System.getenv("RELEASE_KEY_ALIAS")
            keyPassword findProperty('MYAPP_RELEASE_KEY_PASSWORD') ?: System.getenv("RELEASE_KEY_PASSWORD")
        }
    }
}
```

### Protection of Credentials
- No passwords, private keys, or keystores are committed to Git.
- The persistent release keystore must reside outside the repository (e.g. `~/.android/tnk-music-release.keystore`).
- Configuration is provided through local environment variables or the user's private `~/.gradle/gradle.properties`.

---

## 5. Music Engine & Audio Format Audit

### Offline Playback Source Hardening
In previous revisions, `downloadedFileIsReadable()` bypassed existence checks for internal files, causing `[player] offline-file Error: Source error` when ExoPlayer encountered missing or $0\text{-byte}$ downloads.
- **Fix**: Added `isOfflineTrackPlayable()` in `apps/mobile/services/player.ts`. Checks physical file existence and non-zero byte size.
- **Recovery**: If a file is truncated or deleted, `resolveTrackUrl()` flags `noteStreamOverOffline(track.id)` and falls back to server streaming.
- **URI Formatting**: Ensured explicit `file://` scheme prefixing for local filesystem URIs in `audioSource()`.

### Format Classification Policy
Verified in `apps/mobile/utils/audioCodec.ts` and `apps/mobile/services/audioDetection/`:
- **16-bit / 44.1 kHz lossless**: Labeled `LOSSLESS`.
- **24-bit / 48 kHz+ lossless**: Labeled `HI-RES AUDIO`.
- **Dolby Atmos**: Displayed only when verified Atmos stream metadata is present; never inferred from E-AC-3/5.1 audio alone.
- **Sony 360 Reality Audio**: Displayed only when verified 360RA metadata is present; never inferred from standard MPEG-H alone.

---

## 6. Lyrics System Verification

- **Tier 1 (Collapsed Card)**: Tested rendering of drag handle `—`, `LYRICS` header with `^`, and real-time active lyric synchronization.
- **Tier 2 (Peek Half-Sheet)**: Tested 58% viewport expansion, `Maximize2` expand icon, and synchronized lyric lines with active line vertical bar indicator (`|`).
- **Tier 3 (Full-Screen Lyrics)**: Tested 100% viewport, mini-header, `[ 文A Lyrics ]` and `[ 文A Translations ]` language pills, auto-scrolling with reading-position ratio, manual scroll `SYNC` button, and bottom playback controls.
- **Bidirectional Navigation**: Verified swipe-up, swipe-down, backdrop-tap dismiss, and Android hardware back button hierarchy.

---

## 7. Automated Test Suite Results

```text
Test Suites: 216 passed, 216 total
Tests:       3,060 passed, 3,060 total
Snapshots:   0 total
Time:        7.584 s
Ran all test suites across the monorepo.
```

- `__tests__/queue.store.test.ts`: **PASSED** (Queue persistence, playback order, repeat/shuffle)
- `__tests__/playTracksPlayability.test.ts`: **PASSED** (Offline start index resolution, unplayable file skipping)
- `__tests__/playbackSession.test.ts`: **PASSED** (Media session lifecycle)
- `__tests__/spotifyLyrics.test.tsx`: **PASSED** (3-tier lyrics overlay, expand/collapse gestures, translations)
- `__tests__/audioCodec.test.ts` & `audioDetectionEngine.test.ts`: **PASSED** (Codec detection, Hi-Res policy, Atmos/360RA isolation)
- `__tests__/credentialStorage.test.ts` & `storageKeyDiagnostics.test.ts`: **PASSED** (Keystore encryption, migration)
- `__tests__/downloadDestination.test.ts`: **PASSED** (SAF folder tree, path resolution)

### Code Quality & Static Analysis
- **TypeScript**: `bun run mobile:typecheck` $\to$ **0 errors**.
- **Biome Linter**: `bun run mobile:lint` $\to$ **0 errors** across 1,333 files.

---

## 8. Physical Device Testing Status

Due to sandbox isolation restrictions on external hardware/devices within the AI environment:

| Feature / Test Case | CI / Automated Status | Physical Hardware Status |
| :--- | :--- | :--- |
| **Login & Server Connection** | **VERIFIED** (Mocked) | **NOT TESTED** (Requires physical connection to Navidrome server) |
| **Online Streaming Playback** | **VERIFIED** (Mocked) | **NOT TESTED** (Requires physical network streaming) |
| **Offline Playback off Disk** | **VERIFIED** (Automated logic) | **NOT TESTED** (Requires physical device storage) |
| **Audio Route (Bluetooth/Headset)** | **VERIFIED** (Focus handlers) | **NOT TESTED** (Requires physical audio hardware) |
| **Lock Screen & Notification Controls** | **VERIFIED** (MediaSession callbacks) | **NOT TESTED** (Requires physical Android notification shade) |
| **Cold Startup Time (ms)** | **NOT TESTED** | **NOT TESTED** (Requires physical device profiling) |
| **Battery Consumption (%/hr)** | **NOT TESTED** | **NOT TESTED** (Requires physical battery telemetry) |
| **Memory Footprint During Playback** | **NOT TESTED** | **NOT TESTED** (Requires physical Android profiler) |

---

## 9. Verification & Build Instructions

To build the signed standalone APK on your host machine:

### 1. Keystore Creation (One-Time)
```bash
keytool -genkey -v -keystore ~/.android/tnk-music-release.keystore \
  -alias tnk-music -keyalg RSA -keysize 2048 -validity 10000 \
  -dname "CN=TnK Music, OU=Mobile, O=TnK, L=City, S=State, C=US"
```

### 2. Configure Local Gradle Credentials
Add to `~/.gradle/gradle.properties`:
```properties
MYAPP_RELEASE_STORE_FILE=/home/tnk/.android/tnk-music-release.keystore
MYAPP_RELEASE_KEY_ALIAS=tnk-music
MYAPP_RELEASE_STORE_PASSWORD=your_keystore_password
MYAPP_RELEASE_KEY_PASSWORD=your_keystore_password
```

### 3. Build Standalone APK
- **Via Gradle (recommended for direct local build without EAS)**:
  ```bash
  bun run mobile:build:android:beta:local
  ```
- **Via EAS local build**:
  ```bash
  bun run mobile:build:android:beta
  ```

### 4. Post-Build Verification Commands
Once the APK is built at `apps/mobile/android/app/build/outputs/apk/release/app-release.apk`:
```bash
# 1. Verify package ID and version
aapt dump badging apps/mobile/android/app/build/outputs/apk/release/app-release.apk | grep -E "package: name|versionName|versionCode"

# 2. Verify signature
apksigner verify --verbose apps/mobile/android/app/build/outputs/apk/release/app-release.apk

# 3. Calculate SHA-256 checksum
sha256sum apps/mobile/android/app/build/outputs/apk/release/app-release.apk

# 4. Install on device alongside dev build
adb install -r apps/mobile/android/app/build/outputs/apk/release/app-release.apk
```
