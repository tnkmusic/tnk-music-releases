const fs = require("node:fs");
const path = require("node:path");
const {
  withAndroidManifest,
  withAppBuildGradle,
  withDangerousMod,
  withMainApplication,
} = require("@expo/config-plugins");

const PACKAGE = "com.tnk.music";

const packageOf = (config) => config.android?.package ?? PACKAGE;
const forPackage = (source, pkg) =>
  source.split("com.jmercier.wavio").join(pkg).split(PACKAGE).join(pkg);

// Three distinct flagship TnK Music widgets (only these 3 must ever be registered)
const PROVIDERS = [
  {
    className: "TnkMinimalWidgetProvider",
    infoResource: "@xml/widget_tnk_minimal_info",
    labelResource: "@string/tnk_widget_minimal_label",
  },
  {
    className: "TnkArtworkFirstWidgetProvider",
    infoResource: "@xml/widget_tnk_artwork_first_info",
    labelResource: "@string/tnk_widget_artwork_first_label",
  },
  {
    className: "TnkImmersiveWidgetProvider",
    infoResource: "@xml/widget_tnk_immersive_info",
    labelResource: "@string/tnk_widget_immersive_label",
  },
];

// Explicit allowlists used during incremental prebuild cleanup so no stale widget assets survive
const ACTIVE_PROVIDER_XML_FILES = new Set([
  "widget_tnk_artwork_first_info.xml",
  "widget_tnk_immersive_info.xml",
  "widget_tnk_minimal_info.xml",
]);

const ACTIVE_LAYOUT_FILES = new Set([
  "widget_tnk_artwork_first.xml",
  "widget_tnk_immersive.xml",
  "widget_tnk_minimal.xml",
]);

const ACTIVE_WIDGET_JAVA_FILES = new Set([
  "WidgetState.kt",
  "TnkWidgetRenderer.kt",
  "BaseTnkWidgetProvider.kt",
  "TnkArtworkFirstWidgetProvider.kt",
  "TnkImmersiveWidgetProvider.kt",
  "TnkMinimalWidgetProvider.kt",
  "WidgetActionReceiver.kt",
  "TnkWidgetModule.kt",
  "TnkWidgetPackage.kt",
]);

// Legacy Wavio & superseded TnK 4-widget artifacts removed cleanly on prebuild
const LEGACY_WIDGET_FILES = [
  "res/xml/widget_now_playing_info.xml",
  "res/xml/widget_recent_info.xml",
  "res/xml/widget_tnk_compact_info.xml",
  "res/xml/widget_tnk_standard_info.xml",
  "res/xml/widget_tnk_large_info.xml",
  "res/xml-v31/widget_now_playing_info.xml",
  "res/xml-v31/widget_recent_info.xml",
  "res/xml-v31/widget_tnk_compact_info.xml",
  "res/xml-v31/widget_tnk_standard_info.xml",
  "res/xml-v31/widget_tnk_large_info.xml",
  "res/layout/widget_now_playing.xml",
  "res/layout/widget_recent.xml",
  "res/layout/widget_tnk_compact.xml",
  "res/layout/widget_tnk_standard.xml",
  "res/layout/widget_tnk_large.xml",
  "res/drawable/ic_widget_logo.xml",
  "res/drawable/ic_widget_play.xml",
  "res/drawable/ic_widget_pause.xml",
  "res/drawable/ic_widget_skip_previous.xml",
  "res/drawable/ic_widget_skip_next.xml",
  "res/drawable/ic_widget_heart.xml",
  "res/drawable/widget_favorites.xml",
  "res/drawable/widget_bg_shape.xml",
  "res/drawable/widget_bottom_overlay.xml",
  "res/drawable/ic_tnk_widget_heart.xml",
  "res/drawable/tnk_widget_favorites_tile.xml",
  "res/drawable/tnk_widget_status_pill_bg.xml",
  "res/drawable/tnk_widget_preview_compact.xml",
  "res/drawable/tnk_widget_preview_standard.xml",
  "res/drawable/tnk_widget_preview_large.xml",
];

const LEGACY_KOTLIN_FILES = [
  "NowPlayingWidgetProvider.kt",
  "RecentPlaysWidgetProvider.kt",
  "WavioWidgetModule.kt",
  "WavioWidgetPackage.kt",
  "WidgetRenderer.kt",
  "TnkCompactWidgetProvider.kt",
  "TnkStandardWidgetProvider.kt",
  "TnkLargeWidgetProvider.kt",
];

const LEGACY_RECEIVER_SUFFIXES = [
  ".widget.NowPlayingWidgetProvider",
  ".widget.RecentPlaysWidgetProvider",
  ".widget.TnkCompactWidgetProvider",
  ".widget.TnkStandardWidgetProvider",
  ".widget.TnkLargeWidgetProvider",
];

// ---------------------------------------------------------------------------
// Brand Color Palette & Strings
// #09090B, #13131A, #1B1B24, #292936, #5425D8, #853BFA, #FF665A, #FFFFFF
// Dark obsidian defaults across day & night resources.
// ---------------------------------------------------------------------------

const WIDGET_COLORS_BASE_XML = `<resources>
    <color name="tnk_widget_bg">#09090B</color>
    <color name="tnk_widget_surface">#13131A</color>
    <color name="tnk_widget_elevated">#1B1B24</color>
    <color name="tnk_widget_border">#292936</color>
    <color name="tnk_widget_purple">#5425D8</color>
    <color name="tnk_widget_purple_light">#853BFA</color>
    <color name="tnk_widget_coral">#FF665A</color>
    <color name="tnk_widget_white">#FFFFFF</color>

    <color name="tnk_widget_title">#FFFFFF</color>
    <color name="tnk_widget_subtitle">#D4D4E2</color>
    <color name="tnk_widget_muted">#8A8AA0</color>
    <color name="tnk_widget_ctrl_fg">#FFFFFF</color>
    <color name="tnk_widget_ctrl_muted">#8A8AA0</color>
    <color name="tnk_widget_pill_fill">#A609090B</color>
    <color name="tnk_widget_pill_stroke">#33FFFFFF</color>
    <color name="tnk_widget_mode_on_fill">#241747</color>
    <color name="tnk_widget_mode_on_stroke">#5425D8</color>
    <color name="tnk_widget_progress_track">#292936</color>
</resources>
`;

const WIDGET_COLORS_NIGHT_XML = `<resources>
    <color name="tnk_widget_bg">#09090B</color>
    <color name="tnk_widget_surface">#13131A</color>
    <color name="tnk_widget_elevated">#1B1B24</color>
    <color name="tnk_widget_border">#292936</color>
    <color name="tnk_widget_title">#FFFFFF</color>
    <color name="tnk_widget_subtitle">#D4D4E2</color>
    <color name="tnk_widget_muted">#8A8AA0</color>
    <color name="tnk_widget_ctrl_fg">#FFFFFF</color>
    <color name="tnk_widget_ctrl_muted">#8A8AA0</color>
    <color name="tnk_widget_progress_track">#292936</color>
</resources>
`;

const WIDGET_STRINGS_XML = `<resources>
    <string name="tnk_widget_brand_name">TnK Music</string>

    <string name="tnk_widget_artwork_first_label">TnK Artwork First</string>
    <string name="tnk_widget_artwork_first_desc">Artwork-first player card with track info, progress bar, and playback controls</string>
    <string name="tnk_widget_immersive_label">TnK Immersive Player</string>
    <string name="tnk_widget_immersive_desc">Flagship full-bleed artwork player with transport deck, shuffle, repeat, and recently played</string>
    <string name="tnk_widget_minimal_label">TnK Minimal Now Playing</string>
    <string name="tnk_widget_minimal_desc">Compact now-playing control bar with album artwork, playback controls, and thin progress bar</string>

    <string name="tnk_widget_empty_title">Ready to play</string>
    <string name="tnk_widget_empty_artist">Open TnK Music to start listening</string>
    <string name="tnk_widget_status_playing">PLAYING</string>
    <string name="tnk_widget_status_paused">PAUSED</string>
    <string name="tnk_widget_status_loading">LOADING</string>
    <string name="tnk_widget_status_last_played">LAST PLAYED</string>
    <string name="tnk_widget_status_idle">IDLE</string>
    <string name="tnk_widget_recent_heading">RECENTLY PLAYED</string>

    <string name="tnk_widget_cover_desc">Album artwork</string>
    <string name="tnk_widget_shuffle_desc">Toggle shuffle</string>
    <string name="tnk_widget_prev_desc">Previous track</string>
    <string name="tnk_widget_play_pause_desc">Play or pause</string>
    <string name="tnk_widget_next_desc">Next track</string>
    <string name="tnk_widget_repeat_desc">Cycle repeat mode</string>
</resources>
`;

// ---------------------------------------------------------------------------
// Provider XML Metadata (res/xml + res/xml-v31)
// ---------------------------------------------------------------------------

const PROVIDER_CONFIGS = [
  {
    filename: "widget_tnk_artwork_first_info.xml",
    minWidth: "250dp",
    minHeight: "104dp",
    minResizeWidth: "210dp",
    minResizeHeight: "96dp",
    maxResizeWidth: "530dp",
    maxResizeHeight: "230dp",
    targetCellWidth: "4",
    targetCellHeight: "2",
    layout: "@layout/widget_tnk_artwork_first",
    previewDrawable: "@drawable/tnk_widget_preview_artwork_first",
    description: "@string/tnk_widget_artwork_first_desc",
  },
  {
    filename: "widget_tnk_immersive_info.xml",
    minWidth: "250dp",
    minHeight: "180dp",
    minResizeWidth: "210dp",
    minResizeHeight: "160dp",
    maxResizeWidth: "530dp",
    maxResizeHeight: "560dp",
    targetCellWidth: "4",
    targetCellHeight: "3",
    layout: "@layout/widget_tnk_immersive",
    previewDrawable: "@drawable/tnk_widget_preview_immersive",
    description: "@string/tnk_widget_immersive_desc",
  },
  {
    filename: "widget_tnk_minimal_info.xml",
    minWidth: "250dp",
    minHeight: "56dp",
    minResizeWidth: "180dp",
    minResizeHeight: "48dp",
    maxResizeWidth: "530dp",
    maxResizeHeight: "110dp",
    targetCellWidth: "4",
    targetCellHeight: "1",
    layout: "@layout/widget_tnk_minimal",
    previewDrawable: "@drawable/tnk_widget_preview_minimal",
    description: "@string/tnk_widget_minimal_desc",
  },
];

function buildProviderXml(spec, includeApi31) {
  const api31Attrs = includeApi31
    ? `
    android:targetCellWidth="${spec.targetCellWidth}"
    android:targetCellHeight="${spec.targetCellHeight}"
    android:maxResizeWidth="${spec.maxResizeWidth}"
    android:maxResizeHeight="${spec.maxResizeHeight}"
    android:previewLayout="${spec.layout}"
    android:description="${spec.description}"`
    : "";

  return `<appwidget-provider xmlns:android="http://schemas.android.com/apk/res/android"
    android:minWidth="${spec.minWidth}"
    android:minHeight="${spec.minHeight}"
    android:minResizeWidth="${spec.minResizeWidth}"
    android:minResizeHeight="${spec.minResizeHeight}"
    android:resizeMode="horizontal|vertical"
    android:updatePeriodMillis="0"
    android:initialLayout="${spec.layout}"
    android:previewImage="${spec.previewDrawable}"
    android:widgetCategory="home_screen"${api31Attrs} />
`;
}

// ---------------------------------------------------------------------------
// Refined Vector Icons, Surfaces & Widget Picker Previews
// ---------------------------------------------------------------------------

// Signature compact TnK waveform badge for secondary branding positions
const IC_TNK_WIDGET_MARK_XML = `<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="14dp"
    android:height="14dp"
    android:viewportWidth="24"
    android:viewportHeight="24">
    <path
        android:fillColor="#853BFA"
        android:pathData="M2.5,9.5 C2.5,8.67 3.17,8 4,8 C4.83,8 5.5,8.67 5.5,9.5 L5.5,14.5 C5.5,15.33 4.83,16 4,16 C3.17,16 2.5,15.33 2.5,14.5 Z" />
    <path
        android:fillColor="#5425D8"
        android:pathData="M6.7,6.5 C6.7,5.67 7.37,5 8.2,5 C9.03,5 9.7,5.67 9.7,6.5 L9.7,17.5 C9.7,18.33 9.03,19 8.2,19 C7.37,19 6.7,18.33 6.7,17.5 Z" />
    <path
        android:fillColor="#FFFFFF"
        android:pathData="M10.9,3.5 C10.9,2.67 11.57,2 12.4,2 C13.23,2 13.9,2.67 13.9,3.5 L13.9,20.5 C13.9,21.33 13.23,22 12.4,22 C11.57,22 10.9,21.33 10.9,20.5 Z" />
    <path
        android:fillColor="#853BFA"
        android:pathData="M15.1,6.5 C15.1,5.67 15.77,5 16.6,5 C17.43,5 18.1,5.67 18.1,6.5 L18.1,17.5 C18.1,18.33 17.43,19 16.6,19 C15.77,19 15.1,18.33 15.1,17.5 Z" />
    <path
        android:fillColor="#FF665A"
        android:pathData="M19.3,9.5 C19.3,8.67 19.97,8 20.8,8 C21.63,8 22.3,8.67 22.3,9.5 L22.3,14.5 C22.3,15.33 21.63,16 20.8,16 C19.97,16 19.3,15.33 19.3,14.5 Z" />
</vector>
`;

