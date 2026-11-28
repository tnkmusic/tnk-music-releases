import Check from "lucide-react-native/dist/esm/icons/check.mjs";
import Download from "lucide-react-native/dist/esm/icons/download.mjs";
import TriangleAlert from "lucide-react-native/dist/esm/icons/triangle-alert.mjs";
import X from "lucide-react-native/dist/esm/icons/x.mjs";
import { memo } from "react";
import FadeOutScaleDown from "@/components/FadeOutScaleDown";
import { Box } from "@/components/ui/box";
import { HStack } from "@/components/ui/hstack";
import { Text } from "@/components/ui/text";
import { VStack } from "@/components/ui/vstack";
import { niceBytes } from "@/utils/fileSize";

export interface DownloadToastProps {
  type: "downloading" | "complete" | "failed";
  title?: string;
  trackTitle?: string;
  subtitle?: string;
  percent?: number;
  downloadedBytes?: number;
  totalBytes?: number;
  onRetry?: () => void;
  onDismiss?: () => void;
}

function DownloadToastComponent({
  type,
  title,
  trackTitle,
  subtitle,
  percent = 0,
  downloadedBytes,
  totalBytes,
  onRetry,
  onDismiss,
}: DownloadToastProps) {
  return (
    <Box className="w-[92%] max-w-[420px] self-center my-2 p-3.5 rounded-2xl bg-[#14101E] border border-white/[0.08] shadow-2xl">
      <HStack className="items-center justify-between">
        <HStack className="items-center flex-1 min-w-0 mr-3">
          {type === "downloading" ? (
            <Box className="w-10 h-10 rounded-full bg-[#8B5CF6]/20 border border-[#8B5CF6]/40 items-center justify-center mr-3">
              <Download size={18} color="#8B5CF6" />
            </Box>
          ) : type === "complete" ? (
            <Box className="w-10 h-10 rounded-full bg-[#8B5CF6]/20 border border-[#8B5CF6]/40 items-center justify-center mr-3">
              <Check size={18} color="#8B5CF6" strokeWidth={3} />
            </Box>
          ) : (
            <Box className="w-10 h-10 rounded-full bg-[#EF4444]/20 border border-[#EF4444]/40 items-center justify-center mr-3">
              <TriangleAlert size={18} color="#EF4444" />
            </Box>
          )}

          <VStack className="flex-1 min-w-0">
            <Text
              className="text-white font-bold text-sm leading-tight"
              numberOfLines={1}
            >
              {title ||
                (type === "downloading"
                  ? "Downloading..."
                  : type === "complete"
                    ? "Download complete"
                    : "Download failed")}
            </Text>
            <Text
              className="text-zinc-300 text-xs mt-0.5 leading-tight"
              numberOfLines={1}
            >
              {trackTitle ||
                subtitle ||
                (type === "complete"
                  ? "Track is available offline"
                  : type === "failed"
                    ? "Check your connection and try again"
                    : "")}
            </Text>
            {type === "downloading" && totalBytes ? (
              <Text
                className="text-zinc-400 text-xs mt-0.5 leading-tight"
                numberOfLines={1}
              >
                {percent}% •{" "}
                {niceBytes(
                  downloadedBytes ?? Math.round((totalBytes * percent) / 100),
                )}{" "}
                / {niceBytes(totalBytes)}
              </Text>
            ) : null}
          </VStack>
        </HStack>

        <HStack className="items-center gap-x-2">
          {type === "failed" && onRetry ? (
            <FadeOutScaleDown
              onPress={onRetry}
              className="px-3 py-1 rounded-full bg-[#8B5CF6] active:bg-[#7C3AED]"
            >
              <Text className="text-white font-semibold text-xs">Retry</Text>
            </FadeOutScaleDown>
          ) : null}
          {onDismiss ? (
            <FadeOutScaleDown onPress={onDismiss} className="p-1">
              <X size={16} color="#9CA3AF" />
            </FadeOutScaleDown>
          ) : null}
        </HStack>
      </HStack>

      {type === "downloading" && (
        <Box className="w-full h-1 bg-white/10 rounded-full overflow-hidden mt-2.5">
          <Box
            className="h-full bg-[#8B5CF6] rounded-full"
            style={{ width: `${Math.max(0, Math.min(100, percent))}%` }}
          />
        </Box>
      )}
    </Box>
  );
}

export default memo(DownloadToastComponent);
