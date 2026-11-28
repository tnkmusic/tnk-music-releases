import CircleAlert from "lucide-react-native/dist/esm/icons/circle-alert.mjs";
import CircleCheck from "lucide-react-native/dist/esm/icons/circle-check.mjs";
import Download from "lucide-react-native/dist/esm/icons/download.mjs";
import ExternalLink from "lucide-react-native/dist/esm/icons/external-link.mjs";
import ShieldCheck from "lucide-react-native/dist/esm/icons/shield-check.mjs";
import Sparkles from "lucide-react-native/dist/esm/icons/sparkles.mjs";
import TriangleAlert from "lucide-react-native/dist/esm/icons/triangle-alert.mjs";
import { useTranslation } from "react-i18next";
import { Linking } from "react-native";
import FadeOutScaleDown from "@/components/FadeOutScaleDown";
import {
  AlertDialog,
  AlertDialogBackdrop,
  AlertDialogBody,
  AlertDialogContent,
  AlertDialogFooter,
  AlertDialogHeader,
} from "@/components/ui/alert-dialog";
import { Box } from "@/components/ui/box";
import { Heading } from "@/components/ui/heading";
import { HStack } from "@/components/ui/hstack";
import { Text } from "@/components/ui/text";
import { VStack } from "@/components/ui/vstack";
import UpdateProgressPanel, {
  formatUpdateBytes,
  TNK_UPDATE_PALETTE,
} from "@/components/update/UpdateProgressPanel";
import type { UpdateStatus } from "@/hooks/useAppUpdate";
import type { GithubUpdate, UpdateErrorCode } from "@/services/appUpdate";
import { cn } from "@/utils/tailwind";

function getErrorDescriptionKey(errorCode: UpdateErrorCode | null): string {
  switch (errorCode) {
    case "incompleteDownload":
      return "app.update.incompleteDownloadDescription";
    case "missingChecksum":
      return "app.update.missingChecksumDescription";
    case "checksumMismatch":
      return "app.update.checksumMismatchDescription";
    default:
      return "app.update.errorDescription";
  }
}

function getHeaderBadge(
  status: UpdateStatus,
  t: (key: string, opts?: Record<string, unknown>) => string,
) {
  switch (status) {
    case "downloading":
      return {
        label: t("app.update.badges.downloading", {
          defaultValue: "Downloading",
        }),
        tone: "brand" as const,
        icon: <Download size={18} color={TNK_UPDATE_PALETTE.violet} />,
      };
    case "installing":
      return {
        label: t("app.update.badges.installing", {
          defaultValue: "Installing",
        }),
        tone: "brand" as const,
        icon: <ShieldCheck size={18} color={TNK_UPDATE_PALETTE.violet} />,
      };
    case "installed":
      return {
        label: t("app.update.badges.installed", {
          defaultValue: "Installer ready",
        }),
        tone: "brand" as const,
        icon: <CircleCheck size={18} color={TNK_UPDATE_PALETTE.violet} />,
      };
    case "installCanceled":
      return {
        label: t("app.update.badges.canceled", { defaultValue: "Canceled" }),
        tone: "danger" as const,
        icon: <TriangleAlert size={18} color={TNK_UPDATE_PALETTE.coral} />,
      };
    case "error":
      return {
        label: t("app.update.badges.failed", { defaultValue: "Failed" }),
        tone: "danger" as const,
        icon: <CircleAlert size={18} color={TNK_UPDATE_PALETTE.coral} />,
      };
    default:
      return {
        label: t("app.update.badges.available", {
          defaultValue: "Update available",
        }),
        tone: "brand" as const,
        icon: <Sparkles size={18} color={TNK_UPDATE_PALETTE.violet} />,
      };
  }
}