// Beamed double eighth-note placeholder glyph (never ambiguous or download-like)
const IC_TNK_WIDGET_NOTE_XML = `<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="24dp"
    android:height="24dp"
    android:viewportWidth="24"
    android:viewportHeight="24">
    <path
        android:fillColor="#853BFA"
        android:pathData="M9,18 V6.5 L20,4.5 V16 C20,17.66 18.66,19 17,19 C15.34,19 14,17.66 14,16 C14,14.34 15.34,13 17,13 C17.35,13 17.69,13.06 18,13.17 V8.1 L11,9.37 V18 C11,19.66 9.66,21 8,21 C6.34,21 5,19.66 5,18 C5,16.34 6.34,15 8,15 C8.35,15 8.69,15.06 9,15.17 Z" />
</vector>
`;

const IC_TNK_WIDGET_PLAY_XML = `<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="24dp"
    android:height="24dp"
    android:viewportWidth="24"
    android:viewportHeight="24">
    <path
        android:fillColor="@color/tnk_widget_white"
        android:pathData="M8.5,5.6 C8.5,5.12 9.03,4.83 9.43,5.09 L18.63,11.09 C18.99,11.33 18.99,11.87 18.63,12.11 L9.43,18.11 C9.03,18.37 8.5,18.08 8.5,17.6 Z" />
</vector>
`;

const IC_TNK_WIDGET_PAUSE_XML = `<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="24dp"
    android:height="24dp"
    android:viewportWidth="24"
    android:viewportHeight="24">
    <path
        android:fillColor="@color/tnk_widget_white"
        android:pathData="M7.5,5.5 C7.5,4.95 7.95,4.5 8.5,4.5 L9.5,4.5 C10.05,4.5 10.5,4.95 10.5,5.5 L10.5,18.5 C10.5,19.05 10.05,19.5 9.5,19.5 L8.5,19.5 C7.95,19.5 7.5,19.05 7.5,18.5 Z" />
    <path
        android:fillColor="@color/tnk_widget_white"
        android:pathData="M13.5,5.5 C13.5,4.95 13.95,4.5 14.5,4.5 L15.5,4.5 C16.05,4.5 16.5,4.95 16.5,5.5 L16.5,18.5 C16.5,19.05 16.05,19.5 15.5,19.5 L14.5,19.5 C13.95,19.5 13.5,19.05 13.5,18.5 Z" />
</vector>
`;

const IC_TNK_WIDGET_PREV_XML = `<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="24dp"
    android:height="24dp"
    android:viewportWidth="24"
    android:viewportHeight="24">
    <path
        android:fillColor="@color/tnk_widget_ctrl_fg"
        android:pathData="M6,6.5 C6,5.95 6.45,5.5 7,5.5 C7.55,5.5 8,5.95 8,6.5 L8,17.5 C8,18.05 7.55,18.5 7,18.5 C6.45,18.5 6,18.05 6,17.5 Z M17.2,6.2 C17.6,5.93 18.15,6.22 18.15,6.7 L18.15,17.3 C18.15,17.78 17.6,18.07 17.2,17.8 L9.6,12.5 C9.26,12.26 9.26,11.74 9.6,11.5 Z" />
</vector>
`;

const IC_TNK_WIDGET_NEXT_XML = `<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="24dp"
    android:height="24dp"
    android:viewportWidth="24"
    android:viewportHeight="24">
    <path
        android:fillColor="@color/tnk_widget_ctrl_fg"
        android:pathData="M16,6.5 C16,5.95 16.45,5.5 17,5.5 C17.55,5.5 18,5.95 18,6.5 L18,17.5 C18,18.05 17.55,18.5 17,18.5 C16.45,18.5 16,18.05 16,17.5 Z M6.8,6.2 C6.4,5.93 5.85,6.22 5.85,6.7 L5.85,17.3 C5.85,17.78 6.4,18.07 6.8,17.8 L14.4,12.5 C14.74,12.26 14.74,11.74 14.4,11.5 Z" />
</vector>
`;

function buildShuffleIconXml(colorRef) {
  return `<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="20dp"
    android:height="20dp"
    android:viewportWidth="24"
    android:viewportHeight="24">
    <path
        android:fillColor="#00000000"
        android:strokeColor="${colorRef}"
        android:strokeWidth="1.9"
        android:strokeLineCap="round"
        android:strokeLineJoin="round"
        android:pathData="M16,4 L20,4 L20,8 M4,19 L20,4 M20,16 L20,20 L16,20 M15,15 L20,20 M4,5 L9,10" />
</vector>
`;
}

function buildRepeatIconXml(colorRef, singleTrack) {
  const centeredOne = singleTrack
    ? `
    <path
        android:fillColor="#FF665A"
        android:pathData="M11.6,9.5 L12.9,9.5 L12.9,14.8 L11.6,14.8 L11.6,11.0 L10.6,11.6 L10.6,10.5 Z" />`
    : "";
  return `<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="20dp"
    android:height="20dp"
    android:viewportWidth="24"
    android:viewportHeight="24">
    <path
        android:fillColor="#00000000"
        android:strokeColor="${colorRef}"
        android:strokeWidth="1.9"
        android:strokeLineCap="round"
        android:strokeLineJoin="round"
        android:pathData="M17,3 L20,6 L17,9 M4,11 L4,9 C4,7.34 5.34,6 7,6 L20,6 M7,21 L4,18 L7,15 M20,13 L20,15 C20,16.66 18.66,18 17,18 L4,18" />${centeredOne}
</vector>
`;
}

const TNK_WIDGET_CARD_BG_XML = `<shape xmlns:android="http://schemas.android.com/apk/res/android"
    android:shape="rectangle">
    <corners android:radius="22dp" />
    <gradient
        android:angle="135"
        android:startColor="#15151E"
        android:endColor="@color/tnk_widget_bg" />
    <stroke
        android:width="1dp"
        android:color="@color/tnk_widget_border" />
</shape>
`;

const TNK_WIDGET_MINIMAL_BG_XML = `<shape xmlns:android="http://schemas.android.com/apk/res/android"
    android:shape="rectangle">
    <corners android:radius="18dp" />
    <gradient
        android:angle="180"
        android:startColor="@color/tnk_widget_surface"
        android:endColor="@color/tnk_widget_bg" />
    <stroke
        android:width="1dp"
        android:color="@color/tnk_widget_border" />
</shape>
`;

const TNK_WIDGET_IMMERSIVE_CARD_BG_XML = `<shape xmlns:android="http://schemas.android.com/apk/res/android"
    android:shape="rectangle">
    <corners android:radius="22dp" />
    <solid android:color="@color/tnk_widget_bg" />
    <stroke
        android:width="1dp"
        android:color="@color/tnk_widget_border" />
</shape>
`;

const TNK_WIDGET_HERO_PLACEHOLDER_BG_XML = `<shape xmlns:android="http://schemas.android.com/apk/res/android"
    android:shape="rectangle">
    <corners
        android:topLeftRadius="21dp"
        android:topRightRadius="21dp" />
    <gradient
        android:angle="135"
        android:startColor="#26194D"
        android:centerColor="#141320"
        android:endColor="@color/tnk_widget_bg" />
</shape>
`;

const TNK_WIDGET_HERO_SCRIM_XML = `<shape xmlns:android="http://schemas.android.com/apk/res/android"
    android:shape="rectangle">
    <gradient
        android:angle="90"
        android:startColor="@color/tnk_widget_bg"
        android:centerColor="#BF09090B"
        android:endColor="#0009090B" />
</shape>
`;

const TNK_WIDGET_BRAND_PILL_BG_XML = `<shape xmlns:android="http://schemas.android.com/apk/res/android"
    android:shape="rectangle">
    <corners android:radius="99dp" />
    <solid android:color="@color/tnk_widget_pill_fill" />
    <stroke
        android:width="0.75dp"
        android:color="@color/tnk_widget_pill_stroke" />
</shape>
`;

const TNK_WIDGET_PLAY_BTN_BG_XML = `<shape xmlns:android="http://schemas.android.com/apk/res/android"
    android:shape="oval">
    <gradient
        android:angle="135"
        android:startColor="@color/tnk_widget_purple_light"
        android:endColor="@color/tnk_widget_purple" />
</shape>
`;

const TNK_WIDGET_CTRL_GHOST_BG_XML = `<shape xmlns:android="http://schemas.android.com/apk/res/android"
    android:shape="oval">
    <solid android:color="#00000000" />
</shape>
`;

const TNK_WIDGET_CTRL_BG_XML = `<shape xmlns:android="http://schemas.android.com/apk/res/android"
    android:shape="oval">
    <solid android:color="@color/tnk_widget_elevated" />
</shape>
`;

const TNK_WIDGET_MODE_OFF_BG_XML = `<shape xmlns:android="http://schemas.android.com/apk/res/android"
    android:shape="oval">
    <solid android:color="#00000000" />
</shape>
`;

const TNK_WIDGET_MODE_ON_BG_XML = `<shape xmlns:android="http://schemas.android.com/apk/res/android"
    android:shape="oval">
    <solid android:color="@color/tnk_widget_mode_on_fill" />
    <stroke
        android:width="1dp"
        android:color="@color/tnk_widget_mode_on_stroke" />
</shape>
`;

const TNK_WIDGET_LIVE_DOT_XML = `<shape xmlns:android="http://schemas.android.com/apk/res/android"
    android:shape="oval">
    <solid android:color="@color/tnk_widget_coral" />
</shape>
`;

const TNK_WIDGET_IDLE_DOT_XML = `<shape xmlns:android="http://schemas.android.com/apk/res/android"
    android:shape="oval">
    <solid android:color="@color/tnk_widget_purple_light" />
</shape>
`;

const TNK_WIDGET_EMPTY_DOT_XML = `<shape xmlns:android="http://schemas.android.com/apk/res/android"
    android:shape="oval">
    <solid android:color="@color/tnk_widget_muted" />
</shape>
`;

const TNK_WIDGET_PROGRESS_XML = `<layer-list xmlns:android="http://schemas.android.com/apk/res/android">
    <item android:id="@android:id/background">
        <shape android:shape="rectangle">
            <corners android:radius="99dp" />
            <solid android:color="@color/tnk_widget_progress_track" />
        </shape>
    </item>
    <item android:id="@android:id/progress">
        <clip
            android:clipOrientation="horizontal"
            android:gravity="start">
            <shape android:shape="rectangle">
                <corners android:radius="99dp" />
                <gradient
                    android:angle="0"
                    android:startColor="@color/tnk_widget_purple"
                    android:endColor="@color/tnk_widget_purple_light" />
            </shape>
        </clip>
    </item>
</layer-list>
`;

const TNK_WIDGET_TILE_BG_XML = `<shape xmlns:android="http://schemas.android.com/apk/res/android"
    android:shape="rectangle">
    <corners android:radius="12dp" />
    <solid android:color="@color/tnk_widget_elevated" />
    <stroke
        android:width="1dp"
        android:color="@color/tnk_widget_border" />
</shape>
`;

const TNK_WIDGET_COVER_PLACEHOLDER_XML = `<layer-list xmlns:android="http://schemas.android.com/apk/res/android">
    <item>
        <shape android:shape="rectangle">
            <size
                android:width="92dp"
                android:height="92dp" />
            <corners android:radius="14dp" />
            <gradient
                android:angle="135"
                android:startColor="#241948"
                android:endColor="#13131A" />
        </shape>
    </item>
    <item
        android:drawable="@drawable/ic_tnk_widget_note"
        android:width="24dp"
        android:height="24dp"
        android:gravity="center" />
</layer-list>
`;

// Vector picker previews for Android 8-11 launchers
const TNK_WIDGET_PREVIEW_ARTWORK_FIRST_XML = `<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="320dp"
    android:height="140dp"
    android:viewportWidth="320"
    android:viewportHeight="140">
    <path android:fillColor="#111118" android:pathData="M22,6 H298 A16,16 0 0 1 314,22 V118 A16,16 0 0 1 298,134 H22 A16,16 0 0 1 6,118 V22 A16,16 0 0 1 22,6 Z" />
    <path android:strokeColor="#292936" android:strokeWidth="1.5" android:pathData="M22,6 H298 A16,16 0 0 1 314,22 V118 A16,16 0 0 1 298,134 H22 A16,16 0 0 1 6,118 V22 A16,16 0 0 1 22,6 Z" />
    <path android:fillColor="#5425D8" android:pathData="M28,22 H92 A12,12 0 0 1 104,34 V98 A12,12 0 0 1 92,110 H28 A12,12 0 0 1 16,98 V34 A12,12 0 0 1 28,22 Z" />
    <path android:fillColor="#FFFFFF" android:pathData="M116,42 h76 a3.5,3.5 0 0 1 0,7 h-76 a3.5,3.5 0 0 1 0,-7 z" />
    <path android:fillColor="#D4D4E2" android:pathData="M116,58 h56 a2.5,2.5 0 0 1 0,5 h-56 a2.5,2.5 0 0 1 0,-5 z" />
    <path android:fillColor="#292936" android:pathData="M116,80 h80 a2,2 0 0 1 0,4 h-80 a2,2 0 0 1 0,-4 z" />
    <path android:fillColor="#853BFA" android:pathData="M116,80 h44 a2,2 0 0 1 0,4 h-44 a2,2 0 0 1 0,-4 z" />
    <path android:fillColor="#853BFA" android:pathData="M254,70 m-18,0 a18,18 0 1,0 36,0 a18,18 0 1,0 -36,0" />
    <path android:fillColor="#FFFFFF" android:pathData="M249,62 L262,70 L249,78 Z" />
</vector>
`;

