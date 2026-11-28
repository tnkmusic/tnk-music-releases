// App variants: dev / preview / beta / production builds installable side by side.
//
// Everything else still lives in app.json — this file only overlays the few
// identity fields that have to differ so Android treats the builds as separate
// apps. With APP_VARIANT unset (or "production") app.json is returned
// verbatim, so the release build keeps `com.tnk.music` and the name
// "TnK Music".
//
// APP_VARIANT is read at prebuild time (see the prebuild:* scripts in
// package.json and the `env` blocks in eas.json), because the identity it
// changes is baked into android/ and ios/, not into the JS bundle.
const VARIANTS = {
  development: {
    suffix: ".dev",
    name: "TnK Music Dev",
    scheme: "tnk-music-dev",
  },
  preview: {
    suffix: ".preview",
    name: "TnK Music Preview",
    scheme: "tnk-music-preview",
  },
  beta: {
    package: "com.tnk.music.beta",
    name: "TnK Music Beta",
    scheme: "tnk-music-beta",
    version: "0.5.0",
    versionCode: 2,
    bundleIdentifier: "com.tnk.music.beta",
  },
};

module.exports = ({ config }) => {
  const variant = VARIANTS[process.env.APP_VARIANT ?? ""];
  if (!variant) return config;

  const baseSchemes = Array.isArray(config.scheme)
    ? config.scheme
    : config.scheme
      ? [config.scheme]
      : ["tnk-music"];

  return {
    ...config,
    name: variant.name,
    version: variant.version ?? config.version,
    // The variant scheme goes first so `expo start` / the dev client address
    // this build unambiguously; "wavio" stays registered as a legacy fallback
    // so older widget and launcher-shortcut deep links still resolve.
    scheme: Array.from(new Set([variant.scheme, ...baseSchemes, "wavio"])),
    android: {
      ...config.android,
      package: variant.package ?? `${config.android.package}${variant.suffix}`,
      versionCode: variant.versionCode ?? config.android?.versionCode ?? 1,
    },
    ios: {
      ...config.ios,
      bundleIdentifier:
        variant.bundleIdentifier ??
        `${config.ios.bundleIdentifier}${variant.suffix}`,
    },
  };
};
