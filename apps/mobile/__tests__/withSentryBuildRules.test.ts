import fs from "node:fs";
import path from "node:path";
import { getPrebuildConfigAsync } from "@expo/prebuild-config";
import type { ExportedConfig } from "expo/config-plugins";

const withSentryBuildRules = require("@/plugins/withSentryBuildRules");

const BASE_BUILD_GRADLE = `apply plugin: "com.android.application"

android {
    namespace 'com.tnk.music'
}

dependencies {
    implementation("com.facebook.react:react-android")
}
`;

function buildModRequest(projectRoot: string) {
  return {
    platform: "android" as const,
    modName: "appBuildGradle",
    projectRoot,
    platformProjectRoot: path.join(projectRoot, "android"),
    introspect: true,
  };
}

describe("withSentryBuildRules", () => {
  const mobileRoot = path.resolve(__dirname, "..");

  it("injects shouldSentryAutoUploadGeneral after @sentry/react-native/expo in prebuild config", async () => {
    const { exp } = (await getPrebuildConfigAsync(mobileRoot, {
      platforms: ["android"],
    })) as { exp: ExportedConfig };

    const appBuildGradleMod = exp.mods?.android?.appBuildGradle;
    if (!appBuildGradleMod) {
      throw new Error("Expected android.appBuildGradle mod to be defined");
    }

    const result = await appBuildGradleMod({
      ...exp,
      modRequest: buildModRequest(mobileRoot),
      modResults: {
        path: path.join(mobileRoot, "android/app/build.gradle"),
        contents: BASE_BUILD_GRADLE,
        language: "groovy",
      },
    } as never);

    const contents = result.modResults.contents;
    const applyIdx = contents.indexOf('sentry.gradle.kts")');
    const guardIdx = contents.indexOf("isSentryAuthTokenConfigured");
    const overrideIdx = contents.indexOf(
      "project.ext.shouldSentryAutoUploadGeneral",
    );
    const sentryBlockIdx = contents.indexOf("sentry {");

    expect(applyIdx).toBeGreaterThan(-1);
    expect(guardIdx).toBeGreaterThan(applyIdx);
    expect(overrideIdx).toBeGreaterThan(guardIdx);
    expect(sentryBlockIdx).toBeGreaterThan(overrideIdx);
    expect(contents).toContain('System.getenv("SENTRY_AUTH_TOKEN")');
    expect(contents).toContain("SENTRY_DISABLE_AUTO_UPLOAD");
  });

  it("injects cleanly regardless of whether withSentryBuildRules runs before or after sentry.gradle.kts", async () => {
    const preSentryGradle = `apply plugin: "com.android.application"
apply from: new File(["node", "--print", "require('path').dirname(require.resolve('@sentry/react-native/package.json'))"].execute().text.trim(), "sentry.gradle.kts")

android {
    namespace 'com.tnk.music'
}
`;

    const configured = withSentryBuildRules({
      name: "TnK Music",
      slug: "tnk-music",
    });

    const appBuildGradleMod = configured.mods?.android?.appBuildGradle;
    if (!appBuildGradleMod) {
      throw new Error("Expected android.appBuildGradle mod to be defined");
    }

    const result = await appBuildGradleMod({
      ...configured,
      modRequest: buildModRequest(mobileRoot),
      modResults: {
        path: path.join(mobileRoot, "android/app/build.gradle"),
        contents: preSentryGradle,
        language: "groovy",
      },
    } as never);

    const once = result.modResults.contents;
    expect(once).toContain("isSentryAuthTokenConfigured");
    expect(withSentryBuildRules.injectSentryOptionalUpload(once)).toBe(once);
  });

  it("keeps runtime Sentry DSN reporting intact while configuring optional upload in app.json", () => {
    const appJson = JSON.parse(
      fs.readFileSync(path.join(mobileRoot, "app.json"), "utf8"),
    ) as { expo: { plugins: unknown[] } };
    const pluginNames = appJson.expo.plugins.map((p) =>
      Array.isArray(p) ? p[0] : p,
    );

    expect(pluginNames).toContain("@sentry/react-native/expo");
    expect(pluginNames).toContain("./plugins/withSentryBuildRules");

    const layoutSrc = fs.readFileSync(
      path.join(mobileRoot, "app/_layout.tsx"),
      "utf8",
    );
    expect(layoutSrc).toContain("sentryInit(");
    expect(layoutSrc).toContain("dsn:");
  });
});