const TNK_WIDGET_PREVIEW_IMMERSIVE_XML = `<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="320dp"
    android:height="240dp"
    android:viewportWidth="320"
    android:viewportHeight="240">
    <path android:fillColor="#09090B" android:pathData="M22,6 H298 A16,16 0 0 1 314,22 V218 A16,16 0 0 1 298,234 H22 A16,16 0 0 1 6,218 V22 A16,16 0 0 1 22,6 Z" />
    <path android:fillColor="#2A1B56" android:pathData="M22,7 H298 A15,15 0 0 1 313,22 V146 H7 V22 A15,15 0 0 1 22,7 Z" />
    <path android:strokeColor="#292936" android:strokeWidth="1.5" android:pathData="M22,6 H298 A16,16 0 0 1 314,22 V218 A16,16 0 0 1 298,234 H22 A16,16 0 0 1 6,218 V22 A16,16 0 0 1 22,6 Z" />
    <path android:fillColor="#FFFFFF" android:pathData="M20,104 h112 a4,4 0 0 1 0,8 h-112 a4,4 0 0 1 0,-8 z" />
    <path android:fillColor="#D4D4E2" android:pathData="M20,122 h82 a3,3 0 0 1 0,6 h-82 a3,3 0 0 1 0,-6 z" />
    <path android:fillColor="#292936" android:pathData="M20,156 h280 a2,2 0 0 1 0,4 h-280 a2,2 0 0 1 0,-4 z" />
    <path android:fillColor="#853BFA" android:pathData="M20,156 h118 a2,2 0 0 1 0,4 h-118 a2,2 0 0 1 0,-4 z" />
    <path android:fillColor="#5425D8" android:pathData="M160,198 m-20,0 a20,20 0 1,0 40,0 a20,20 0 1,0 -40,0" />
    <path android:fillColor="#FFFFFF" android:pathData="M154,189 L170,198 L154,207 Z" />
</vector>
`;

const TNK_WIDGET_PREVIEW_MINIMAL_XML = `<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="320dp"
    android:height="72dp"
    android:viewportWidth="320"
    android:viewportHeight="72">
    <path android:fillColor="#13131A" android:pathData="M18,4 H302 A14,14 0 0 1 316,18 V54 A14,14 0 0 1 302,68 H18 A14,14 0 0 1 4,54 V18 A14,14 0 0 1 18,4 Z" />
    <path android:strokeColor="#292936" android:strokeWidth="1.5" android:pathData="M18,4 H302 A14,14 0 0 1 316,18 V54 A14,14 0 0 1 302,68 H18 A14,14 0 0 1 4,54 V18 A14,14 0 0 1 18,4 Z" />
    <path android:fillColor="#5425D8" android:pathData="M20,14 H48 A8,8 0 0 1 56,22 V50 A8,8 0 0 1 48,58 H20 A8,8 0 0 1 12,50 V22 A8,8 0 0 1 20,14 Z" />
    <path android:fillColor="#FFFFFF" android:pathData="M68,24 h106 a3,3 0 0 1 0,6 h-106 a3,3 0 0 1 0,-6 z" />
    <path android:fillColor="#D4D4E2" android:pathData="M68,38 h76 a2.5,2.5 0 0 1 0,5 h-76 a2.5,2.5 0 0 1 0,-5 z" />
    <path android:fillColor="#5425D8" android:pathData="M254,36 m-15,0 a15,15 0 1,0 30,0 a15,15 0 1,0 -30,0" />
    <path android:fillColor="#FFFFFF" android:pathData="M250,29 L262,36 L250,43 Z" />
    <path android:fillColor="#292936" android:pathData="M14,62 h292 a1.5,1.5 0 0 1 0,3 h-292 a1.5,1.5 0 0 1 0,-3 z" />
    <path android:fillColor="#853BFA" android:pathData="M14,62 h136 a1.5,1.5 0 0 1 0,3 h-136 a1.5,1.5 0 0 1 0,-3 z" />
</vector>
`;

// ---------------------------------------------------------------------------
// 3 Distinct Premium RemoteViews Layouts
// Strictly RemoteViews-whitelisted classes (no <View />).
// ---------------------------------------------------------------------------

// A. Design A — Artwork First:
// Left large square artwork, Middle metadata + progress bar + timestamps, Right secondary TnK badge + Prev / Purple Play-Pause / Next.
const LAYOUT_ARTWORK_FIRST_XML = `<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:id="@+id/widget_root"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:background="@drawable/tnk_widget_card_bg"
    android:gravity="center_vertical"
    android:orientation="horizontal"
    android:paddingStart="12dp"
    android:paddingEnd="14dp"
    android:paddingTop="12dp"
    android:paddingBottom="12dp">

    <ImageView
        android:id="@+id/widget_cover"
        android:layout_width="88dp"
        android:layout_height="88dp"
        android:contentDescription="@string/tnk_widget_cover_desc"
        android:scaleType="fitCenter"
        android:src="@drawable/tnk_widget_cover_placeholder" />

    <LinearLayout
        android:id="@+id/widget_info"
        android:layout_width="0dp"
        android:layout_height="wrap_content"
        android:layout_weight="1"
        android:orientation="vertical"
        android:paddingStart="12dp"
        android:paddingEnd="10dp">

        <TextView
            android:id="@+id/widget_title"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:ellipsize="end"
            android:singleLine="true"
            android:text="@string/tnk_widget_empty_title"
            android:textColor="@color/tnk_widget_title"
            android:textSize="16sp"
            android:textStyle="bold" />

        <TextView
            android:id="@+id/widget_artist"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginTop="2dp"
            android:ellipsize="end"
            android:singleLine="true"
            android:text="@string/tnk_widget_empty_artist"
            android:textColor="@color/tnk_widget_subtitle"
            android:textSize="12.5sp" />

        <TextView
            android:id="@+id/widget_album"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginTop="1dp"
            android:ellipsize="end"
            android:singleLine="true"
            android:textColor="@color/tnk_widget_muted"
            android:textSize="11sp"
            android:visibility="gone" />

        <ProgressBar
            android:id="@+id/widget_progress"
            style="@android:style/Widget.ProgressBar.Horizontal"
            android:layout_width="match_parent"
            android:layout_height="3dp"
            android:layout_marginTop="8dp"
            android:indeterminateOnly="false"
            android:max="1000"
            android:progress="0"
            android:progressDrawable="@drawable/tnk_widget_progress" />

        <LinearLayout
            android:id="@+id/widget_times_row"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginTop="3dp"
            android:orientation="horizontal">

            <TextView
                android:id="@+id/widget_elapsed"
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:text="0:00"
                android:textColor="@color/tnk_widget_muted"
                android:textSize="10sp" />

            <FrameLayout
                android:layout_width="0dp"
                android:layout_height="0dp"
                android:layout_weight="1" />

            <TextView
                android:id="@+id/widget_duration"
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:text="--:--"
                android:textColor="@color/tnk_widget_muted"
                android:textSize="10sp" />
        </LinearLayout>
    </LinearLayout>

    <LinearLayout
        android:layout_width="wrap_content"
        android:layout_height="match_parent"
        android:gravity="end"
        android:orientation="vertical">

        <LinearLayout
            android:id="@+id/widget_brand_row"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:gravity="center_vertical"
            android:orientation="horizontal">

            <ImageView
                android:id="@+id/widget_status_dot"
                android:layout_width="5dp"
                android:layout_height="5dp"
                android:src="@drawable/tnk_widget_idle_dot" />

            <ImageView
                android:layout_width="12dp"
                android:layout_height="12dp"
                android:layout_marginStart="5dp"
                android:src="@drawable/ic_tnk_widget_mark" />

            <TextView
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:paddingStart="4dp"
                android:text="@string/tnk_widget_brand_name"
                android:textColor="@color/tnk_widget_subtitle"
                android:textSize="10sp"
                android:textStyle="bold" />
        </LinearLayout>

        <FrameLayout
            android:layout_width="0dp"
            android:layout_height="0dp"
            android:layout_weight="1" />

        <LinearLayout
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:gravity="center_vertical"
            android:orientation="horizontal">

            <ImageButton
                android:id="@+id/btn_prev"
                android:layout_width="30dp"
                android:layout_height="30dp"
                android:background="@drawable/tnk_widget_ctrl_ghost_bg"
                android:contentDescription="@string/tnk_widget_prev_desc"
                android:padding="5dp"
                android:scaleType="fitCenter"
                android:src="@drawable/ic_tnk_widget_prev" />

            <ImageButton
                android:id="@+id/btn_play_pause"
                android:layout_width="42dp"
                android:layout_height="42dp"
                android:layout_marginStart="6dp"
                android:layout_marginEnd="6dp"
                android:background="@drawable/tnk_widget_play_btn_bg"
                android:contentDescription="@string/tnk_widget_play_pause_desc"
                android:padding="10dp"
                android:scaleType="fitCenter"
                android:src="@drawable/ic_tnk_widget_play" />

            <ImageButton
                android:id="@+id/btn_next"
                android:layout_width="30dp"
                android:layout_height="30dp"
                android:background="@drawable/tnk_widget_ctrl_ghost_bg"
                android:contentDescription="@string/tnk_widget_next_desc"
                android:padding="5dp"
                android:scaleType="fitCenter"
                android:src="@drawable/ic_tnk_widget_next" />
        </LinearLayout>

        <FrameLayout
            android:layout_width="0dp"
            android:layout_height="4dp" />
    </LinearLayout>
</LinearLayout>
`;

function recentTileXml(index, includeEndMargin) {
  const marginEnd = includeEndMargin
    ? '\n                android:layout_marginEnd="6dp"'
    : "";
  return `            <LinearLayout
                android:id="@+id/cell_${index}"
                android:layout_width="0dp"
                android:layout_height="match_parent"
                android:layout_weight="1"${marginEnd}
                android:background="@drawable/tnk_widget_tile_bg"
                android:orientation="vertical"
                android:padding="4dp"
                android:visibility="gone">

                <ImageView
                    android:id="@+id/cover_${index}"
                    android:layout_width="match_parent"
                    android:layout_height="0dp"
                    android:layout_weight="1"
                    android:contentDescription="@string/tnk_widget_cover_desc"
                    android:scaleType="fitCenter"
                    android:src="@drawable/tnk_widget_cover_placeholder" />

                <TextView
                    android:id="@+id/recent_title_${index}"
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:layout_marginTop="4dp"
                    android:ellipsize="end"
                    android:gravity="center"
                    android:singleLine="true"
                    android:textColor="@color/tnk_widget_subtitle"
                    android:textSize="10sp" />
            </LinearLayout>`;
}

