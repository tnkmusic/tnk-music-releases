<div align="center">
  <img src="./apps/mobile/assets/images/logo.svg" alt="TnK Music logo" width="144" height="144" />

  <h1>TnK Music</h1>

  <p><strong>Your personal music streaming experience.</strong></p>

  <p>
    <a href="https://github.com/tnkmusic/tnk-music-releases/releases"><img src="https://img.shields.io/github/v/release/tnkmusic/tnk-music-releases?style=for-the-badge&color=5425D8&labelColor=09090B" alt="Latest release" /></a>
    <a href="./LICENSE.txt"><img src="https://img.shields.io/github/license/tnkmusic/tnk-music-releases?style=for-the-badge&color=853BFA&labelColor=09090B" alt="MIT License" /></a>
    <img src="https://img.shields.io/badge/Android-8.0%2B-FF665A?style=for-the-badge&labelColor=09090B" alt="Android 8.0+" />
    <a href="https://github.com/tnkmusic/tnk-music-releases/actions/workflows/ci.yml"><img src="https://github.com/tnkmusic/tnk-music-releases/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
  </p>

  <p>
    <a href="#apk-download--installation">Download APK</a> ·
    <a href="#features">Features</a> ·
    <a href="#supported-servers">Supported Servers</a> ·
    <a href="#android-widgets">Android Widgets</a> ·
    <a href="#development">Development</a>
  </p>
</div>

---

## Overview

**TnK Music** is a privacy-focused mobile music client built with React Native and Expo for Android (with iOS support in progress). Connect directly to self-hosted **Navidrome**, **Jellyfin**, and **OpenSubsonic** servers—or play directly from device storage, SMB shares, and WebDAV—inside a dark-obsidian interface designed around TnK's signature electric purple and coral visual identity.

