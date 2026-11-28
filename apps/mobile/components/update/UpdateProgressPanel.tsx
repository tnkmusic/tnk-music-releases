import CircleAlert from "lucide-react-native/dist/esm/icons/circle-alert.mjs";
import ShieldCheck from "lucide-react-native/dist/esm/icons/shield-check.mjs";
import { useTranslation } from "react-i18next";
import FadeOutScaleDown from "@/components/FadeOutScaleDown";
import { Box } from "@/components/ui/box";
import { HStack } from "@/components/ui/hstack";
import { Progress, ProgressFilledTrack } from "@/components/ui/progress";
import { Text } from "@/components/ui/text";
import { VStack } from "@/components/ui/vstack";
import { cn } from "@/utils/tailwind";

export const TNK_UPDATE_PALETTE = {
  indigo: "#5425D8",
  violet: "#853BFA",
  coral: "#FF665A",
  obsidian: "#09090B",
  surface: "#141318",
  white: "#FFFFFF",
} as const;

const BINARY_SIZE_UNITS = [
  "bytes",
  "KB",
  "MB",
  "GB",
  "TB",
  "PB",
  "EB",
  "ZB",
  "YB",
];

type TranslateFn = (key: string, opts?: Record<string, unknown>) => string;

export function formatUpdateBytes(bytes: number, t: TranslateFn): string {
  const safeBytes = Number.isFinite(bytes) && bytes > 0 ? bytes : 0;
  let unitIndex = 0;
  let value = safeBytes;

  while (value >= 1024 && unitIndex < BINARY_SIZE_UNITS.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }

  const decimals = unitIndex >= 2 ? 1 : unitIndex === 1 && value < 10 ? 1 : 0;
  const unit = t(`app.shared.fileSizes.${unitIndex}`, {
    defaultValue: BINARY_SIZE_UNITS[unitIndex],
  });
  return `${value.toFixed(decimals)} ${unit}`;
}

export default function UpdateProgressPanel({
  progress,
  totalBytes = 0,
  verificationState = "pending",
  onCancel,
  cancelLabel,
}: {
  progress: number;
  totalBytes?: number;
  verificationState?: "pending" | "verifying" | "verified" | "failed";
  onCancel?: () => void;
  cancelLabel?: string;
}) {
  const { t } = useTranslation();
  const clampedFraction = Math.max(0, Math.min(1, progress));
  const percent = Math.round(clampedFraction * 100);
  const effectiveVerification =
    verificationState === "pending" && clampedFraction >= 1
      ? "verifying"
      : verificationState;

  const hasKnownSize = Number.isFinite(totalBytes) && totalBytes > 0;
  const downloadedBytes = hasKnownSize
    ? Math.round(clampedFraction * totalBytes)
    : 0;
  const sizeLabel = hasKnownSize
    ? t("app.update.downloadedSize", {
        defaultValue: "{{downloaded}} / {{total}}",
        downloaded: formatUpdateBytes(downloadedBytes, t),
        total: formatUpdateBytes(totalBytes, t),
      })
    : t("app.update.downloadingPackage", {
        defaultValue: "Downloading release package…",
      });

  const verificationLabel =
    effectiveVerification === "failed"
      ? t("app.update.verificationFailedLabel", {
          defaultValue: "SHA-256 verification failed",
        })
      : effectiveVerification === "verified"
        ? t("app.update.verificationVerified", {
            defaultValue: "SHA-256 checksum verified",
          })
        : effectiveVerification === "verifying"
          ? t("app.update.verificationChecking", {
              defaultValue: "Verifying SHA-256 checksum…",
            })
          : t("app.update.verificationPending", {
              defaultValue: "SHA-256 verification queued",
            });

  const verificationBadge =
    effectiveVerification === "failed"
      ? t("app.update.statusFailedBadge", { defaultValue: "Failed" })
      : effectiveVerification === "verified"
        ? t("app.update.statusVerifiedBadge", { defaultValue: "Verified" })
        : effectiveVerification === "verifying"
          ? t("app.update.statusCheckingBadge", { defaultValue: "Verifying" })
          : t("app.update.statusPendingBadge", { defaultValue: "Pending" });

  return (
    <Box className="bg-[#141318] border border-white/[0.08] rounded-2xl p-4">
      <VStack className="gap-y-3">
        <HStack className="items-center justify-between gap-x-3">
          <Text className="text-white text-sm font-semibold flex-1">
            {t("app.update.downloading", {
              percent,
            })}
          </Text>
          <Box className="bg-[#5425D8]/25 border border-[#853BFA]/50 rounded-full px-2.5 py-0.5">
            <Text className="text-[#FFFFFF] text-xs font-bold">{percent}%</Text>
          </Box>
        </HStack>

        <Progress
          value={percent}
          className="bg-[#09090B] border border-white/[0.08] h-2.5 w-full rounded-full overflow-hidden"
        >
          <ProgressFilledTrack className="bg-[#853BFA] h-full rounded-full" />
        </Progress>

        <HStack className="items-center justify-between gap-x-3">
          <Text className="text-zinc-400 text-xs">
            {t("app.update.downloadedLabel", {
              defaultValue: "Package size",
            })}
          </Text>
          <Text className="text-white text-xs font-medium">{sizeLabel}</Text>
        </HStack>

        <Box className="h-[1px] bg-white/[0.06]" />

        <HStack className="items-center justify-between gap-x-2">
          <HStack className="items-center gap-x-2 flex-1">
            {effectiveVerification === "failed" ? (
              <CircleAlert size={15} color={TNK_UPDATE_PALETTE.coral} />
            ) : (
              <ShieldCheck
                size={15}
                color={
                  effectiveVerification === "verified" ||
                  effectiveVerification === "verifying"
                    ? TNK_UPDATE_PALETTE.violet
                    : "#A1A1AA"
                }
              />
            )}
            <Text
              className={cn(
                "text-xs flex-1",
                effectiveVerification === "failed"
                  ? "text-[#FF665A] font-medium"
                  : effectiveVerification === "verified" ||
                      effectiveVerification === "verifying"
                    ? "text-white font-medium"
                    : "text-zinc-400",
              )}
            >
              {verificationLabel}
            </Text>
          </HStack>
          <Box
            className={cn(
              "rounded-full px-2.5 py-0.5 border",
              effectiveVerification === "failed"
                ? "bg-[#FF665A]/15 border-[#FF665A]/45"
                : effectiveVerification === "verified" ||
                    effectiveVerification === "verifying"
                  ? "bg-[#5425D8]/25 border-[#853BFA]/50"
                  : "bg-[#09090B] border-white/[0.1]",
            )}
          >
            <Text
              className={cn(
                "text-[11px] font-semibold",
                effectiveVerification === "failed"
                  ? "text-[#FF665A]"
                  : effectiveVerification === "verified" ||
                      effectiveVerification === "verifying"
                    ? "text-white"
                    : "text-zinc-400",
              )}
            >
              {verificationBadge}
            </Text>
          </Box>
        </HStack>

        {onCancel ? (
          <FadeOutScaleDown
            onPress={onCancel}
            className="mt-1 items-center justify-center py-2.5 px-4 bg-[#09090B] border border-white/15 rounded-full"
          >
            <Text className="text-white text-sm font-semibold">
              {cancelLabel ?? t("app.update.cancel")}
            </Text>
          </FadeOutScaleDown>
        ) : null}
      </VStack>
    </Box>
  );
}