// B. Design B — Immersive Player:
// Full-bleed hero artwork with subtle gradient scrim, secondary TnK badge pill, overlay metadata, progress + timestamps, Shuffle / Prev / Play-Pause / Next / Repeat, and optional Recently Played shelf at taller heights.
const LAYOUT_IMMERSIVE_XML = `<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:id="@+id/widget_root"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:background="@drawable/tnk_widget_immersive_card_bg"
    android:orientation="vertical"
    android:padding="1dp">

    <FrameLayout
        android:layout_width="match_parent"
        android:layout_height="0dp"
        android:layout_weight="1"
        android:background="@drawable/tnk_widget_hero_placeholder_bg">

        <ImageView
            android:id="@+id/widget_cover"
            android:layout_width="match_parent"
            android:layout_height="match_parent"
            android:contentDescription="@string/tnk_widget_cover_desc"
            android:scaleType="centerCrop"
            android:src="@android:color/transparent" />

        <ImageView
            android:id="@+id/widget_cover_empty_icon"
            android:layout_width="32dp"
            android:layout_height="32dp"
            android:layout_gravity="center"
            android:alpha="0.85"
            android:src="@drawable/ic_tnk_widget_note" />

        <FrameLayout
            android:layout_width="match_parent"
            android:layout_height="96dp"
            android:layout_gravity="bottom"
            android:background="@drawable/tnk_widget_hero_scrim" />

        <LinearLayout
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_gravity="top"
            android:gravity="center_vertical"
            android:orientation="horizontal"
            android:padding="12dp">

            <LinearLayout
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:background="@drawable/tnk_widget_brand_pill_bg"
                android:gravity="center_vertical"
                android:orientation="horizontal"
                android:paddingStart="8dp"
                android:paddingEnd="9dp"
                android:paddingTop="4dp"
                android:paddingBottom="4dp">

                <ImageView
                    android:layout_width="12dp"
                    android:layout_height="12dp"
                    android:src="@drawable/ic_tnk_widget_mark" />

                <TextView
                    android:layout_width="wrap_content"
                    android:layout_height="wrap_content"
                    android:paddingStart="5dp"
                    android:text="@string/tnk_widget_brand_name"
                    android:textColor="@color/tnk_widget_white"
                    android:textSize="10.5sp"
                    android:textStyle="bold" />
            </LinearLayout>

            <FrameLayout
                android:layout_width="0dp"
                android:layout_height="0dp"
                android:layout_weight="1" />

            <LinearLayout
                android:id="@+id/widget_status_pill"
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:background="@drawable/tnk_widget_brand_pill_bg"
                android:gravity="center_vertical"
                android:orientation="horizontal"
                android:paddingStart="7dp"
                android:paddingEnd="8dp"
                android:paddingTop="4dp"
                android:paddingBottom="4dp">

                <ImageView
                    android:id="@+id/widget_status_dot"
                    android:layout_width="5dp"
                    android:layout_height="5dp"
                    android:src="@drawable/tnk_widget_idle_dot" />

                <TextView
                    android:id="@+id/widget_status_label"
                    android:layout_width="wrap_content"
                    android:layout_height="wrap_content"
                    android:letterSpacing="0.06"
                    android:paddingStart="5dp"
                    android:singleLine="true"
                    android:text="@string/tnk_widget_status_idle"
                    android:textColor="@color/tnk_widget_subtitle"
                    android:textSize="9sp"
                    android:textStyle="bold" />
            </LinearLayout>
        </LinearLayout>

        <LinearLayout
            android:id="@+id/widget_info"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_gravity="bottom"
            android:orientation="vertical"
            android:paddingStart="16dp"
            android:paddingEnd="16dp"
            android:paddingBottom="8dp">

            <TextView
                android:id="@+id/widget_title"
                android:layout_width="match_parent"
                android:layout_height="wrap_content"
                android:ellipsize="end"
                android:shadowColor="#B3000000"
                android:shadowDy="1"
                android:shadowRadius="4"
                android:singleLine="true"
                android:text="@string/tnk_widget_empty_title"
                android:textColor="@color/tnk_widget_title"
                android:textSize="19sp"
                android:textStyle="bold" />

            <TextView
                android:id="@+id/widget_artist"
                android:layout_width="match_parent"
                android:layout_height="wrap_content"
                android:layout_marginTop="2dp"
                android:ellipsize="end"
                android:shadowColor="#B3000000"
                android:shadowDy="1"
                android:shadowRadius="3"
                android:singleLine="true"
                android:text="@string/tnk_widget_empty_artist"
                android:textColor="@color/tnk_widget_subtitle"
                android:textSize="13sp" />

            <TextView
                android:id="@+id/widget_album"
                android:layout_width="match_parent"
                android:layout_height="wrap_content"
                android:layout_marginTop="1dp"
                android:ellipsize="end"
                android:singleLine="true"
                android:textColor="@color/tnk_widget_muted"
                android:textSize="11.5sp"
                android:visibility="gone" />
        </LinearLayout>
    </FrameLayout>

    <LinearLayout
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:background="@color/tnk_widget_bg"
        android:orientation="vertical"
        android:paddingStart="16dp"
        android:paddingEnd="16dp"
        android:paddingTop="4dp"
        android:paddingBottom="12dp">

        <ProgressBar
            android:id="@+id/widget_progress"
            style="@android:style/Widget.ProgressBar.Horizontal"
            android:layout_width="match_parent"
            android:layout_height="3.5dp"
            android:indeterminateOnly="false"
            android:max="1000"
            android:progress="0"
            android:progressDrawable="@drawable/tnk_widget_progress" />

        <LinearLayout
            android:id="@+id/widget_times_row"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginTop="4dp"
            android:orientation="horizontal">

            <TextView
                android:id="@+id/widget_elapsed"
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:text="0:00"
                android:textColor="@color/tnk_widget_muted"
                android:textSize="10.5sp" />

            <FrameLayout
                android:layout_width="0dp"
                android:layout_height="0dp"
                android:layout_weight="1" />

            <TextView
                android:id="@+id/widget_duration"
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:text="--:--"
                android:textColor="@color/tnk_widget_muted"
                android:textSize="10.5sp" />
        </LinearLayout>

        <LinearLayout
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginTop="6dp"
            android:gravity="center_vertical"
            android:orientation="horizontal">

            <ImageButton
                android:id="@+id/btn_shuffle"
                android:layout_width="34dp"
                android:layout_height="34dp"
                android:background="@drawable/tnk_widget_mode_off_bg"
                android:contentDescription="@string/tnk_widget_shuffle_desc"
                android:padding="7dp"
                android:scaleType="fitCenter"
                android:src="@drawable/ic_tnk_widget_shuffle_off" />

            <FrameLayout
                android:layout_width="0dp"
                android:layout_height="0dp"
                android:layout_weight="1" />

            <ImageButton
                android:id="@+id/btn_prev"
                android:layout_width="36dp"
                android:layout_height="36dp"
                android:background="@drawable/tnk_widget_ctrl_ghost_bg"
                android:contentDescription="@string/tnk_widget_prev_desc"
                android:padding="6dp"
                android:scaleType="fitCenter"
                android:src="@drawable/ic_tnk_widget_prev" />

            <FrameLayout
                android:layout_width="0dp"
                android:layout_height="0dp"
                android:layout_weight="1" />

            <ImageButton
                android:id="@+id/btn_play_pause"
                android:layout_width="46dp"
                android:layout_height="46dp"
                android:background="@drawable/tnk_widget_play_btn_bg"
                android:contentDescription="@string/tnk_widget_play_pause_desc"
                android:padding="11dp"
                android:scaleType="fitCenter"
                android:src="@drawable/ic_tnk_widget_play" />

            <FrameLayout
                android:layout_width="0dp"
                android:layout_height="0dp"
                android:layout_weight="1" />

            <ImageButton
                android:id="@+id/btn_next"
                android:layout_width="36dp"
                android:layout_height="36dp"
                android:background="@drawable/tnk_widget_ctrl_ghost_bg"
                android:contentDescription="@string/tnk_widget_next_desc"
                android:padding="6dp"
                android:scaleType="fitCenter"
                android:src="@drawable/ic_tnk_widget_next" />

            <FrameLayout
                android:layout_width="0dp"
                android:layout_height="0dp"
                android:layout_weight="1" />

            <ImageButton
                android:id="@+id/btn_repeat"
                android:layout_width="34dp"
                android:layout_height="34dp"
                android:background="@drawable/tnk_widget_mode_off_bg"
                android:contentDescription="@string/tnk_widget_repeat_desc"
                android:padding="7dp"
                android:scaleType="fitCenter"
                android:src="@drawable/ic_tnk_widget_repeat_off" />
        </LinearLayout>
    </LinearLayout>

    <LinearLayout
        android:id="@+id/recent_section"
        android:layout_width="match_parent"
        android:layout_height="98dp"
        android:background="@color/tnk_widget_surface"
        android:orientation="vertical"
        android:paddingStart="14dp"
        android:paddingEnd="14dp"
        android:paddingTop="8dp"
        android:paddingBottom="10dp"
        android:visibility="gone">

        <TextView
            android:id="@+id/recent_section_header"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginBottom="6dp"
            android:letterSpacing="0.08"
            android:singleLine="true"
            android:text="@string/tnk_widget_recent_heading"
            android:textColor="@color/tnk_widget_muted"
            android:textSize="9.5sp"
            android:textStyle="bold" />

        <LinearLayout
            android:id="@+id/recent_grid"
            android:layout_width="match_parent"
            android:layout_height="0dp"
            android:layout_weight="1"
            android:orientation="horizontal">

${recentTileXml(0, true)}

${recentTileXml(1, true)}

${recentTileXml(2, true)}

${recentTileXml(3, false)}
        </LinearLayout>
    </LinearLayout>
</LinearLayout>
`;

// C. Design C — Minimal Now Playing:
// Compact mini-player strip with small album art, song title, artist, Previous / Play-Pause / Next, and a very thin progress bar. No TnK logo, no album, no extra chrome.
const LAYOUT_MINIMAL_XML = `<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:id="@+id/widget_root"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:background="@drawable/tnk_widget_minimal_bg"
    android:orientation="vertical"
    android:paddingStart="10dp"
    android:paddingEnd="10dp"
    android:paddingTop="7dp"
    android:paddingBottom="5dp">

    <LinearLayout
        android:layout_width="match_parent"
        android:layout_height="0dp"
        android:layout_weight="1"
        android:gravity="center_vertical"
        android:orientation="horizontal">

        <ImageView
            android:id="@+id/widget_cover"
            android:layout_width="40dp"
            android:layout_height="40dp"
            android:contentDescription="@string/tnk_widget_cover_desc"
            android:scaleType="fitCenter"
            android:src="@drawable/tnk_widget_cover_placeholder" />

        <LinearLayout
            android:id="@+id/widget_info"
            android:layout_width="0dp"
            android:layout_height="wrap_content"
            android:layout_weight="1"
            android:orientation="vertical"
            android:paddingStart="10dp"
            android:paddingEnd="8dp">

            <TextView
                android:id="@+id/widget_title"
                android:layout_width="match_parent"
                android:layout_height="wrap_content"
                android:ellipsize="end"
                android:singleLine="true"
                android:text="@string/tnk_widget_empty_title"
                android:textColor="@color/tnk_widget_title"
                android:textSize="13.5sp"
                android:textStyle="bold" />

            <TextView
                android:id="@+id/widget_artist"
                android:layout_width="match_parent"
                android:layout_height="wrap_content"
                android:layout_marginTop="1dp"
                android:ellipsize="end"
                android:singleLine="true"
                android:text="@string/tnk_widget_empty_artist"
                android:textColor="@color/tnk_widget_subtitle"
                android:textSize="11.5sp" />
        </LinearLayout>

        <ImageButton
            android:id="@+id/btn_prev"
            android:layout_width="30dp"
            android:layout_height="30dp"
            android:background="@drawable/tnk_widget_ctrl_ghost_bg"
            android:contentDescription="@string/tnk_widget_prev_desc"
            android:padding="5dp"
            android:scaleType="fitCenter"
            android:src="@drawable/ic_tnk_widget_prev" />

        <ImageButton
            android:id="@+id/btn_play_pause"
            android:layout_width="36dp"
            android:layout_height="36dp"
            android:layout_marginStart="4dp"
            android:layout_marginEnd="4dp"
            android:background="@drawable/tnk_widget_play_btn_bg"
            android:contentDescription="@string/tnk_widget_play_pause_desc"
            android:padding="8dp"
            android:scaleType="fitCenter"
            android:src="@drawable/ic_tnk_widget_play" />

        <ImageButton
            android:id="@+id/btn_next"
            android:layout_width="30dp"
            android:layout_height="30dp"
            android:background="@drawable/tnk_widget_ctrl_ghost_bg"
            android:contentDescription="@string/tnk_widget_next_desc"
            android:padding="5dp"
            android:scaleType="fitCenter"
            android:src="@drawable/ic_tnk_widget_next" />
    </LinearLayout>

    <ProgressBar
        android:id="@+id/widget_progress"
        style="@android:style/Widget.ProgressBar.Horizontal"
        android:layout_width="match_parent"
        android:layout_height="2dp"
        android:layout_marginTop="4dp"
        android:indeterminateOnly="false"
        android:max="1000"
        android:progress="0"
        android:progressDrawable="@drawable/tnk_widget_progress" />
</LinearLayout>
`;

// ---------------------------------------------------------------------------
// Native Kotlin Code
// ---------------------------------------------------------------------------

const WIDGET_STATE_KT = `package ${PACKAGE}.widget

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject

internal data class NowPlayingState(
    val title: String,
    val artist: String,
    val album: String,
    val coverUrl: String,
    val playbackState: String,
    val isPlaying: Boolean,
    val shuffle: Boolean,
    val repeatMode: String,
    val positionSec: Double,
    val durationSec: Double,
)

internal data class RecentItem(
    val title: String,
    val coverUrl: String,
    val deepLink: String,
)

internal object WidgetState {
    private const val PREFS = "tnk_widget"
    private const val KEY_TITLE = "np_title"
    private const val KEY_ARTIST = "np_artist"
    private const val KEY_ALBUM = "np_album"
    private const val KEY_COVER = "np_cover"
    private const val KEY_STATE = "np_state"
    private const val KEY_PLAYING = "np_playing"
    private const val KEY_SHUFFLE = "np_shuffle"
    private const val KEY_REPEAT = "np_repeat"
    private const val KEY_POS = "np_pos_sec"
    private const val KEY_DUR = "np_dur_sec"
    private const val KEY_RECENT = "recent_items"
    private const val KEY_HEADERS = "image_headers"

    private fun prefs(ctx: Context) = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    fun saveNowPlaying(
        ctx: Context,
        title: String,
        artist: String,
        album: String,
        coverUrl: String,
        playbackState: String,
        isPlaying: Boolean,
        shuffle: Boolean,
        repeatMode: String,
        positionSec: Double,
        durationSec: Double,
    ) {
        prefs(ctx).edit()
            .putString(KEY_TITLE, title)
            .putString(KEY_ARTIST, artist)
            .putString(KEY_ALBUM, album)
            .putString(KEY_COVER, coverUrl)
            .putString(KEY_STATE, playbackState)
            .putBoolean(KEY_PLAYING, isPlaying)
            .putBoolean(KEY_SHUFFLE, shuffle)
            .putString(KEY_REPEAT, repeatMode)
            .putFloat(KEY_POS, positionSec.coerceAtLeast(0.0).toFloat())
            .putFloat(KEY_DUR, durationSec.coerceAtLeast(0.0).toFloat())
            .apply()
    }

    fun setPlaying(ctx: Context, isPlaying: Boolean, playbackState: String): Boolean {
        val p = prefs(ctx)
        val samePlaying = p.contains(KEY_PLAYING) && p.getBoolean(KEY_PLAYING, false) == isPlaying
        val sameState = p.getString(KEY_STATE, null) == playbackState
        if (samePlaying && sameState) {
            return false
        }
        p.edit()
            .putBoolean(KEY_PLAYING, isPlaying)
            .putString(KEY_STATE, playbackState)
            .apply()
        return true
    }

    fun setModes(ctx: Context, shuffle: Boolean, repeatMode: String): Boolean {
        val p = prefs(ctx)
        if (
            p.contains(KEY_SHUFFLE) &&
            p.getBoolean(KEY_SHUFFLE, false) == shuffle &&
            p.getString(KEY_REPEAT, "off") == repeatMode
        ) {
            return false
        }
        p.edit()
            .putBoolean(KEY_SHUFFLE, shuffle)
            .putString(KEY_REPEAT, repeatMode)
            .apply()
        return true
    }

    fun saveProgress(ctx: Context, positionSec: Double, durationSec: Double) {
        prefs(ctx).edit()
            .putFloat(KEY_POS, positionSec.coerceAtLeast(0.0).toFloat())
            .putFloat(KEY_DUR, durationSec.coerceAtLeast(0.0).toFloat())
            .apply()
    }

    fun getNowPlaying(ctx: Context): NowPlayingState {
        val p = prefs(ctx)
        val title = p.getString(KEY_TITLE, "") ?: ""
        val isPlaying = p.getBoolean(KEY_PLAYING, false)
        val fallbackState = if (title.isBlank()) "empty" else if (isPlaying) "playing" else "paused"
        return NowPlayingState(
            title = title,
            artist = p.getString(KEY_ARTIST, "") ?: "",
            album = p.getString(KEY_ALBUM, "") ?: "",
            coverUrl = p.getString(KEY_COVER, "") ?: "",
            playbackState = p.getString(KEY_STATE, fallbackState) ?: fallbackState,
            isPlaying = isPlaying,
            shuffle = p.getBoolean(KEY_SHUFFLE, false),
            repeatMode = p.getString(KEY_REPEAT, "off") ?: "off",
            positionSec = p.getFloat(KEY_POS, 0f).toDouble(),
            durationSec = p.getFloat(KEY_DUR, 0f).toDouble(),
        )
    }

    fun saveRecent(ctx: Context, itemsJson: String) {
        prefs(ctx).edit().putString(KEY_RECENT, itemsJson).apply()
    }

    fun getRecent(ctx: Context): List<RecentItem> {
        val raw = prefs(ctx).getString(KEY_RECENT, null) ?: return emptyList()
        return try {
            val arr = JSONArray(raw)
            buildList(arr.length().coerceAtMost(4)) {
                for (i in 0 until arr.length().coerceAtMost(4)) {
                    val obj = arr.optJSONObject(i) ?: continue
                    val title = obj.optString("title", "").trim()
                    val cover = obj.optString("coverUrl", "").trim()
                    if (title.isEmpty() || cover.isEmpty()) continue
                    add(
                        RecentItem(
                            title = title,
                            coverUrl = cover,
                            deepLink = obj.optString("deepLink", "tnk-music://"),
                        )
                    )
                }
            }
        } catch (_: Throwable) {
            emptyList()
        }
    }

    fun saveHeaders(ctx: Context, headersJson: String): Boolean {
        val p = prefs(ctx)
        if (p.getString(KEY_HEADERS, null) == headersJson) return false
        p.edit().putString(KEY_HEADERS, headersJson).apply()
        return true
    }

    fun getHeaders(ctx: Context): Map<String, Map<String, String>> {
        val raw = prefs(ctx).getString(KEY_HEADERS, null) ?: return emptyMap()
        return try {
            val root = JSONObject(raw)
            val result = mutableMapOf<String, Map<String, String>>()
            val hosts = root.keys()
            while (hosts.hasNext()) {
                val host = hosts.next()
                val obj = root.optJSONObject(host) ?: continue
                val headers = mutableMapOf<String, String>()
                val names = obj.keys()
                while (names.hasNext()) {
                    val name = names.next()
                    headers[name] = obj.optString(name, "")
                }
                result[host.lowercase()] = headers
            }
            result
        } catch (_: Throwable) {
            emptyMap()
        }
    }
}
`;