- **Official brand:** TnK
- **Repository:** [`tnkmusic/tnk-music-releases`](https://github.com/tnkmusic/tnk-music-releases)
- **License:** MIT ([`LICENSE.txt`](./LICENSE.txt))

---

## Table of Contents

- [Features](#features)
- [Supported Servers](#supported-servers)
- [Screenshots & Brand Gallery](#screenshots--brand-gallery)
- [APK Download & Installation](#apk-download--installation)
- [Android Widgets](#android-widgets)
- [Development](#development)
- [Technology Stack](#technology-stack)
- [Project Structure](#project-structure)
- [License & Acknowledgements](#license--acknowledgements)

---

## Features

### Multi-Source Music Library
- Stream directly from **Navidrome**, **Jellyfin**, and **OpenSubsonic** servers, or index local folders, **SMB**, and **WebDAV** shares.
- Multi-server support with isolated per-server/per-user storage scopes, primary/fallback route switching, and custom TLS / mTLS client certificates (`modules/ssl-trust`).
- Music folder discovery and filtering across Home, Search, Library, and Offline views.

### Playback, Lyrics & Audio Quality
- Full-featured player with background playback (`expo-audio`), gesture navigation, queue reordering, bookmarks, sleep timer, equalizer, replay gain, and endless playback.
- Real-time codec, container, bitrate, sample rate, bit depth, and lossless / Hi-Res audio quality analysis (`services/audioDetection`).
- Cached audio waveform seekbar (`modules/audio-waveform`) analyzed once without using cellular data.
- Synchronized lyrics via [LRCLIB](https://lrclib.net/) and word-by-word karaoke lyrics (Navidrome), with preview card, half-sheet, and full-screen synchronized views.

### Offline Listening
- Download tracks, albums, and playlists for offline playback, with automatic caching options for favorites or full libraries.
- Dedicated **Offline** tab with downloaded songs management, storage breakdown inspection, physical file integrity checks, and queued offline action synchronization.

### Connected Ecosystem & Remote Playback
- **Android Auto:** Headless-safe `MediaBrowserServiceCompat` integration (`modules/car-auto`) with browse tree caching and on-demand album loading.
- **Android Home-Screen Widgets & Shortcuts:** Three redesigned obsidian/purple/coral home-screen widgets plus dynamic launcher shortcuts.
- **Remote Casting:** Chromecast, UPnP / DLNA renderers (`modules/upnp-cast`), and Subsonic / OpenSubsonic Jukebox mode.
- **Metadata & Scrobbling:** Local TagLib audio tagger (`modules/audio-tagger`) powered by [MusicBrainz](https://musicbrainz.org/), plus [Last.fm](https://www.last.fm/) and [ListenBrainz](https://listenbrainz.org/) scrobbling and discovery.
- **Companion Integrations:** Optional support for [AudioMuse-AI](https://github.com/NeptuneHub/AudioMuse-AI), [Octo-Fiesta](https://github.com/V1ck3s/octo-fiesta), [Lidarr](https://lidarr.audio/), [SoulSync](https://ssync.net/), and [Tidarr](https://github.com/cstaelen/tidarr).
- **Podcasts & Radio:** Podcast search, RSS feed subscriptions, variable speed (`0.5×`–`2×`), and resume progress (via Taddy API), alongside Internet Radio via Radio Browser.

### Privacy, Updates & Localization
- Encrypted credential and state storage backed by Android Keystore / MMKV, scoped backup & restore, and opt-in anonymous crash reporting with PII scrubbing.
- Built-in release update checker supporting ABI-matched (`arm64-v8a` / `armeabi-v7a`) APK downloads and SHA-256 verification.
- Localized in **English, French, German, Italian, Spanish, Chinese (Simplified), and Russian**.

---

## Supported Servers

| Source / Protocol | Library Browse & Search | Streaming & Offline Cache | Server-Specific Capabilities |
| --- | --- | --- | --- |
| **Navidrome** | Artists, albums, playlists, genres, folders | Direct play, transcode, offline download | Smart playlists, word-by-word lyrics, share links, AudioMuse-AI, Octo-Fiesta |
| **Jellyfin** | Artists, albums, playlists, genres, folders | Direct play, transcode, offline download | DTO mapping to unified backend layer, bookmarks, AudioMuse-AI |
| **OpenSubsonic** | Artists, albums, playlists, genres, folders | Direct play, transcode, offline download | Standard OpenSubsonic v1.16.1 endpoints, Jukebox mode, Octo-Fiesta |
| **Local / SMB / WebDAV** | Native scanner & local metadata indexing | Direct device/LAN playback & local cache | Embedded TagLib extraction, MusicBrainz tag editing |

---

## Screenshots & Brand Gallery

### Official TnK Brand Palette

| Role | Color | Hex |
| --- | --- | --- |
| Background | Obsidian | `#09090B` |
| Primary Accent | TnK Purple | `#5425D8` |
| Secondary Accent | Light Purple | `#853BFA` |
| Highlight / Status | Coral | `#FF665A` |
| Foreground | White | `#FFFFFF` |

### Verified Project Visual Assets

> **Note:** Genuine TnK-branded in-app UI screenshots will be added to this gallery once captured from a TnK release device build. Inherited upstream screenshots are intentionally omitted so no outdated branding is displayed.

<div align="center">
  <table>
    <tr>
      <td align="center" width="25%">
        <img src="./apps/mobile/assets/images/logo.svg" alt="TnK Spectrum Logo" width="110" /><br />
        <sub><strong>Spectrum Logo</strong> (<code>logo.svg</code>)</sub>
      </td>
      <td align="center" width="25%">
        <img src="./apps/mobile/assets/images/icon.png" alt="TnK App Icon" width="110" /><br />
        <sub><strong>App Icon</strong> (<code>icon.png</code>)</sub>
      </td>
      <td align="center" width="25%">
        <img src="./apps/mobile/assets/images/adaptive-icon.png" alt="TnK Adaptive Icon" width="110" /><br />
        <sub><strong>Adaptive Icon</strong> (<code>adaptive-icon.png</code>)</sub>
      </td>
      <td align="center" width="25%">
        <img src="./apps/mobile/assets/images/splash-icon-dark.png" alt="TnK Splash Mark" width="110" /><br />
        <sub><strong>Splash Mark</strong> (<code>splash-icon-dark.png</code>)</sub>
      </td>
    </tr>
  </table>
</div>

---

## APK Download & Installation

Official Android APK releases are published on the GitHub Releases page:

<p align="center">
  <a href="https://github.com/tnkmusic/tnk-music-releases/releases">
    <img src="./github-badge.png" alt="Get it on GitHub Releases" height="72" />
  </a>
</p>

- **Verified Releases URL:** [https://github.com/tnkmusic/tnk-music-releases/releases](https://github.com/tnkmusic/tnk-music-releases/releases)

### Selecting an Architecture
- **`arm64-v8a` (64-bit):** Recommended for almost all modern Android phones and tablets.
- **`armeabi-v7a` (32-bit):** Provided for older 32-bit Android hardware.
- Emulator architectures (`x86`, `x86_64`) are not packaged as release APKs.

### Installing the APK
1. Download the appropriate `.apk` from [GitHub Releases](https://github.com/tnkmusic/tnk-music-releases/releases).
2. Open the downloaded file on your Android device (Android 8.0 / API 26 or newer required).
3. Allow installation from your browser or file manager if prompted, then confirm installation.

### Enabling Android Auto for Sideloaded APKs
Android Auto only lists Play-installed media apps automatically. To enable sideloaded **TnK Music** builds in Android Auto:
1. Open Android Auto settings on your phone (**Settings → Connected devices → Android Auto**, or the Android Auto app).
2. Scroll to the bottom and tap **Version** 10 times to unlock developer mode.
3. Open the **⋮** menu (top right) → **Developer settings**.
4. Enable **Unknown sources**.
5. Reconnect your phone to the car head unit and confirm **TnK Music** is enabled under **Customize launcher**.

---

## Android Widgets

TnK Music ships three dedicated Android home-screen widgets implemented natively via `apps/mobile/plugins/withWidgets.js` (`NativeModules.TnkWidget`) and synchronized in real time from `apps/mobile/services/widget.ts`:

| Widget | Provider Class | Default Grid Size | Description |
| --- | --- | --- | --- |
| **TnK Minimal Now Playing** | `TnkMinimalWidgetProvider` | 4×1 (`250dp × 56dp`) | Compact now-playing control bar with album artwork, playback controls, and thin progress bar. |
| **TnK Artwork First** | `TnkArtworkFirstWidgetProvider` | 4×2 (`250dp × 104dp`) | Artwork-first player card with track info, progress bar, and playback controls. |
| **TnK Immersive Player** | `TnkImmersiveWidgetProvider` | 4×3 (`250dp × 180dp`) | Flagship full-bleed artwork player with transport deck, shuffle, repeat, and recently played tracks. |

All three widgets share the dark obsidian surface (`#09090B`), purple accents (`#5425D8` / `#853BFA`), coral live indicator (`#FF665A`), and crisp white typography (`#FFFFFF`), with obsolete legacy widget providers automatically cleaned up during prebuild.

---

## Development

This repository is a [Bun workspace](https://bun.sh/docs/pm/workspaces) monorepo with hoisted dependencies (`bunfig.toml`) and root-level package patches (`patches/`).

### Prerequisites
- **Node.js 22+** and **[Bun](https://bun.sh/)** matching [`.bun-version`](./.bun-version) (`1.3.13`)
- **JDK 17** (required for React Native 0.86 Android Gradle builds)
- **Android SDK** (Platform 36 / Build Tools) with `ANDROID_HOME` set and `platform-tools` on `PATH`
- An Android device (USB debugging enabled) or Android emulator

> No local NDK or CMake toolchain is required: TagLib binaries (`apps/mobile/modules/audio-tagger`) ship as prebuilt `.so` libraries under `jniLibs/`.

### Setup & Local Run

1. Clone the repository and install dependencies **from the repo root** (never inside `apps/mobile`, which skips `patchedDependencies`):
   ```sh
   bun install
   ```
2. Copy the environment template for the mobile app:
   ```sh
   cp apps/mobile/.env.example apps/mobile/.env
   ```
   Ensure `EXPO_PUBLIC_OPENSUBSONIC_API_VERSION="1.16.1"` and `EXPO_PUBLIC_CLIENT_NAME="TnK Music"` are set (required for OpenSubsonic/Navidrome `v` and `c` query parameters). Keep secrets out of `.env`.
3. Generate the native Android project (`apps/mobile/android/` is gitignored and managed via Continuous Native Generation):
   ```sh
   bun run mobile:prebuild
   ```
4. Build and launch the debug development client:
   ```sh
   cd apps/mobile && DARK_MODE=media bunx expo run:android
   ```
5. Start Metro for JS-only iteration:
   ```sh
   cd apps/mobile && DARK_MODE=media bunx expo start
   ```

### Environment Variables

| Variable | Purpose | Notes |
| --- | --- | --- |
| `EXPO_PUBLIC_OPENSUBSONIC_API_VERSION` | Subsonic protocol version (`v=`) | Required (`1.16.1`) |
| `EXPO_PUBLIC_CLIENT_NAME` | Client identifier (`c=`) | Required (`TnK Music`) |
| `EXPO_PUBLIC_TADDY_PODCASTS_API_*` | Optional Taddy Podcast API defaults | Can be configured inside app Settings instead |
| `EXPO_PUBLIC_LASTFM_API_KEY` / `_SECRET` | Optional Last.fm integration keys | Needed only if building with Last.fm write support |
| `SENTRY_AUTH_TOKEN` | Release-time Sentry source-map upload | Optional; Gradle upload tasks skip cleanly when unset or empty |

### Checks & Tests

Run from the repository root:

```sh
bun run mobile:test       # Jest unit test suites
bun run mobile:typecheck  # TypeScript check (tsc --noEmit)
bun run mobile:lint       # Biome formatter and linter check
bun run mobile:lint:fix   # Apply Biome fixes
```

End-to-end Maestro flows live in `apps/mobile/maestro/` (`maestro test apps/mobile/maestro/`).

---

## Technology Stack

- **Mobile Framework:** React Native `0.86.3`, React `19.2.3`, Expo SDK `57`, Expo Router
- **Language & Tooling:** TypeScript `6`, Bun `1.3.13`, Biome `2.5.13`
- **State & Persistence:** Zustand `5`, `react-native-mmkv`, TanStack React Query `v5`, `expo-sqlite`
- **UI & Styling:** Uniwind + Tailwind CSS `v4`, Gluestack UI `v5`, Reanimated `v4`, `@gorhom/bottom-sheet`, `lucide-react-native`
- **Audio & Native Modules:** `expo-audio`, custom Kotlin/Swift Expo modules (`car-auto`, `audio-tagger` / TagLib, `upnp-cast`, `smb`, `audio-metadata`, `audio-waveform`, `scan-service`, `ssl-trust`), `react-native-google-cast`
- **Diagnostics & Testing:** `@sentry/react-native` (optional source-map upload plugin + runtime PII scrubbing), Jest (`jest-expo`), Maestro

---

## Project Structure

```text
tnk-music-app/
├── apps/
│   ├── mobile/                 # TnK Music Expo React Native app
│   │   ├── app/                # Expo Router screens ((auth), (app)/(tabs), modals)
│   │   ├── assets/             # App icons, spectrum logo, server SVGs
│   │   ├── components/         # UI components, player, offline, home, tracks
│   │   ├── config/             # HTTP, storage scopes, i18n, theme tokens
│   │   ├── hooks/              # Backend queries, offline downloads, player hooks
│   │   ├── i18n/               # en, fr, de, it, es, ru, zh-CN locales
│   │   ├── maestro/            # Maestro E2E test flows
│   │   ├── modules/            # Local native Expo modules (car-auto, upnp-cast, smb, ...)
│   │   ├── plugins/            # Expo config plugins (withWidgets, withSentryBuildRules, ...)
│   │   ├── services/           # Unified backend dispatch, player, widgets, updates
│   │   ├── stores/             # Persisted Zustand stores
│   │   └── __tests__/          # Jest unit test suites
│   └── landing/                # Static Astro website workspace
├── docs/                       # Release verification reports
├── patches/                    # Bun dependency patches
├── package.json                # Monorepo workspace scripts & patchedDependencies
├── bunfig.toml                 # Hoisted node_modules configuration
└── LICENSE.txt                 # MIT License
```

---

## License & Acknowledgements

### License

TnK Music is licensed under the **MIT License** — see [`LICENSE.txt`](./LICENSE.txt) for the full license text and copyright notice (`Copyright (c) 2026 Joel Mercier`).

### Acknowledgements

- **Upstream Foundation:** TnK Music is derived from the open-source [Wavio](https://github.com/Joel-Mercier/wavio) project created by **Joel Mercier**, preserved in accordance with the MIT License.
- **Music Server Ecosystems:** [Navidrome](https://www.navidrome.org/), [Jellyfin](https://jellyfin.org/), and [OpenSubsonic](https://opensubsonic.netlify.app/).
- **Open-Source Tooling & Services:** [Expo](https://docs.expo.dev/), [React Native](https://reactnative.dev/), [TagLib](https://taglib.org/), [LRCLIB](https://lrclib.net/), [MusicBrainz](https://musicbrainz.org/), [ListenBrainz](https://listenbrainz.org/), [Last.fm](https://www.last.fm/), and [Radio Browser](https://www.radio-browser.info/).
