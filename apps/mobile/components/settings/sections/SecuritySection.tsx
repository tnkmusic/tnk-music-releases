import { type Href, useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import {
  SettingsActionRow,
  SettingsToggleRow,
} from "@/components/settings/SettingsRows";
import SettingsScreenScaffold from "@/components/settings/SettingsScreenScaffold";
import { VStack } from "@/components/ui/vstack";
import useApp from "@/stores/app";

export default function SecuritySection() {
  const { t } = useTranslation();
  const router = useRouter();
  const crashReportingEnabled = useApp((s) => s.crashReportingEnabled);
  const setCrashReportingEnabled = useApp((s) => s.setCrashReportingEnabled);

  return (
    <SettingsScreenScaffold title={t("app.settings.menu.security.title")}>
      <VStack className="gap-y-4">
        <SettingsActionRow
          label={t("app.settings.securitySettings.trustedCertificatesLabel")}
          description={t(
            "app.settings.securitySettings.trustedCertificatesDescription",
          )}
          actionLabel={t(
            "app.settings.securitySettings.trustedCertificatesAction",
          )}
          // Cast until expo-router regenerates typed routes for the new
          // screen on the next dev-server/prebuild run.
          onPress={() => router.navigate("/trusted-certificates" as Href)}
        />
        <SettingsToggleRow
          label="Anonymous Crash Reporting"
          description="Send anonymous error diagnostics to help improve stability. Passwords, tokens, server URLs, and listening history are strictly filtered and never sent."
          value={crashReportingEnabled}
          onToggle={setCrashReportingEnabled}
        />
      </VStack>
    </SettingsScreenScaffold>
  );
}