const TNK_WIDGET_RENDERER_KT = `package ${PACKAGE}.widget

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.drawable.Drawable
import android.net.Uri
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.view.View
import android.widget.RemoteViews
import com.bumptech.glide.Glide
import com.bumptech.glide.load.MultiTransformation
import com.bumptech.glide.load.engine.DiskCacheStrategy
import com.bumptech.glide.load.model.GlideUrl
import com.bumptech.glide.load.model.LazyHeaders
import com.bumptech.glide.load.resource.bitmap.CenterCrop
import com.bumptech.glide.load.resource.bitmap.GranularRoundedCorners
import com.bumptech.glide.load.resource.bitmap.RoundedCorners
import com.bumptech.glide.request.target.CustomTarget
import com.bumptech.glide.request.transition.Transition
import ${PACKAGE}.MainActivity
import ${PACKAGE}.R
import java.io.File
import java.io.FileOutputStream
import java.security.MessageDigest
import java.util.Locale
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.Executors
import kotlin.math.roundToInt

internal enum class TnkWidgetKind(
    val providerClass: Class<*>,
    val layoutResId: Int,
    val coverWidthDp: Int,
    val coverHeightDp: Int,
    val coverRadiusDp: Int,
    val topCornersOnly: Boolean,
) {
    ARTWORK_FIRST(
        TnkArtworkFirstWidgetProvider::class.java,
        R.layout.widget_tnk_artwork_first,
        88,
        88,
        14,
        false,
    ),
    IMMERSIVE(
        TnkImmersiveWidgetProvider::class.java,
        R.layout.widget_tnk_immersive,
        340,
        196,
        21,
        true,
    ),
    MINIMAL(
        TnkMinimalWidgetProvider::class.java,
        R.layout.widget_tnk_minimal,
        40,
        40,
        10,
        false,
    ),
}

internal object TnkWidgetRenderer {
    private const val DEFAULT_USER_AGENT = "TnKMusic/Android"
    private const val PROGRESS_SCALE = 10.0
    private const val MAX_DISK_CACHE_FILES = 48

    private val mainHandler = Handler(Looper.getMainLooper())
    private val diskExecutor = Executors.newSingleThreadExecutor()
    private val activeTargets = ConcurrentHashMap<String, CustomTarget<Bitmap>>()
    private val lastRenderedUrls = ConcurrentHashMap<String, String>()
    private val lastRenderedTrackKeys = ConcurrentHashMap<String, String>()

    fun updateAll(ctx: Context) {
        val mgr = AppWidgetManager.getInstance(ctx)
        for (kind in TnkWidgetKind.entries) {
            val ids = mgr.getAppWidgetIds(ComponentName(ctx, kind.providerClass))
            if (ids.isNotEmpty()) {
                renderWidgets(ctx, mgr, kind, ids)
            }
        }
    }

    fun updateImmersiveWidgets(ctx: Context) {
        val mgr = AppWidgetManager.getInstance(ctx)
        val ids = mgr.getAppWidgetIds(ComponentName(ctx, TnkImmersiveWidgetProvider::class.java))
        if (ids.isNotEmpty()) {
            renderWidgets(ctx, mgr, TnkWidgetKind.IMMERSIVE, ids)
        }
    }

    fun updatePlayingState(ctx: Context) {
        val mgr = AppWidgetManager.getInstance(ctx)
        val np = WidgetState.getNowPlaying(ctx)
        val effectiveIsPlaying = np.isPlaying && TnkWidgetModule.sessionActiveInProcess
        val hasTrack = np.title.isNotBlank()
        val effectiveState = effectivePlaybackState(np.playbackState, effectiveIsPlaying, hasTrack)

        for (kind in TnkWidgetKind.entries) {
            val ids = mgr.getAppWidgetIds(ComponentName(ctx, kind.providerClass))
            if (ids.isEmpty()) continue
            val views = RemoteViews(ctx.packageName, kind.layoutResId)
            applyPlaybackIndicators(ctx, views, kind, effectiveIsPlaying, effectiveState)
            mgr.partiallyUpdateAppWidget(ids, views)
        }
    }

    fun updateModesOnly(ctx: Context) {
        val mgr = AppWidgetManager.getInstance(ctx)
        val np = WidgetState.getNowPlaying(ctx)
        val ids = mgr.getAppWidgetIds(ComponentName(ctx, TnkImmersiveWidgetProvider::class.java))
        if (ids.isEmpty()) return

        val views = RemoteViews(ctx.packageName, TnkWidgetKind.IMMERSIVE.layoutResId)
        applyModeButtons(views, np.shuffle, np.repeatMode)
        mgr.partiallyUpdateAppWidget(ids, views)
    }

    fun updateProgressOnly(ctx: Context, positionSec: Double, durationSec: Double) {
        val mgr = AppWidgetManager.getInstance(ctx)
        val np = WidgetState.getNowPlaying(ctx)
        val hasTrack = np.title.isNotBlank()
        val effectiveIsPlaying = np.isPlaying && TnkWidgetModule.sessionActiveInProcess

        for (kind in TnkWidgetKind.entries) {
            val ids = mgr.getAppWidgetIds(ComponentName(ctx, kind.providerClass))
            if (ids.isEmpty()) continue
            val views = RemoteViews(ctx.packageName, kind.layoutResId)
            applyProgressViews(views, kind, positionSec, durationSec, effectiveIsPlaying, hasTrack)
            mgr.partiallyUpdateAppWidget(ids, views)
        }
    }

    fun renderWidgets(
        ctx: Context,
        mgr: AppWidgetManager,
        kind: TnkWidgetKind,
        appWidgetIds: IntArray,
        overrideOptions: Bundle? = null,
    ) {
        val np = WidgetState.getNowPlaying(ctx)
        val effectiveIsPlaying = np.isPlaying && TnkWidgetModule.sessionActiveInProcess
        val hasTrack = np.title.isNotBlank()
        val effectiveState = effectivePlaybackState(np.playbackState, effectiveIsPlaying, hasTrack)
        val headerHostMap = WidgetState.getHeaders(ctx)
        val recent = if (kind == TnkWidgetKind.IMMERSIVE) WidgetState.getRecent(ctx) else emptyList()
        val trackKey = if (hasTrack) "\${np.title}|\${np.artist}|\${np.album}" else ""

        for (id in appWidgetIds) {
            val options = overrideOptions ?: mgr.getAppWidgetOptions(id)
            val views = RemoteViews(ctx.packageName, kind.layoutResId)

            val launchTarget = if (hasTrack) "tnk-music://player" else "tnk-music://"
            val openAppIntent = openAppPendingIntent(ctx, launchTarget, id * 31 + kind.ordinal)
            views.setOnClickPendingIntent(R.id.widget_root, openAppIntent)
            views.setOnClickPendingIntent(R.id.widget_info, openAppIntent)
            views.setOnClickPendingIntent(R.id.widget_cover, openAppIntent)

            views.setTextViewText(
                R.id.widget_title,
                if (hasTrack) np.title else ctx.getString(R.string.tnk_widget_empty_title),
            )
            views.setTextViewText(
                R.id.widget_artist,
                when {
                    np.artist.isNotBlank() -> np.artist
                    hasTrack -> ""
                    else -> ctx.getString(R.string.tnk_widget_empty_artist)
                },
            )

            applyPlaybackIndicators(ctx, views, kind, effectiveIsPlaying, effectiveState)
            applyProgressViews(
                views,
                kind,
                np.positionSec,
                np.durationSec,
                effectiveIsPlaying,
                hasTrack,
            )
            applyResponsiveSizing(views, kind, options, np.album, recent.size)

            views.setOnClickPendingIntent(
                R.id.btn_prev,
                actionPendingIntent(ctx, kind, id, WidgetActionReceiver.ACTION_PREV),
            )
            views.setOnClickPendingIntent(
                R.id.btn_play_pause,
                actionPendingIntent(ctx, kind, id, WidgetActionReceiver.ACTION_PLAY_PAUSE),
            )
            views.setOnClickPendingIntent(
                R.id.btn_next,
                actionPendingIntent(ctx, kind, id, WidgetActionReceiver.ACTION_NEXT),
            )

            if (kind == TnkWidgetKind.IMMERSIVE) {
                applyModeButtons(views, np.shuffle, np.repeatMode)
                views.setOnClickPendingIntent(
                    R.id.btn_shuffle,
                    actionPendingIntent(ctx, kind, id, WidgetActionReceiver.ACTION_SHUFFLE),
                )
                views.setOnClickPendingIntent(
                    R.id.btn_repeat,
                    actionPendingIntent(ctx, kind, id, WidgetActionReceiver.ACTION_REPEAT),
                )
                renderRecentSection(ctx, mgr, views, id, recent, headerHostMap)
            }

            val heroSlot = "hero:$id"
            val prevTrackKey = lastRenderedTrackKeys[heroSlot]
            val sameTrackWithRenderedArt =
                trackKey.isNotEmpty() && trackKey == prevTrackKey && lastRenderedUrls.containsKey(heroSlot)

            val cachedHero = if (np.coverUrl.isNotBlank()) {
                readCachedRoundedBitmap(
                    ctx = ctx,
                    coverUrl = np.coverUrl,
                    widthDp = kind.coverWidthDp,
                    heightDp = kind.coverHeightDp,
                    radiusDp = kind.coverRadiusDp,
                    topCornersOnly = kind.topCornersOnly,
                )
            } else {
                null
            }

            val prevRenderedUrl = lastRenderedUrls[heroSlot]
            val fallbackPreviousHero = if (cachedHero == null && sameTrackWithRenderedArt && prevRenderedUrl != null) {
                readCachedRoundedBitmap(
                    ctx = ctx,
                    coverUrl = prevRenderedUrl,
                    widthDp = kind.coverWidthDp,
                    heightDp = kind.coverHeightDp,
                    radiusDp = kind.coverRadiusDp,
                    topCornersOnly = kind.topCornersOnly,
                )
            } else {
                null
            }

            val resolvedImmediate = cachedHero ?: fallbackPreviousHero
            if (resolvedImmediate != null) {
                views.setImageViewBitmap(R.id.widget_cover, resolvedImmediate)
                if (kind == TnkWidgetKind.IMMERSIVE) {
                    views.setViewVisibility(R.id.widget_cover_empty_icon, View.GONE)
                }
                if (cachedHero != null) {
                    lastRenderedUrls[heroSlot] = np.coverUrl
                    lastRenderedTrackKeys[heroSlot] = trackKey
                    clearTarget(ctx, heroSlot)
                }
            } else {
                applyHeroPlaceholder(views, kind)
                if (np.coverUrl.isBlank()) {
                    lastRenderedUrls.remove(heroSlot)
                    lastRenderedTrackKeys.remove(heroSlot)
                    clearTarget(ctx, heroSlot)
                }
            }

            mgr.updateAppWidget(id, views)

            if (np.coverUrl.isNotBlank() && cachedHero == null) {
                loadRoundedArtwork(
                    ctx = ctx,
                    mgr = mgr,
                    kind = kind,
                    widgetId = id,
                    slotKey = "hero",
                    trackKey = trackKey,
                    viewId = R.id.widget_cover,
                    coverUrl = np.coverUrl,
                    widthDp = kind.coverWidthDp,
                    heightDp = kind.coverHeightDp,
                    radiusDp = kind.coverRadiusDp,
                    topCornersOnly = kind.topCornersOnly,
                    headersMap = headerHostMap,
                    fallbackKind = if (kind == TnkWidgetKind.IMMERSIVE) kind else null,
                )
            }
        }
    }

    private fun applyHeroPlaceholder(views: RemoteViews, kind: TnkWidgetKind) {
        if (kind == TnkWidgetKind.IMMERSIVE) {
            views.setImageViewResource(R.id.widget_cover, android.R.color.transparent)
            views.setViewVisibility(R.id.widget_cover_empty_icon, View.VISIBLE)
        } else {
            views.setImageViewResource(R.id.widget_cover, R.drawable.tnk_widget_cover_placeholder)
        }
    }

    private fun effectivePlaybackState(
        storedState: String,
        effectiveIsPlaying: Boolean,
        hasTrack: Boolean,
    ): String {
        if (!hasTrack) return "empty"
        if (effectiveIsPlaying) {
            return if (storedState == "loading") "loading" else "playing"
        }
        if (!TnkWidgetModule.sessionActiveInProcess && storedState == "playing") {
            return "paused"
        }
        return when (storedState) {
            "loading", "last_played", "paused" -> storedState
            else -> "paused"
        }
    }

    private fun applyPlaybackIndicators(
        ctx: Context,
        views: RemoteViews,
        kind: TnkWidgetKind,
        effectiveIsPlaying: Boolean,
        playbackState: String,
    ) {
        views.setImageViewResource(
            R.id.btn_play_pause,
            if (effectiveIsPlaying) R.drawable.ic_tnk_widget_pause else R.drawable.ic_tnk_widget_play,
        )

        if (kind == TnkWidgetKind.ARTWORK_FIRST || kind == TnkWidgetKind.IMMERSIVE) {
            val dotRes = when (playbackState) {
                "playing" -> R.drawable.tnk_widget_live_dot
                "empty" -> R.drawable.tnk_widget_empty_dot
                else -> R.drawable.tnk_widget_idle_dot
            }
            views.setImageViewResource(R.id.widget_status_dot, dotRes)
        }

        if (kind == TnkWidgetKind.IMMERSIVE) {
            val statusText = when (playbackState) {
                "playing" -> ctx.getString(R.string.tnk_widget_status_playing)
                "loading" -> ctx.getString(R.string.tnk_widget_status_loading)
                "last_played" -> ctx.getString(R.string.tnk_widget_status_last_played)
                "paused" -> ctx.getString(R.string.tnk_widget_status_paused)
                else -> ctx.getString(R.string.tnk_widget_status_idle)
            }
            views.setTextViewText(R.id.widget_status_label, statusText)
        }
    }

    private fun applyModeButtons(
        views: RemoteViews,
        shuffle: Boolean,
        repeatMode: String,
    ) {
        views.setImageViewResource(
            R.id.btn_shuffle,
            if (shuffle) R.drawable.ic_tnk_widget_shuffle_on else R.drawable.ic_tnk_widget_shuffle_off,
        )
        views.setInt(
            R.id.btn_shuffle,
            "setBackgroundResource",
            if (shuffle) R.drawable.tnk_widget_mode_on_bg else R.drawable.tnk_widget_mode_off_bg,
        )

        val (repeatIcon, repeatBg) = when (repeatMode) {
            "one" -> R.drawable.ic_tnk_widget_repeat_one to R.drawable.tnk_widget_mode_on_bg
            "all" -> R.drawable.ic_tnk_widget_repeat_all to R.drawable.tnk_widget_mode_on_bg
            else -> R.drawable.ic_tnk_widget_repeat_off to R.drawable.tnk_widget_mode_off_bg
        }
        views.setImageViewResource(R.id.btn_repeat, repeatIcon)
        views.setInt(R.id.btn_repeat, "setBackgroundResource", repeatBg)
    }

    private fun applyProgressViews(
        views: RemoteViews,
        kind: TnkWidgetKind,
        positionSec: Double,
        durationSec: Double,
        effectiveIsPlaying: Boolean,
        hasTrack: Boolean,
    ) {
        val safeDur = durationSec.coerceAtLeast(0.0)
        val safePos = positionSec.coerceAtLeast(0.0)

        if (safeDur > 0.0 && hasTrack) {
            val maxUnits = (safeDur * PROGRESS_SCALE).roundToInt().coerceAtLeast(1)
            val progressUnits = (safePos.coerceIn(0.0, safeDur) * PROGRESS_SCALE).roundToInt()
            views.setProgressBar(R.id.widget_progress, maxUnits, progressUnits, false)
        } else {
            views.setProgressBar(R.id.widget_progress, 100, 0, false)
        }

        if (kind == TnkWidgetKind.ARTWORK_FIRST || kind == TnkWidgetKind.IMMERSIVE) {
            val elapsedLabel = if (hasTrack) formatDuration(safePos) else "0:00"
            val durText = when {
                safeDur > 0.0 && hasTrack -> formatDuration(safeDur)
                effectiveIsPlaying && hasTrack -> "LIVE"
                else -> "--:--"
            }
            views.setTextViewText(R.id.widget_elapsed, elapsedLabel)
            views.setTextViewText(R.id.widget_duration, durText)
        }
    }

    private fun applyResponsiveSizing(
        views: RemoteViews,
        kind: TnkWidgetKind,
        options: Bundle?,
        album: String,
        recentCount: Int,
    ) {
        val minW = options?.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 0) ?: 0
        val minH = options?.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, 0) ?: 0

        when (kind) {
            TnkWidgetKind.ARTWORK_FIRST -> {
                val showBrand = minW == 0 || minW >= 260
                views.setViewVisibility(
                    R.id.widget_brand_row,
                    if (showBrand) View.VISIBLE else View.GONE,
                )
                val showAlbum = album.isNotBlank() && (minH == 0 || minH >= 122)
                if (showAlbum) {
                    views.setTextViewText(R.id.widget_album, album)
                    views.setViewVisibility(R.id.widget_album, View.VISIBLE)
                } else {
                    views.setViewVisibility(R.id.widget_album, View.GONE)
                }
                val showTimes = minH == 0 || minH >= 96
                views.setViewVisibility(
                    R.id.widget_times_row,
                    if (showTimes) View.VISIBLE else View.GONE,
                )
            }
            TnkWidgetKind.IMMERSIVE -> {
                val showAlbum = album.isNotBlank() && (minH == 0 || minH >= 205)
                if (showAlbum) {
                    views.setTextViewText(R.id.widget_album, album)
                    views.setViewVisibility(R.id.widget_album, View.VISIBLE)
                } else {
                    views.setViewVisibility(R.id.widget_album, View.GONE)
                }
                val showRecentSection = recentCount > 0 && (minH == 0 || minH >= 295)
                views.setViewVisibility(
                    R.id.recent_section,
                    if (showRecentSection) View.VISIBLE else View.GONE,
                )
            }
            TnkWidgetKind.MINIMAL -> {
                val showPrev = minW == 0 || minW >= 210
                val showNext = minW == 0 || minW >= 185
                views.setViewVisibility(
                    R.id.btn_prev,
                    if (showPrev) View.VISIBLE else View.GONE,
                )
                views.setViewVisibility(
                    R.id.btn_next,
                    if (showNext) View.VISIBLE else View.GONE,
                )
            }
        }
    }

    private fun renderRecentSection(
        ctx: Context,
        mgr: AppWidgetManager,
        views: RemoteViews,
        widgetId: Int,
        recent: List<RecentItem>,
        headerHostMap: Map<String, Map<String, String>>,
    ) {
        val cells = intArrayOf(R.id.cell_0, R.id.cell_1, R.id.cell_2, R.id.cell_3)
        val covers = intArrayOf(R.id.cover_0, R.id.cover_1, R.id.cover_2, R.id.cover_3)
        val titles = intArrayOf(
            R.id.recent_title_0,
            R.id.recent_title_1,
            R.id.recent_title_2,
            R.id.recent_title_3,
        )

        for (i in 0..3) {
            val item = recent.getOrNull(i)
            val slotKey = "recent_\${i}:$widgetId"
            if (item == null || item.coverUrl.isBlank()) {
                views.setViewVisibility(cells[i], View.GONE)
                views.setOnClickPendingIntent(cells[i], null)
                clearTarget(ctx, slotKey)
                lastRenderedUrls.remove(slotKey)
                continue
            }

            views.setViewVisibility(cells[i], View.VISIBLE)
            views.setTextViewText(titles[i], item.title)
            views.setOnClickPendingIntent(
                cells[i],
                openAppPendingIntent(ctx, item.deepLink, widgetId * 100 + 20 + i),
            )

            val cachedTile = readCachedRoundedBitmap(
                ctx = ctx,
                coverUrl = item.coverUrl,
                widthDp = 64,
                heightDp = 64,
                radiusDp = 10,
                topCornersOnly = false,
            )
            if (cachedTile != null) {
                clearTarget(ctx, slotKey)
                lastRenderedUrls[slotKey] = item.coverUrl
                views.setImageViewBitmap(covers[i], cachedTile)
            } else {
                if (lastRenderedUrls[slotKey] != item.coverUrl) {
                    views.setImageViewResource(covers[i], R.drawable.tnk_widget_cover_placeholder)
                }
                loadRoundedArtwork(
                    ctx = ctx,
                    mgr = mgr,
                    kind = TnkWidgetKind.IMMERSIVE,
                    widgetId = widgetId,
                    slotKey = "recent_$i",
                    trackKey = item.deepLink,
                    viewId = covers[i],
                    coverUrl = item.coverUrl,
                    widthDp = 64,
                    heightDp = 64,
                    radiusDp = 10,
                    topCornersOnly = false,
                    headersMap = headerHostMap,
                    fallbackKind = null,
                )
            }
        }
    }

    private fun artCacheDir(ctx: Context): File =
        File(ctx.applicationContext.cacheDir, "tnk_widget_art")

    private fun computeSizePx(
        ctx: Context,
        widthDp: Int,
        heightDp: Int,
        radiusDp: Int,
    ): Triple<Int, Int, Int> {
        val density = ctx.applicationContext.resources.displayMetrics.density
        val maxW = if (widthDp >= 240) 560 else 256
        val maxH = if (heightDp >= 140) 340 else 256
        val widthPx = (widthDp * density).roundToInt().coerceIn(72, maxW)
        val heightPx = (heightDp * density).roundToInt().coerceIn(72, maxH)
        val radiusPx = (radiusDp * density).roundToInt().coerceAtLeast(1)
        return Triple(widthPx, heightPx, radiusPx)
    }

    private fun cachedArtFile(
        ctx: Context,
        url: String,
        widthPx: Int,
        heightPx: Int,
        radiusPx: Int,
        topCornersOnly: Boolean,
    ): File {
        val digest = MessageDigest.getInstance("SHA-256")
            .digest("$url|$widthPx|$heightPx|$radiusPx|$topCornersOnly".toByteArray(Charsets.UTF_8))
        val hex = digest.joinToString("") { "%02x".format(it) }.take(32)
        return File(artCacheDir(ctx), "\${hex}.png")
    }

    private fun readCachedRoundedBitmap(
        ctx: Context,
        coverUrl: String,
        widthDp: Int,
        heightDp: Int,
        radiusDp: Int,
        topCornersOnly: Boolean,
    ): Bitmap? {
        return try {
            val (wPx, hPx, rPx) = computeSizePx(ctx, widthDp, heightDp, radiusDp)
            val file = cachedArtFile(ctx, coverUrl, wPx, hPx, rPx, topCornersOnly)
            if (!file.exists() || file.length() <= 0L) return null
            BitmapFactory.decodeFile(file.absolutePath)
        } catch (_: Throwable) {
            null
        }
    }

    private fun persistRoundedBitmap(
        ctx: Context,
        coverUrl: String,
        widthPx: Int,
        heightPx: Int,
        radiusPx: Int,
        topCornersOnly: Boolean,
        bitmap: Bitmap,
    ) {
        val copy = bitmap.config?.let { bitmap.copy(it, false) } ?: return
        val appCtx = ctx.applicationContext
        diskExecutor.execute {
            try {
                val dir = artCacheDir(appCtx)
                if (!dir.exists()) dir.mkdirs()
                val target = cachedArtFile(appCtx, coverUrl, widthPx, heightPx, radiusPx, topCornersOnly)
                val tmp = File(dir, "\${target.name}.tmp")
                FileOutputStream(tmp).use { out ->
                    copy.compress(Bitmap.CompressFormat.PNG, 92, out)
                }
                if (tmp.exists() && tmp.length() > 0L) {
                    tmp.renameTo(target)
                } else {
                    tmp.delete()
                }
                val files = dir.listFiles()?.filter { it.isFile && it.name.endsWith(".png") }
                if (files != null && files.size > MAX_DISK_CACHE_FILES) {
                    files.sortedBy { it.lastModified() }
                        .take(files.size - MAX_DISK_CACHE_FILES)
                        .forEach { it.delete() }
                }
            } catch (_: Throwable) {
            } finally {
                if (!copy.isRecycled) {
                    copy.recycle()
                }
            }
        }
    }

    private fun clearTarget(ctx: Context, key: String) {
        val prev = activeTargets.remove(key) ?: return
        val appCtx = ctx.applicationContext
        mainHandler.post {
            try {
                Glide.with(appCtx).clear(prev)
            } catch (_: Throwable) {
            }
        }
    }

    private fun loadRoundedArtwork(
        ctx: Context,
        mgr: AppWidgetManager,
        kind: TnkWidgetKind,
        widgetId: Int,
        slotKey: String,
        trackKey: String,
        viewId: Int,
        coverUrl: String,
        widthDp: Int,
        heightDp: Int,
        radiusDp: Int,
        topCornersOnly: Boolean,
        headersMap: Map<String, Map<String, String>>,
        fallbackKind: TnkWidgetKind?,
    ) {
        val appCtx = ctx.applicationContext
        val (wPx, hPx, rPx) = computeSizePx(appCtx, widthDp, heightDp, radiusDp)
        val key = "$slotKey:$widgetId"

        mainHandler.post {
            val previous = activeTargets.remove(key)
            if (previous != null) {
                try {
                    Glide.with(appCtx).clear(previous)
                } catch (_: Throwable) {
                }
            }

            val model: Any = when {
                coverUrl.startsWith("http://", ignoreCase = true) ||
                    coverUrl.startsWith("https://", ignoreCase = true) -> buildGlideUrl(coverUrl, headersMap)
                coverUrl.startsWith("/") -> File(coverUrl)
                else -> Uri.parse(coverUrl)
            }

            val radiusFloat = rPx.toFloat()
            val cornersTransform = if (topCornersOnly) {
                GranularRoundedCorners(radiusFloat, radiusFloat, 0f, 0f)
            } else {
                RoundedCorners(rPx)
            }

            val target = object : CustomTarget<Bitmap>(wPx, hPx) {
                override fun onResourceReady(resource: Bitmap, transition: Transition<in Bitmap>?) {
                    if (resource.isRecycled) return
                    lastRenderedUrls[key] = coverUrl
                    if (slotKey == "hero") {
                        lastRenderedTrackKeys[key] = trackKey
                    }
                    val partial = RemoteViews(appCtx.packageName, kind.layoutResId)
                    partial.setImageViewBitmap(viewId, resource)
                    if (fallbackKind == TnkWidgetKind.IMMERSIVE) {
                        partial.setViewVisibility(R.id.widget_cover_empty_icon, View.GONE)
                    }
                    mgr.partiallyUpdateAppWidget(widgetId, partial)
                    persistRoundedBitmap(appCtx, coverUrl, wPx, hPx, rPx, topCornersOnly, resource)
                }

                override fun onLoadFailed(errorDrawable: Drawable?) {
                    if (cachedArtFile(appCtx, coverUrl, wPx, hPx, rPx, topCornersOnly).exists()) return
                    // Preserve already-rendered artwork during temporary failures on the same track
                    val sameTrack = slotKey == "hero" && trackKey.isNotEmpty() && lastRenderedTrackKeys[key] == trackKey
                    if (sameTrack || lastRenderedUrls[key] == coverUrl) return
                    val partial = RemoteViews(appCtx.packageName, kind.layoutResId)
                    if (fallbackKind == TnkWidgetKind.IMMERSIVE) {
                        partial.setImageViewResource(viewId, android.R.color.transparent)
                        partial.setViewVisibility(R.id.widget_cover_empty_icon, View.VISIBLE)
                    } else {
                        partial.setImageViewResource(viewId, R.drawable.tnk_widget_cover_placeholder)
                    }
                    mgr.partiallyUpdateAppWidget(widgetId, partial)
                }

                override fun onLoadCleared(placeholder: Drawable?) = Unit
            }

            activeTargets[key] = target
            try {
                Glide.with(appCtx)
                    .asBitmap()
                    .load(model)
                    .diskCacheStrategy(DiskCacheStrategy.AUTOMATIC)
                    .override(wPx, hPx)
                    .transform(MultiTransformation(CenterCrop(), cornersTransform))
                    .into(target)
            } catch (_: Throwable) {
                activeTargets.remove(key)
            }
        }
    }

    private fun buildGlideUrl(
        rawUrl: String,
        headersMap: Map<String, Map<String, String>>,
    ): GlideUrl {
        val host = Uri.parse(rawUrl).host?.lowercase() ?: ""
        val hostHeaders = headersMap[host].orEmpty()
        val hasUserAgent = hostHeaders.keys.any { it.equals("user-agent", ignoreCase = true) }
        val builder = LazyHeaders.Builder()
        if (!hasUserAgent) {
            builder.addHeader("User-Agent", DEFAULT_USER_AGENT)
        }
        for ((name, value) in hostHeaders) {
            if (name.isNotBlank() && value.isNotEmpty()) {
                builder.addHeader(name, value)
            }
        }
        return GlideUrl(rawUrl, builder.build())
    }

    private fun actionPendingIntent(
        ctx: Context,
        kind: TnkWidgetKind,
        widgetId: Int,
        action: String,
    ): PendingIntent {
        val intent = Intent(ctx, WidgetActionReceiver::class.java).apply {
            this.action = action
            putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, widgetId)
        }
        val requestCode = "$action:\${kind.name}:$widgetId".hashCode()
        return PendingIntent.getBroadcast(
            ctx,
            requestCode,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
    }

    private fun openAppPendingIntent(
        ctx: Context,
        deepLink: String,
        requestCode: Int,
    ): PendingIntent {
        val intent = Intent(Intent.ACTION_VIEW, Uri.parse(deepLink), ctx, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
        }
        return PendingIntent.getActivity(
            ctx,
            requestCode,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
    }

    private fun formatDuration(seconds: Double): String {
        val total = seconds.roundToInt().coerceAtLeast(0)
        val hours = total / 3600
        val minutes = (total % 3600) / 60
        val secs = total % 60
        return if (hours > 0) {
            String.format(Locale.US, "%d:%02d:%02d", hours, minutes, secs)
        } else {
            String.format(Locale.US, "%d:%02d", minutes, secs)
        }
    }
}
`;

