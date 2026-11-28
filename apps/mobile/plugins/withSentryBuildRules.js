const { withBaseMod } = require("expo/config-plugins");

const SENTRY_OPTIONAL_UPLOAD_BLOCK = `
@groovy.transform.CompileStatic
static boolean isSentryAuthTokenConfigured(org.gradle.api.Project proj) {
    String envToken = System.getenv("SENTRY_AUTH_TOKEN");
    if (envToken != null && !envToken.trim().isEmpty()) {
        return true;
    }
    Object propVal = proj.findProperty("sentry.authToken");
    if (propVal == null) {
        propVal = proj.findProperty("SENTRY_AUTH_TOKEN");
    }
    if (propVal != null && !propVal.toString().trim().isEmpty()) {
        return true;
    }
    String sentryPropsPath = System.getenv("SENTRY_PROPERTIES");
    java.io.File sentryPropsFile = (sentryPropsPath != null && !sentryPropsPath.trim().isEmpty())
        ? new java.io.File(sentryPropsPath.trim())
        : new java.io.File(proj.getRootDir(), "sentry.properties");
    if (sentryPropsFile.exists()) {
        java.util.Properties props = new java.util.Properties();
        try {
            java.io.FileInputStream fis = new java.io.FileInputStream(sentryPropsFile);
            try {
                props.load(fis);
            } finally {
                fis.close();
            }
            String fileToken = props.getProperty("auth.token");
            if (fileToken != null && !fileToken.trim().isEmpty()) {
                return true;
            }
        } catch (Exception ignored) {
        }
    }
    java.io.File reactRootDir = proj.getRootDir().getParentFile();
    String dotenvPath = System.getenv("SENTRY_DOTENV_PATH");
    java.io.File dotenvFile = (dotenvPath != null && !dotenvPath.trim().isEmpty())
        ? new java.io.File(dotenvPath.trim())
        : (reactRootDir != null ? new java.io.File(reactRootDir, ".env.sentry-build-plugin") : null);
    if (dotenvFile != null && dotenvFile.exists()) {
        java.util.Properties dotenvProps = new java.util.Properties();
        try {
            java.io.FileInputStream fis = new java.io.FileInputStream(dotenvFile);
            try {
                dotenvProps.load(fis);
            } finally {
                fis.close();
            }
            String dotenvToken = dotenvProps.getProperty("SENTRY_AUTH_TOKEN");
            if (dotenvToken != null && !dotenvToken.trim().isEmpty()) {
                String trimmed = dotenvToken.trim();
                boolean quotedEmpty = trimmed == '""' || trimmed == "''";
                if (!quotedEmpty) {
                    return true;
                }
            }
        } catch (Exception ignored) {
        }
    }
    return false;
}

// Make Sentry source-map upload optional when no auth token is provided
project.ext.shouldSentryAutoUploadGeneral = { ->
    String disableEnv = System.getenv("SENTRY_DISABLE_AUTO_UPLOAD");
    if ("true".equalsIgnoreCase(disableEnv != null ? disableEnv.trim() : "") || (project.findProperty("sentry.disableAutoUpload") ?: project.findProperty("disableSentryAutoUpload") ?: "false").toBoolean()) {
        return false
    }
    return isSentryAuthTokenConfigured(project)
}
`;

function injectSentryOptionalUpload(contents) {
  if (contents.includes("isSentryAuthTokenConfigured")) {
    return contents;
  }
  const sentryApplyPattern = /(apply from:.*sentry\.gradle(?:\.kts)?.*)/;
  if (!sentryApplyPattern.test(contents)) {
    return contents;
  }
  return contents.replace(
    sentryApplyPattern,
    `$1\n${SENTRY_OPTIONAL_UPLOAD_BLOCK}`,
  );
}

function withSentryBuildRules(config) {
  // Run after inner appBuildGradle mods (such as @sentry/react-native/expo when
  // registered earlier in app.json) so sentry.gradle.kts is already injected.
  return withBaseMod(config, {
    platform: "android",
    mod: "appBuildGradle",
    isProvider: false,
    async action(cfg) {
      const nextMod = cfg.modRequest?.nextMod;
      const nextConfig = nextMod ? await nextMod(cfg) : cfg;
      if (nextConfig.modResults?.language === "groovy") {
        nextConfig.modResults.contents = injectSentryOptionalUpload(
          nextConfig.modResults.contents,
        );
      }
      return nextConfig;
    },
  });
}

module.exports = withSentryBuildRules;
module.exports.injectSentryOptionalUpload = injectSentryOptionalUpload;
module.exports.SENTRY_OPTIONAL_UPLOAD_BLOCK = SENTRY_OPTIONAL_UPLOAD_BLOCK;