// Renders the direct-APK updater dialog across available, download progress,
// installer confirmation, cancellation, and error states.
export default function UpdateAvailableDialog({
  status,
  update,
  progress,
  errorCode = null,
  onUpdate,
  onCancel,
  onDismiss,
  onDone,
}: {
  status: UpdateStatus;
  update: GithubUpdate | null;
  progress: number;
  errorCode?: UpdateErrorCode | null;
  onUpdate: () => void;
  onCancel?: () => void;
  onDismiss: () => void;
  onDone?: () => void;
}) {
  const { t } = useTranslation();
  const isOpen =
    update != null &&
    (status === "available" ||
      status === "downloading" ||
      status === "installing" ||
      status === "installed" ||
      status === "installCanceled" ||
      status === "error");

  if (!update) return null;

  const isInstalling = status === "installing";
  const isDownloading = status === "downloading";
  const changelog = update.release.body?.trim();
  const canInstall = update.asset != null;
  const totalBytes = update.asset?.size ?? 0;
  const openReleasePage = () => Linking.openURL(update.release.html_url);
  const headerBadge = getHeaderBadge(status, t);

  const isVerificationError =
    errorCode === "checksumMismatch" || errorCode === "missingChecksum";

  const renderBody = () => {
    if (status === "error") {
      return (
        <VStack className="gap-y-3">
          <Box className="bg-[#FF665A]/10 border border-[#FF665A]/45 rounded-2xl p-4">
            <VStack className="gap-y-2">
              <HStack className="items-center gap-x-2">
                <CircleAlert size={18} color={TNK_UPDATE_PALETTE.coral} />
                <Text className="text-[#FF665A] text-sm font-bold flex-1">
                  {isVerificationError
                    ? t("app.update.verificationFailedTitle", {
                        defaultValue: "Verification failed",
                      })
                    : t("app.update.failedTitle", {
                        defaultValue: "Update failed",
                      })}
                </Text>
              </HStack>
              <Text className="text-zinc-200 text-sm leading-5">
                {t(getErrorDescriptionKey(errorCode))}
              </Text>
            </VStack>
          </Box>

          <FadeOutScaleDown
            onPress={openReleasePage}
            className="flex-row items-center gap-x-2 py-1"
          >
            <ExternalLink size={14} color={TNK_UPDATE_PALETTE.violet} />
            <Text className="text-[#853BFA] text-sm font-medium underline">
              {t("app.update.openBrowser")}
            </Text>
          </FadeOutScaleDown>
        </VStack>
      );
    }

    if (isDownloading) {
      return (
        <UpdateProgressPanel
          progress={progress}
          totalBytes={totalBytes}
          verificationState={progress >= 1 ? "verifying" : "pending"}
        />
      );
    }

    if (isInstalling) {
      return (
        <Box className="bg-[#141318] border border-[#853BFA]/45 rounded-2xl p-4">
          <VStack className="gap-y-2.5">
            <HStack className="items-center justify-between gap-x-2">
              <HStack className="items-center gap-x-2 flex-1">
                <ShieldCheck size={16} color={TNK_UPDATE_PALETTE.violet} />
                <Text className="text-white text-xs font-semibold">
                  {t("app.update.verificationVerified", {
                    defaultValue: "SHA-256 checksum verified",
                  })}
                </Text>
              </HStack>
              {totalBytes > 0 ? (
                <Text className="text-zinc-400 text-xs">
                  {formatUpdateBytes(totalBytes, t)}
                </Text>
              ) : null}
            </HStack>
            <Box className="h-[1px] bg-white/[0.06]" />
            <Text className="text-white text-sm font-semibold">
              {t("app.update.installing")}
            </Text>
            <Text className="text-zinc-400 text-xs leading-5">
              {t("app.update.installerHint")}
            </Text>
          </VStack>
        </Box>
      );
    }

    if (status === "installed") {
      return (
        <Box className="bg-[#5425D8]/15 border border-[#853BFA]/50 rounded-2xl p-4">
          <VStack className="gap-y-2.5">
            <HStack className="items-center gap-x-2">
              <CircleCheck size={18} color={TNK_UPDATE_PALETTE.violet} />
              <Text className="text-white text-sm font-bold flex-1">
                {t("app.update.installedTitle", {
                  defaultValue: "Ready to install update",
                })}
              </Text>
            </HStack>
            <Text className="text-zinc-200 text-sm leading-5">
              {t("app.update.installedDescription")}
            </Text>
          </VStack>
        </Box>
      );
    }

    if (status === "installCanceled") {
      return (
        <Box className="bg-[#FF665A]/10 border border-[#FF665A]/40 rounded-2xl p-4">
          <VStack className="gap-y-2">
            <HStack className="items-center gap-x-2">
              <TriangleAlert size={18} color={TNK_UPDATE_PALETTE.coral} />
              <Text className="text-[#FF665A] text-sm font-bold flex-1">
                {t("app.update.installCanceledTitle", {
                  defaultValue: "Installation canceled",
                })}
              </Text>
            </HStack>
            <Text className="text-zinc-200 text-sm leading-5">
              {t("app.update.installCanceledDescription")}
            </Text>
          </VStack>
        </Box>
      );
    }

    return (
      <VStack className="gap-y-3">
        <Text className="text-zinc-300 text-sm leading-5">
          {canInstall
            ? t("app.update.description")
            : t("app.update.unsupportedArch")}
        </Text>

        {changelog ? (
          <Box className="bg-[#141318] border border-white/[0.08] rounded-2xl p-3.5">
            <Text className="text-zinc-400 text-[11px] font-semibold uppercase tracking-wider mb-1.5">
              {t("app.update.whatsNew", { defaultValue: "Release notes" })}
            </Text>
            <Text className="text-zinc-200 text-xs leading-5" numberOfLines={8}>
              {changelog}
            </Text>
          </Box>
        ) : null}

        {canInstall ? (
          <HStack className="items-center justify-between gap-x-2 bg-[#141318] border border-white/[0.06] rounded-xl px-3 py-2.5">
            <HStack className="items-center gap-x-2 flex-1">
              <ShieldCheck size={15} color={TNK_UPDATE_PALETTE.violet} />
              <Text className="text-zinc-300 text-xs flex-1">
                {t("app.update.verifiedInstallNote", {
                  defaultValue: "SHA-256 checksum verified before installing",
                })}
              </Text>
            </HStack>
            {totalBytes > 0 ? (
              <Text className="text-zinc-400 text-xs font-medium">
                {formatUpdateBytes(totalBytes, t)}
              </Text>
            ) : null}
          </HStack>
        ) : null}

        <FadeOutScaleDown
          onPress={openReleasePage}
          className="flex-row items-center gap-x-1.5 py-0.5"
        >
          <ExternalLink size={14} color={TNK_UPDATE_PALETTE.violet} />
          <Text className="text-[#853BFA] text-sm font-medium underline">
            {t("app.update.viewFullRelease")}
          </Text>
        </FadeOutScaleDown>
      </VStack>
    );
  };

  const renderFooter = () => {
    if (isInstalling) return null;

    if (isDownloading) {
      return (
        <AlertDialogFooter className="items-center justify-center w-full">
          <FadeOutScaleDown
            onPress={onCancel ?? onDismiss}
            className="flex-1 items-center justify-center py-3 px-6 bg-[#141318] border border-white/20 rounded-full"
          >
            <Text className="text-white font-bold text-base">
              {t("app.update.cancel")}
            </Text>
          </FadeOutScaleDown>
        </AlertDialogFooter>
      );
    }

    if (status === "installed") {
      return (
        <AlertDialogFooter className="items-center justify-center w-full">
          <FadeOutScaleDown
            onPress={onDone ?? onDismiss}
            className="flex-1 items-center justify-center py-3 px-6 border border-[#853BFA] bg-[#5425D8] rounded-full"
          >
            <Text className="text-white font-bold text-base">
              {t("app.update.done")}
            </Text>
          </FadeOutScaleDown>
        </AlertDialogFooter>
      );
    }

    const showRetry = status === "error" || status === "installCanceled";

    return (
      <AlertDialogFooter className="items-center justify-between gap-x-3 w-full">
        <FadeOutScaleDown
          onPress={onDismiss}
          className="flex-1 items-center justify-center py-3 px-5 bg-[#141318] border border-white/15 rounded-full"
        >
          <Text className="text-white font-bold text-base">
            {t("app.update.later")}
          </Text>
        </FadeOutScaleDown>
        <FadeOutScaleDown
          onPress={canInstall ? onUpdate : openReleasePage}
          className="flex-1 items-center justify-center py-3 px-5 border border-[#853BFA] bg-[#5425D8] rounded-full"
        >
          <Text className="text-white font-bold text-base" numberOfLines={1}>
            {!canInstall
              ? t("app.update.openBrowser")
              : showRetry
                ? t("app.update.retry")
                : t("app.update.update")}
          </Text>
        </FadeOutScaleDown>
      </AlertDialogFooter>
    );
  };

  return (
    <AlertDialog
      isOpen={isOpen}
      onClose={
        isInstalling
          ? () => {}
          : isDownloading
            ? (onCancel ?? onDismiss)
            : onDismiss
      }
      size="md"
    >
      <AlertDialogBackdrop className="bg-black/75" />
      <AlertDialogContent className="bg-[#09090B] border border-[#5425D8]/55 rounded-3xl p-6">
        <AlertDialogHeader className="items-start">
          <VStack className="gap-y-2.5 flex-1">
            <HStack className="items-center gap-x-2.5">
              <Box
                className={cn(
                  "w-9 h-9 rounded-xl items-center justify-center border",
                  headerBadge.tone === "danger"
                    ? "bg-[#FF665A]/15 border-[#FF665A]/45"
                    : "bg-[#5425D8]/25 border-[#853BFA]/50",
                )}
              >
                {headerBadge.icon}
              </Box>
              <Box
                className={cn(
                  "px-2.5 py-0.5 rounded-full border",
                  headerBadge.tone === "danger"
                    ? "bg-[#FF665A]/15 border-[#FF665A]/45"
                    : "bg-[#5425D8]/20 border-[#853BFA]/45",
                )}
              >
                <Text
                  className={cn(
                    "text-[11px] font-semibold uppercase tracking-wider",
                    headerBadge.tone === "danger"
                      ? "text-[#FF665A]"
                      : "text-[#853BFA]",
                  )}
                >
                  {headerBadge.label}
                </Text>
              </Box>
            </HStack>

            <Heading className="text-white font-bold leading-snug" size="md">
              {t("app.update.title", { version: update.version })}
            </Heading>

            {update.asset ? (
              <Text className="text-zinc-500 text-xs" numberOfLines={1}>
                {update.asset.name}
              </Text>
            ) : null}
          </VStack>
        </AlertDialogHeader>
        <AlertDialogBody className="mt-4 mb-5">{renderBody()}</AlertDialogBody>
        {renderFooter()}
      </AlertDialogContent>
    </AlertDialog>
  );
}