const BASE_WIDGET_PROVIDER_KT = `package ${PACKAGE}.widget

import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.os.Bundle

abstract class BaseTnkWidgetProvider internal constructor(
    private val kind: TnkWidgetKind,
) : AppWidgetProvider() {

    override fun onUpdate(
        context: Context,
        appWidgetManager: AppWidgetManager,
        appWidgetIds: IntArray,
    ) {
        TnkWidgetRenderer.renderWidgets(context, appWidgetManager, kind, appWidgetIds)
    }

    override fun onAppWidgetOptionsChanged(
        context: Context,
        appWidgetManager: AppWidgetManager,
        appWidgetId: Int,
        newOptions: Bundle,
    ) {
        TnkWidgetRenderer.renderWidgets(
            context,
            appWidgetManager,
            kind,
            intArrayOf(appWidgetId),
            overrideOptions = newOptions,
        )
    }

    override fun onRestored(
        context: Context,
        oldWidgetIds: IntArray,
        newWidgetIds: IntArray,
    ) {
        super.onRestored(context, oldWidgetIds, newWidgetIds)
        if (newWidgetIds.isNotEmpty()) {
            TnkWidgetRenderer.renderWidgets(
                context,
                AppWidgetManager.getInstance(context),
                kind,
                newWidgetIds,
            )
        }
    }
}
`;

