import * as Application from "expo-application";
import CircleAlert from "lucide-react-native/dist/esm/icons/circle-alert.mjs";
import CircleCheck from "lucide-react-native/dist/esm/icons/circle-check.mjs";
import Download from "lucide-react-native/dist/esm/icons/download.mjs";
import Package from "lucide-react-native/dist/esm/icons/package.mjs";
import RefreshCw from "lucide-react-native/dist/esm/icons/refresh-cw.mjs";
import Server from "lucide-react-native/dist/esm/icons/server.mjs";
import ShieldCheck from "lucide-react-native/dist/esm/icons/shield-check.mjs";
import Sparkles from "lucide-react-native/dist/esm/icons/sparkles.mjs";
import TriangleAlert from "lucide-react-native/dist/esm/icons/triangle-alert.mjs";
import WifiOff from "lucide-react-native/dist/esm/icons/wifi-off.mjs";
import { type ReactNode, useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import FadeOutScaleDown from "@/components/FadeOutScaleDown";
import SettingsScreenScaffold from "@/components/settings/SettingsScreenScaffold";
import { Badge, BadgeText } from "@/components/ui/badge";
import { Box } from "@/components/ui/box";
import { Heading } from "@/components/ui/heading";
import { HStack } from "@/components/ui/hstack";
import { Switch } from "@/components/ui/switch";
import { Text } from "@/components/ui/text";
import { VStack } from "@/components/ui/vstack";
import UpdateAvailableDialog from "@/components/update/UpdateAvailableDialog";
import UpdateProgressPanel, {
  TNK_UPDATE_PALETTE,
} from "@/components/update/UpdateProgressPanel";
import { type UpdateServerStatus, useAppUpdate } from "@/hooks/useAppUpdate";
import { useSettingsToast } from "@/hooks/useSettingsToast";
import useApp from "@/stores/app";
import { formatDistanceToNow } from "@/utils/date";
import { cn } from "@/utils/tailwind";

function MetaRow({
  label,
  value,
  showDivider = true,
}: {
  label: string;
  value: string;
  showDivider?: boolean;
}) {
  return (
    <Box>
      <HStack className="items-center justify-between py-2.5 gap-x-4">
        <Text className="text-zinc-400 text-xs">{label}</Text>
        <Text className="text-white text-xs font-medium text-right flex-1">
          {value}
        </Text>
      </HStack>
      {showDivider && <Box className="h-[1px] bg-white/[0.06]" />}
    </Box>
  );
}

function getServerStatusBadgeStyle(status: UpdateServerStatus): {
  action: "success" | "warning" | "muted" | "info";
  containerClass: string;
  textClass: string;
  dotColor: string;
} {
  switch (status) {
    case "online":
      return {
        action: "info",
        containerClass: "bg-[#5425D8]/25 border border-[#853BFA]/55",
        textClass: "text-white",
        dotColor: TNK_UPDATE_PALETTE.violet,
      };
    case "checking":
      return {
        action: "info",
        containerClass: "bg-[#5425D8]/15 border border-[#853BFA]/40",
        textClass: "text-zinc-100",
        dotColor: TNK_UPDATE_PALETTE.violet,
      };
    case "unavailable":
    case "offline":
      return {
        action: "warning",
        containerClass: "bg-[#FF665A]/15 border border-[#FF665A]/45",
        textClass: "text-[#FF665A]",
        dotColor: TNK_UPDATE_PALETTE.coral,
      };
    default:
      return {
        action: "muted",
        containerClass: "bg-white/[0.06] border border-white/[0.12]",
        textClass: "text-zinc-300",
        dotColor: "#71717A",
      };
  }
}

function StatusCard({
  tone,
  icon,
  title,
  message,
  actionLabel,
  onAction,
}: {
  tone: "success" | "danger";
  icon: ReactNode;
  title: string;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const isDanger = tone === "danger";
  return (
    <Box
      className={cn(
        "rounded-2xl border p-4",
        isDanger
          ? "bg-[#FF665A]/10 border-[#FF665A]/40"
          : "bg-[#5425D8]/15 border-[#853BFA]/45",
      )}
    >
      <HStack className="items-start gap-x-3">
        <Box
          className={cn(
            "w-9 h-9 rounded-xl items-center justify-center border",
            isDanger
              ? "bg-[#FF665A]/15 border-[#FF665A]/45"
              : "bg-[#5425D8]/25 border-[#853BFA]/50",
          )}
        >
          {icon}
        </Box>
        <VStack className="flex-1 gap-y-1">
          <Text
            className={cn(
              "text-sm font-bold",
              isDanger ? "text-[#FF665A]" : "text-white",
            )}
          >
            {title}
          </Text>
          <Text className="text-zinc-300 text-xs leading-5">{message}</Text>
          {actionLabel && onAction ? (
            <FadeOutScaleDown
              onPress={onAction}
              className={cn(
                "self-start mt-2 px-4 py-1.5 rounded-full border",
                isDanger
                  ? "bg-[#09090B] border-[#FF665A]/50"
                  : "bg-[#5425D8] border-[#853BFA]",
              )}
            >
              <Text className="text-white text-xs font-semibold">
                {actionLabel}
              </Text>
            </FadeOutScaleDown>
          ) : null}
        </VStack>
      </HStack>
    </Box>
  );
}

export default function UpdatesSection() {
  const { t } = useTranslation();
  const { showSuccessToast, showErrorToast } = useSettingsToast();
  const autoUpdateCheckEnabled = useApp((s) => s.autoUpdateCheckEnabled);
  const setAutoUpdateCheckEnabled = useApp((s) => s.setAutoUpdateCheckEnabled);
  const {
    status,
    update,
    progress,
    errorCode,
    serverStatus,
    lastCheckedAt,
    isOffline,
    check,
    refreshServerStatus,
    startDownload,
    cancelDownload,
    dismiss,
    reset,
    isStore,
    supported,
  } = useAppUpdate();

  const lastAnnouncedStatusRef = useRef(status);

  useEffect(() => {
    void refreshServerStatus();
  }, [refreshServerStatus]);

  useEffect(() => {
    if (status === lastAnnouncedStatusRef.current) return;
    lastAnnouncedStatusRef.current = status;

    if (status === "upToDate") {
      showSuccessToast(t("app.settings.updatesSettings.upToDate"));
    } else if (status === "checkFailed") {
      showErrorToast(t("app.settings.updatesSettings.checkFailed"));
    }
  }, [status, showSuccessToast, showErrorToast, t]);

  const isChecking = status === "checking";
  const isDownloading = status === "downloading";
  const isInstalling = status === "installing";
  const isBusy = isChecking || isDownloading || isInstalling;

  const versionLabel = Application.nativeApplicationVersion ?? "—";
  const versionCodeLabel = Application.nativeBuildVersion ?? "—";
  const channelLabel = isStore
    ? t("app.settings.updatesSettings.channelStore")
    : t("app.settings.updatesSettings.channelStable");
  const lastCheckedLabel =
    lastCheckedAt != null
      ? t("app.settings.updatesSettings.lastCheckedAgo", {
          time: formatDistanceToNow(new Date(lastCheckedAt)),
        })
      : t("app.settings.updatesSettings.lastCheckedNever");

  const badgeStyle = getServerStatusBadgeStyle(serverStatus);
  const serverStatusText = t(
    `app.settings.updatesSettings.serverStatuses.${serverStatus}`,
  );

  const renderStatusCard = () => {
    if (isDownloading) {
      return (
        <UpdateProgressPanel
          progress={progress}
          totalBytes={update?.asset?.size ?? 0}
          verificationState={progress >= 1 ? "verifying" : "pending"}
          onCancel={cancelDownload}
        />
      );
    }

    if (isInstalling) {
      return (
        <StatusCard
          tone="success"
          icon={<ShieldCheck size={18} color={TNK_UPDATE_PALETTE.violet} />}
          title={t("app.update.installing")}
          message={t("app.update.installerHint")}
        />
      );
    }

    if (!supported) {
      return (
        <StatusCard
          tone="danger"
          icon={<CircleAlert size={18} color={TNK_UPDATE_PALETTE.coral} />}
          title={t("app.settings.updatesSettings.unsupportedTitle", {
            defaultValue: "Unsupported build",
          })}
          message={t("app.settings.updatesSettings.unsupportedNotice")}
        />
      );
    }

    if (isOffline) {
      return (
        <StatusCard
          tone="danger"
          icon={<WifiOff size={18} color={TNK_UPDATE_PALETTE.coral} />}
          title={t("app.settings.updatesSettings.offlineTitle", {
            defaultValue: "No connection",
          })}
          message={t("app.settings.updatesSettings.offlineNotice")}
        />
      );
    }

    if (status === "available" && update) {
      return (
        <StatusCard
          tone="success"
          icon={<Download size={18} color={TNK_UPDATE_PALETTE.violet} />}
          title={t("app.update.title", { version: update.version })}
          message={t("app.update.description")}
          actionLabel={t("app.update.update")}
          onAction={startDownload}
        />
      );
    }

    if (status === "upToDate") {
      return (
        <StatusCard
          tone="success"
          icon={<CircleCheck size={18} color={TNK_UPDATE_PALETTE.violet} />}
          title={t("app.settings.updatesSettings.upToDateTitle", {
            defaultValue: "Up to date",
          })}
          message={t("app.settings.updatesSettings.upToDate")}
        />
      );
    }

    if (status === "installed") {
      return (
        <StatusCard
          tone="success"
          icon={<ShieldCheck size={18} color={TNK_UPDATE_PALETTE.violet} />}
          title={t("app.settings.updatesSettings.installedTitle", {
            defaultValue: "Installer opened",
          })}
          message={t("app.settings.updatesSettings.installedNotice")}
        />
      );
    }

    if (status === "checkFailed") {
      return (
        <StatusCard
          tone="danger"
          icon={<CircleAlert size={18} color={TNK_UPDATE_PALETTE.coral} />}
          title={t("app.settings.updatesSettings.checkFailedTitle", {
            defaultValue: "Update check failed",
          })}
          message={t("app.settings.updatesSettings.checkFailed")}
          actionLabel={t("app.update.retry")}
          onAction={() => {
            void check();
          }}
        />
      );
    }

    if (status === "installCanceled") {
      return (
        <StatusCard
          tone="danger"
          icon={<TriangleAlert size={18} color={TNK_UPDATE_PALETTE.coral} />}
          title={t("app.settings.updatesSettings.installCanceledTitle", {
            defaultValue: "Installation canceled",
          })}
          message={t("app.settings.updatesSettings.installCanceledNotice")}
          actionLabel={update ? t("app.update.retry") : undefined}
          onAction={update ? startDownload : undefined}
        />
      );
    }

    if (status === "error") {
      return (
        <StatusCard
          tone="danger"
          icon={<CircleAlert size={18} color={TNK_UPDATE_PALETTE.coral} />}
          title={t("app.settings.updatesSettings.errorTitle", {
            defaultValue: "Update failed",
          })}
          message={t("app.update.errorDescription")}
          actionLabel={update ? t("app.update.retry") : undefined}
          onAction={update ? startDownload : undefined}
        />
      );
    }

    return null;
  };

  const statusCard = renderStatusCard();

  return (
    <SettingsScreenScaffold
      title={t("app.settings.menu.updates.title")}
      overlays={
        <UpdateAvailableDialog
          status={status}
          update={update}
          progress={progress}
          errorCode={errorCode}
          onUpdate={startDownload}
          onCancel={cancelDownload}
          onDismiss={dismiss}
          onDone={reset}
        />
      }
    >
      <VStack className="gap-y-4">
        {/* Version & Server Connection Card */}
        <Box className="bg-[#141318] border border-white/[0.08] rounded-2xl overflow-hidden">
          <HStack className="items-center justify-between p-4 gap-x-3">
            <HStack className="items-center gap-x-3 flex-1">
              <Box className="w-11 h-11 rounded-2xl bg-[#5425D8]/25 border border-[#853BFA]/50 items-center justify-center">
                <Package size={20} color={TNK_UPDATE_PALETTE.violet} />
              </Box>
              <VStack className="flex-1">
                <Text className="text-zinc-400 text-xs font-medium">
                  {t("app.settings.updatesSettings.currentVersionLabel")}
                </Text>
                <HStack className="items-baseline gap-x-1 mt-0.5">
                  <Text className="text-[#853BFA] text-base font-bold">v</Text>
                  <Text className="text-white text-2xl font-bold tracking-tight">
                    {versionLabel}
                  </Text>
                </HStack>
              </VStack>
            </HStack>

            <VStack className="items-end bg-[#09090B] border border-white/[0.08] rounded-xl px-3 py-1.5">
              <Text className="text-zinc-500 text-[10px] font-semibold uppercase tracking-wider">
                {t("app.settings.updatesSettings.versionCodeLabel")}
              </Text>
              <Text className="text-white text-sm font-bold">
                {versionCodeLabel}
              </Text>
            </VStack>
          </HStack>

          <Box className="bg-[#09090B] border border-white/[0.06] rounded-xl mx-3 mb-3 px-3.5 py-1.5">
            <HStack className="items-center justify-between py-2.5 gap-x-3">
              <HStack className="items-center gap-x-2.5 flex-1">
                <Server size={16} color={TNK_UPDATE_PALETTE.violet} />
                <VStack className="flex-1">
                  <Text className="text-zinc-300 text-xs font-semibold">
                    {t("app.settings.updatesSettings.serverStatusLabel")}
                  </Text>
                  {!isStore && (
                    <Text className="text-zinc-500 text-[11px] mt-0.5">
                      updates.tnk21.com
                    </Text>
                  )}
                </VStack>
              </HStack>
              <Badge
                size="sm"
                variant="solid"
                action={badgeStyle.action}
                className={cn(
                  "rounded-full px-3 py-1 normal-case flex-row items-center gap-x-1.5",
                  badgeStyle.containerClass,
                )}
              >
                <Box
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: badgeStyle.dotColor }}
                />
                <BadgeText
                  className={cn(
                    "normal-case text-xs font-semibold",
                    badgeStyle.textClass,
                  )}
                >
                  {serverStatusText}
                </BadgeText>
              </Badge>
            </HStack>
            <Box className="h-[1px] bg-white/[0.06]" />
            <MetaRow
              label={t("app.settings.updatesSettings.channelLabel")}
              value={channelLabel}
            />
            <MetaRow
              label={t("app.settings.updatesSettings.lastCheckedLabel")}
              value={lastCheckedLabel}
              showDivider={false}
            />
          </Box>
        </Box>

        {statusCard}

        {/* Preferences & Manual Check Card */}
        <Box className="bg-[#141318] border border-white/[0.08] rounded-2xl overflow-hidden">
          <HStack
            className={cn(
              "items-center justify-between p-4 gap-x-4",
              !supported && "opacity-50",
            )}
          >
            <HStack className="items-start gap-x-3 flex-1">
              <Box className="w-9 h-9 rounded-xl bg-[#5425D8]/20 border border-[#853BFA]/35 items-center justify-center mt-0.5">
                <Sparkles size={16} color={TNK_UPDATE_PALETTE.violet} />
              </Box>
              <VStack className="flex-1 gap-y-1">
                <Heading className="text-white font-semibold text-sm">
                  {t("app.settings.updatesSettings.autoCheckLabel")}
                </Heading>
                <Text className="text-zinc-400 text-xs leading-4">
                  {t("app.settings.updatesSettings.autoCheckDescription")}
                </Text>
              </VStack>
            </HStack>
            <Switch
              testID="auto-update-switch"
              size="md"
              isDisabled={!supported}
              trackColor={{
                false: "#27272A",
                true: TNK_UPDATE_PALETTE.violet,
              }}
              thumbColor={TNK_UPDATE_PALETTE.white}
              ios_backgroundColor="#27272A"
              value={autoUpdateCheckEnabled}
              onToggle={(value) => setAutoUpdateCheckEnabled(value)}
            />
          </HStack>

          <Box className="h-[1px] bg-white/[0.06] mx-4" />

          <VStack
            className={cn(
              "p-4 gap-y-3.5",
              (!supported || isBusy) && "opacity-75",
            )}
          >
            <VStack className="gap-y-1">
              <Heading className="text-white font-semibold text-sm">
                {t("app.settings.updatesSettings.checkNowLabel")}
              </Heading>
              <Text className="text-zinc-400 text-xs leading-4">
                {t("app.settings.updatesSettings.checkNowDescription")}
              </Text>
            </VStack>

            <FadeOutScaleDown
              testID="check-updates-button"
              onPress={() => {
                void check();
              }}
              disabled={!supported || isBusy}
              disabledOpacity={0.6}
              className={cn(
                "items-center justify-center py-3 px-6 rounded-full border",
                !supported || isBusy
                  ? "bg-white/[0.08] border-white/[0.1]"
                  : "bg-[#5425D8] border-[#853BFA]",
              )}
            >
              <HStack className="items-center justify-center gap-x-2">
                <RefreshCw size={16} color={TNK_UPDATE_PALETTE.white} />
                <Text
                  numberOfLines={1}
                  className="text-white font-bold text-base"
                >
                  {isChecking
                    ? t("app.settings.updatesSettings.checking")
                    : t("app.settings.updatesSettings.checkNowAction")}
                </Text>
              </HStack>
            </FadeOutScaleDown>
          </VStack>
        </Box>
      </VStack>
    </SettingsScreenScaffold>
  );
}