function makeProviderSubclassKt(className, kindEnum) {
  return `package ${PACKAGE}.widget

class ${className} : BaseTnkWidgetProvider(TnkWidgetKind.${kindEnum})
`;
}

const WIDGET_ACTION_RECEIVER_KT = `package ${PACKAGE}.widget

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.net.Uri
import ${PACKAGE}.MainActivity

class WidgetActionReceiver : BroadcastReceiver() {
    companion object {
        const val ACTION_PREV = "${PACKAGE}.widget.PREV"
        const val ACTION_PLAY_PAUSE = "${PACKAGE}.widget.PLAY_PAUSE"
        const val ACTION_NEXT = "${PACKAGE}.widget.NEXT"
        const val ACTION_SHUFFLE = "${PACKAGE}.widget.SHUFFLE"
        const val ACTION_REPEAT = "${PACKAGE}.widget.REPEAT"
    }

    override fun onReceive(context: Context, intent: Intent) {
        val control = when (intent.action) {
            ACTION_PREV -> "prev"
            ACTION_PLAY_PAUSE -> "play_pause"
            ACTION_NEXT -> "next"
            ACTION_SHUFFLE -> "shuffle"
            ACTION_REPEAT -> "repeat"
            else -> return
        }

        if (TnkWidgetModule.emitControl(control)) {
            return
        }

        val openPlayer = Intent(
            Intent.ACTION_VIEW,
            Uri.parse("tnk-music://player"),
            context,
            MainActivity::class.java,
        ).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
        }
        try {
            context.startActivity(openPlayer)
        } catch (_: Throwable) {
        }
    }
}
`;

const TNK_WIDGET_MODULE_KT = `package ${PACKAGE}.widget

import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.module.annotations.ReactModule
import com.facebook.react.modules.core.DeviceEventManagerModule

@ReactModule(name = TnkWidgetModule.MODULE_NAME)
class TnkWidgetModule(private val reactCtx: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactCtx) {

    companion object {
        const val MODULE_NAME = "TnkWidget"
        private const val EVENT_CONTROL = "TnkWidgetControl"

        @Volatile
        private var instance: TnkWidgetModule? = null

        @Volatile
        var ready: Boolean = false

        @Volatile
        var sessionActiveInProcess: Boolean = false

        fun isReady(): Boolean {
            val mod = instance ?: return false
            if (!ready) return false
            return try {
                mod.reactCtx.hasActiveReactInstance()
            } catch (_: Throwable) {
                false
            }
        }

        fun emitControl(action: String): Boolean {
            val mod = instance ?: return false
            if (!ready) return false
            return try {
                if (!mod.reactCtx.hasActiveReactInstance()) return false
                val payload = Arguments.createMap().apply {
                    putString("action", action)
                }
                mod.reactCtx
                    .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
                    .emit(EVENT_CONTROL, payload)
                true
            } catch (_: Throwable) {
                false
            }
        }
    }

    init {
        instance = this
    }

    override fun getName(): String = MODULE_NAME

    override fun invalidate() {
        ready = false
        sessionActiveInProcess = false
        if (instance === this) {
            instance = null
        }
        super.invalidate()
    }

    @ReactMethod
    fun notifyReady() {
        ready = true
    }

    @ReactMethod
    fun updateNowPlaying(
        title: String,
        artist: String,
        album: String,
        coverUrl: String,
        playbackState: String,
        isPlaying: Boolean,
        shuffle: Boolean,
        repeatMode: String,
        positionSec: Double,
        durationSec: Double,
        promise: Promise,
    ) {
        try {
            sessionActiveInProcess = title.isNotBlank() && isPlaying
            WidgetState.saveNowPlaying(
                reactCtx,
                title,
                artist,
                album,
                coverUrl,
                playbackState,
                isPlaying,
                shuffle,
                repeatMode,
                positionSec,
                durationSec,
            )
            TnkWidgetRenderer.updateAll(reactCtx)
            promise.resolve(null)
        } catch (t: Throwable) {
            promise.reject("ERR_WIDGET_UPDATE", t)
        }
    }

    @ReactMethod
    fun setIsPlaying(isPlaying: Boolean, playbackState: String, promise: Promise) {
        try {
            val wasActive = sessionActiveInProcess
            sessionActiveInProcess = isPlaying
            val changed = WidgetState.setPlaying(reactCtx, isPlaying, playbackState)
            if (changed || wasActive != isPlaying) {
                TnkWidgetRenderer.updatePlayingState(reactCtx)
            }
            promise.resolve(null)
        } catch (t: Throwable) {
            promise.reject("ERR_WIDGET_PLAYING", t)
        }
    }

    @ReactMethod
    fun setPlaybackModes(shuffle: Boolean, repeatMode: String, promise: Promise) {
        try {
            if (WidgetState.setModes(reactCtx, shuffle, repeatMode)) {
                TnkWidgetRenderer.updateModesOnly(reactCtx)
            }
            promise.resolve(null)
        } catch (t: Throwable) {
            promise.reject("ERR_WIDGET_MODES", t)
        }
    }

    @ReactMethod
    fun setProgress(positionSec: Double, durationSec: Double, promise: Promise) {
        try {
            WidgetState.saveProgress(reactCtx, positionSec, durationSec)
            TnkWidgetRenderer.updateProgressOnly(reactCtx, positionSec, durationSec)
            promise.resolve(null)
        } catch (t: Throwable) {
            promise.reject("ERR_WIDGET_PROGRESS", t)
        }
    }

    @ReactMethod
    fun setImageHeaders(headersJson: String, promise: Promise) {
        try {
            if (WidgetState.saveHeaders(reactCtx, headersJson)) {
                TnkWidgetRenderer.updateAll(reactCtx)
            }
            promise.resolve(null)
        } catch (t: Throwable) {
            promise.reject("ERR_WIDGET_HEADERS", t)
        }
    }

    @ReactMethod
    fun updateRecent(itemsJson: String, promise: Promise) {
        try {
            WidgetState.saveRecent(reactCtx, itemsJson)
            TnkWidgetRenderer.updateImmersiveWidgets(reactCtx)
            promise.resolve(null)
        } catch (t: Throwable) {
            promise.reject("ERR_WIDGET_RECENT", t)
        }
    }
}
`;

const TNK_WIDGET_PACKAGE_KT = `package ${PACKAGE}.widget

import com.facebook.react.BaseReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.module.model.ReactModuleInfo
import com.facebook.react.module.model.ReactModuleInfoProvider

class TnkWidgetPackage : BaseReactPackage() {
    override fun getModule(
        name: String,
        reactContext: ReactApplicationContext,
    ): NativeModule? =
        if (name == TnkWidgetModule.MODULE_NAME) {
            TnkWidgetModule(reactContext)
        } else {
            null
        }

    override fun getReactModuleInfoProvider(): ReactModuleInfoProvider =
        ReactModuleInfoProvider {
            mapOf(
                TnkWidgetModule.MODULE_NAME to ReactModuleInfo(
                    TnkWidgetModule.MODULE_NAME,
                    TnkWidgetModule::class.java.name,
                    canOverrideExistingModule = false,
                    needsEagerInit = false,
                    isCxxModule = false,
                    isTurboModule = false,
                ),
            )
        }
}
`;

// ---------------------------------------------------------------------------
// File & Config Plugin Wiring
// ---------------------------------------------------------------------------

function writeTextFile(filePath, content) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content);
}

function removeIfExists(filePath) {
  if (fs.existsSync(filePath)) {
    fs.unlinkSync(filePath);
  }
}

function pruneUnlistedWidgetFiles(dir, matchPattern, activeSet) {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (!entry.isFile()) continue;
    if (matchPattern.test(entry.name) && !activeSet.has(entry.name)) {
      fs.unlinkSync(path.join(dir, entry.name));
    }
  }
}

function removeOtherWidgetPackageDirs(javaRoot, activeWidgetPkgDir) {
  if (!fs.existsSync(javaRoot)) return;
  const resolvedActive = path.resolve(activeWidgetPkgDir);
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const full = path.join(dir, entry.name);
      if (entry.name === "widget" && path.resolve(full) !== resolvedActive) {
        fs.rmSync(full, { recursive: true, force: true });
      } else {
        walk(full);
      }
    }
  };
  walk(javaRoot);
}

const withWidgetFiles = (config) =>
  withDangerousMod(config, [
    "android",
    (cfg) => {
      const pkg = packageOf(cfg);
      const mainDir = path.join(
        cfg.modRequest.platformProjectRoot,
        "app",
        "src",
        "main",
      );
      const resDir = path.join(mainDir, "res");
      const javaRoot = path.join(mainDir, "java");
      const widgetPkgDir = path.join(javaRoot, ...pkg.split("."), "widget");

      for (const rel of LEGACY_WIDGET_FILES) {
        removeIfExists(path.join(resDir, rel.replace(/^res\//, "")));
      }
      for (const name of LEGACY_KOTLIN_FILES) {
        removeIfExists(path.join(widgetPkgDir, name));
      }
      removeOtherWidgetPackageDirs(javaRoot, widgetPkgDir);
      pruneUnlistedWidgetFiles(
        path.join(resDir, "xml"),
        /^widget_.*\.xml$/i,
        ACTIVE_PROVIDER_XML_FILES,
      );
      pruneUnlistedWidgetFiles(
        path.join(resDir, "xml-v31"),
        /^widget_.*\.xml$/i,
        ACTIVE_PROVIDER_XML_FILES,
      );
      pruneUnlistedWidgetFiles(
        path.join(resDir, "layout"),
        /^widget_.*\.xml$/i,
        ACTIVE_LAYOUT_FILES,
      );
      pruneUnlistedWidgetFiles(
        widgetPkgDir,
        /\.kt$/i,
        ACTIVE_WIDGET_JAVA_FILES,
      );

      writeTextFile(
        path.join(resDir, "values", "widget_colors.xml"),
        WIDGET_COLORS_BASE_XML,
      );
      writeTextFile(
        path.join(resDir, "values-night", "widget_colors.xml"),
        WIDGET_COLORS_NIGHT_XML,
      );
      writeTextFile(
        path.join(resDir, "values", "widget_strings.xml"),
        WIDGET_STRINGS_XML,
      );

      for (const spec of PROVIDER_CONFIGS) {
        writeTextFile(
          path.join(resDir, "xml", spec.filename),
          buildProviderXml(spec, false),
        );
        writeTextFile(
          path.join(resDir, "xml-v31", spec.filename),
          buildProviderXml(spec, true),
        );
      }

      const drawables = {
        "ic_tnk_widget_mark.xml": IC_TNK_WIDGET_MARK_XML,
        "ic_tnk_widget_note.xml": IC_TNK_WIDGET_NOTE_XML,
        "ic_tnk_widget_play.xml": IC_TNK_WIDGET_PLAY_XML,
        "ic_tnk_widget_pause.xml": IC_TNK_WIDGET_PAUSE_XML,
        "ic_tnk_widget_prev.xml": IC_TNK_WIDGET_PREV_XML,
        "ic_tnk_widget_next.xml": IC_TNK_WIDGET_NEXT_XML,
        "ic_tnk_widget_shuffle_off.xml": buildShuffleIconXml(
          "@color/tnk_widget_ctrl_muted",
        ),
        "ic_tnk_widget_shuffle_on.xml": buildShuffleIconXml(
          "@color/tnk_widget_purple_light",
        ),
        "ic_tnk_widget_repeat_off.xml": buildRepeatIconXml(
          "@color/tnk_widget_ctrl_muted",
          false,
        ),
        "ic_tnk_widget_repeat_all.xml": buildRepeatIconXml(
          "@color/tnk_widget_purple_light",
          false,
        ),
        "ic_tnk_widget_repeat_one.xml": buildRepeatIconXml(
          "@color/tnk_widget_purple_light",
          true,
        ),
        "tnk_widget_card_bg.xml": TNK_WIDGET_CARD_BG_XML,
        "tnk_widget_minimal_bg.xml": TNK_WIDGET_MINIMAL_BG_XML,
        "tnk_widget_immersive_card_bg.xml": TNK_WIDGET_IMMERSIVE_CARD_BG_XML,
        "tnk_widget_hero_placeholder_bg.xml":
          TNK_WIDGET_HERO_PLACEHOLDER_BG_XML,
        "tnk_widget_hero_scrim.xml": TNK_WIDGET_HERO_SCRIM_XML,
        "tnk_widget_brand_pill_bg.xml": TNK_WIDGET_BRAND_PILL_BG_XML,
        "tnk_widget_play_btn_bg.xml": TNK_WIDGET_PLAY_BTN_BG_XML,
        "tnk_widget_ctrl_ghost_bg.xml": TNK_WIDGET_CTRL_GHOST_BG_XML,
        "tnk_widget_ctrl_bg.xml": TNK_WIDGET_CTRL_BG_XML,
        "tnk_widget_mode_off_bg.xml": TNK_WIDGET_MODE_OFF_BG_XML,
        "tnk_widget_mode_on_bg.xml": TNK_WIDGET_MODE_ON_BG_XML,
        "tnk_widget_live_dot.xml": TNK_WIDGET_LIVE_DOT_XML,
        "tnk_widget_idle_dot.xml": TNK_WIDGET_IDLE_DOT_XML,
        "tnk_widget_empty_dot.xml": TNK_WIDGET_EMPTY_DOT_XML,
        "tnk_widget_progress.xml": TNK_WIDGET_PROGRESS_XML,
        "tnk_widget_tile_bg.xml": TNK_WIDGET_TILE_BG_XML,
        "tnk_widget_cover_placeholder.xml": TNK_WIDGET_COVER_PLACEHOLDER_XML,
        "tnk_widget_preview_artwork_first.xml":
          TNK_WIDGET_PREVIEW_ARTWORK_FIRST_XML,
        "tnk_widget_preview_immersive.xml": TNK_WIDGET_PREVIEW_IMMERSIVE_XML,
        "tnk_widget_preview_minimal.xml": TNK_WIDGET_PREVIEW_MINIMAL_XML,
      };
      pruneUnlistedWidgetFiles(
        path.join(resDir, "drawable"),
        /^(ic_widget_|ic_tnk_widget_|tnk_widget_|widget_)/i,
        new Set(Object.keys(drawables)),
      );
      for (const [name, xml] of Object.entries(drawables)) {
        writeTextFile(path.join(resDir, "drawable", name), xml);
      }

      const layouts = {
        "widget_tnk_artwork_first.xml": LAYOUT_ARTWORK_FIRST_XML,
        "widget_tnk_immersive.xml": LAYOUT_IMMERSIVE_XML,
        "widget_tnk_minimal.xml": LAYOUT_MINIMAL_XML,
      };
      for (const [name, xml] of Object.entries(layouts)) {
        writeTextFile(path.join(resDir, "layout", name), xml);
      }

      const kotlinFiles = {
        "WidgetState.kt": WIDGET_STATE_KT,
        "TnkWidgetRenderer.kt": TNK_WIDGET_RENDERER_KT,
        "BaseTnkWidgetProvider.kt": BASE_WIDGET_PROVIDER_KT,
        "TnkArtworkFirstWidgetProvider.kt": makeProviderSubclassKt(
          "TnkArtworkFirstWidgetProvider",
          "ARTWORK_FIRST",
        ),
        "TnkImmersiveWidgetProvider.kt": makeProviderSubclassKt(
          "TnkImmersiveWidgetProvider",
          "IMMERSIVE",
        ),
        "TnkMinimalWidgetProvider.kt": makeProviderSubclassKt(
          "TnkMinimalWidgetProvider",
          "MINIMAL",
        ),
        "WidgetActionReceiver.kt": WIDGET_ACTION_RECEIVER_KT,
        "TnkWidgetModule.kt": TNK_WIDGET_MODULE_KT,
        "TnkWidgetPackage.kt": TNK_WIDGET_PACKAGE_KT,
      };
      for (const [name, source] of Object.entries(kotlinFiles)) {
        writeTextFile(path.join(widgetPkgDir, name), forPackage(source, pkg));
      }

      return cfg;
    },
  ]);

function isAppWidgetOrManagedReceiver(receiver) {
  const name = receiver?.$?.["android:name"] || "";
  if (
    name === ".widget.WidgetActionReceiver" ||
    /\.widget\./.test(name) ||
    LEGACY_RECEIVER_SUFFIXES.some(
      (suffix) => name === suffix || name.endsWith(suffix),
    ) ||
    /(NowPlayingWidgetProvider|RecentPlaysWidgetProvider|TnkCompactWidgetProvider|TnkStandardWidgetProvider|TnkLargeWidgetProvider|TnkMinimalWidgetProvider|TnkArtworkFirstWidgetProvider|TnkImmersiveWidgetProvider|WavioWidget|WidgetActionReceiver)$/i.test(
      name,
    )
  ) {
    return true;
  }
  const hasAppWidgetMeta = (receiver?.["meta-data"] ?? []).some(
    (m) => m?.$?.["android:name"] === "android.appwidget.provider",
  );
  if (hasAppWidgetMeta) return true;

  const hasAppWidgetAction = (receiver?.["intent-filter"] ?? []).some((f) =>
    (f?.action ?? []).some(
      (a) =>
        a?.$?.["android:name"] === "android.appwidget.action.APPWIDGET_UPDATE",
    ),
  );
  return hasAppWidgetAction;
}

const withWidgetManifest = (config) =>
  withAndroidManifest(config, (cfg) => {
    const pkg = packageOf(cfg);
    const app = cfg.modResults.manifest.application?.[0];
    if (!app) return cfg;

    app.receiver = (app.receiver ?? []).filter(
      (receiver) => !isAppWidgetOrManagedReceiver(receiver),
    );

    for (const provider of PROVIDERS) {
      app.receiver.push({
        $: {
          "android:name": `.widget.${provider.className}`,
          "android:enabled": "true",
          "android:exported": "true",
          "android:label": provider.labelResource,
        },
        "intent-filter": [
          {
            action: [
              {
                $: {
                  "android:name": "android.appwidget.action.APPWIDGET_UPDATE",
                },
              },
            ],
          },
        ],
        "meta-data": [
          {
            $: {
              "android:name": "android.appwidget.provider",
              "android:resource": provider.infoResource,
            },
          },
        ],
      });
    }

    app.receiver.push({
      $: {
        "android:name": ".widget.WidgetActionReceiver",
        "android:enabled": "true",
        "android:exported": "false",
      },
      "intent-filter": [
        {
          action: [
            { $: { "android:name": `${pkg}.widget.PREV` } },
            { $: { "android:name": `${pkg}.widget.PLAY_PAUSE` } },
            { $: { "android:name": `${pkg}.widget.NEXT` } },
            { $: { "android:name": `${pkg}.widget.SHUFFLE` } },
            { $: { "android:name": `${pkg}.widget.REPEAT` } },
          ],
        },
      ],
    });

    return cfg;
  });

const withWidgetGradle = (config) =>
  withAppBuildGradle(config, (cfg) => {
    const glideDep = 'implementation("com.github.bumptech.glide:glide:4.16.0")';
    if (!cfg.modResults.contents.includes("com.github.bumptech.glide:glide")) {
      cfg.modResults.contents = cfg.modResults.contents.replace(
        /dependencies\s*\{/,
        `dependencies {\n    ${glideDep}`,
      );
    }
    return cfg;
  });

const withWidgetPackage = (config) =>
  withMainApplication(config, (cfg) => {
    const pkg = packageOf(cfg);
    let src = cfg.modResults.contents;

    src = src
      .replace(/^import\s+[\w.]+\.widget\.WavioWidgetPackage\r?\n/gm, "")
      .replace(/^\s*add\(WavioWidgetPackage\(\)\)\r?\n/gm, "")
      .replace(/^import\s+[\w.]+\.widget\.TnkWidgetPackage\r?\n/gm, "")
      .replace(/^\s*add\(TnkWidgetPackage\(\)\)\r?\n/gm, "");

    const importLine = `import ${pkg}.widget.TnkWidgetPackage`;
    src = src.replace(
      /^import com\.facebook\.react\.PackageList$/m,
      `import com.facebook.react.PackageList\n${importLine}`,
    );

    const addLine = "              add(TnkWidgetPackage())";
    src = src.replace(
      /(PackageList\(this\)\.packages\.apply\s*\{)/,
      `$1\n${addLine}`,
    );

    cfg.modResults.contents = src;
    return cfg;
  });

module.exports = function withWidgets(config) {
  let next = withWidgetFiles(config);
  next = withWidgetManifest(next);
  next = withWidgetGradle(next);
  next = withWidgetPackage(next);
  return next;
};
