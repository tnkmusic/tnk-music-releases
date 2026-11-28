import { type BottomSheetModal, BottomSheetView } from "@gorhom/bottom-sheet";
import Activity from "lucide-react-native/dist/esm/icons/activity.mjs";
import CircleAlert from "lucide-react-native/dist/esm/icons/circle-alert.mjs";
import CircleCheck from "lucide-react-native/dist/esm/icons/circle-check.mjs";
import Clock from "lucide-react-native/dist/esm/icons/clock.mjs";
import Globe from "lucide-react-native/dist/esm/icons/globe.mjs";
import RefreshCw from "lucide-react-native/dist/esm/icons/refresh-cw.mjs";
import Server from "lucide-react-native/dist/esm/icons/server.mjs";
import WifiOff from "lucide-react-native/dist/esm/icons/wifi-off.mjs";
import X from "lucide-react-native/dist/esm/icons/x.mjs";
import type React from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator } from "react-native";
import {
  CONNECTIVITY_COLORS,
  CONNECTIVITY_LABELS,
  DEFAULT_SERVER_URL,
  getLastConnectedTime,
  getLastLatencyMs,
  useServerConnectivity,
} from "@/components/auth/ServerStatusIndicator";
import CenteredBottomSheetModal from "@/components/CenteredBottomSheetModal";
import FadeOutScaleDown from "@/components/FadeOutScaleDown";
import { Box } from "@/components/ui/box";
import { HStack } from "@/components/ui/hstack";
import { Text } from "@/components/ui/text";
import { VStack } from "@/components/ui/vstack";
import { useAuthBase } from "@/stores/auth";
import { useServersBase } from "@/stores/servers";

export interface ServerConnectionDetailsSheetProps {
  sheetRef?: React.RefObject<BottomSheetModal | null>;
}

let activeServerDetailsSheetRef: React.RefObject<BottomSheetModal | null> | null =
  null;

export function openServerConnectionDetailsSheet() {
  activeServerDetailsSheetRef?.current?.present();
}

export function closeServerConnectionDetailsSheet() {
  activeServerDetailsSheetRef?.current?.dismiss();
}

function formatTimestamp(date: Date | null): string {
  if (!date) return "Never";
  const now = Date.now();
  const diffSec = Math.floor((now - date.getTime()) / 1000);
  if (diffSec < 10) return "Just now";
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

export default function ServerConnectionDetailsSheet({
  sheetRef: propSheetRef,
}: ServerConnectionDetailsSheetProps = {}) {
  const localSheetRef = useRef<BottomSheetModal>(null);
  const sheetRef = propSheetRef ?? localSheetRef;

  useEffect(() => {
    activeServerDetailsSheetRef = sheetRef;
    return () => {
      if (activeServerDetailsSheetRef === sheetRef) {
        activeServerDetailsSheetRef = null;
      }
    };
  }, [sheetRef]);
  const activeUrl = useAuthBase((s) => s.url);
  const serverType = useAuthBase((s) => s.serverType);
  const serverId = useAuthBase((s) => s.serverId);
  const servers = useServersBase((s) => s.servers);

  const targetUrl = activeUrl || DEFAULT_SERVER_URL;
  const [status, refresh] = useServerConnectivity(targetUrl);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const matchedServer = useMemo(() => {
    return (
      servers.find((s) => s.id === serverId || s.url === targetUrl) ?? null
    );
  }, [servers, serverId, targetUrl]);

  const serverName = matchedServer?.name || "TnK Music Server";
  const displayHost = useMemo(() => {
    try {
      const parsed = new URL(targetUrl);
      return parsed.hostname + (parsed.port ? `:${parsed.port}` : "");
    } catch {
      return targetUrl;
    }
  }, [targetUrl]);

  const lastConnected = getLastConnectedTime();
  const lastLatency = getLastLatencyMs();

  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true);
    refresh();
    setTimeout(() => {
      setIsRefreshing(false);
    }, 1200);
  }, [refresh]);

  const statusColor = CONNECTIVITY_COLORS[status];

  return (
    <CenteredBottomSheetModal
      ref={sheetRef}
      enableDynamicSizing={true}
      enablePanDownToClose={true}
      backgroundStyle={{
        backgroundColor: "#13101E",
        borderTopLeftRadius: 28,
        borderTopRightRadius: 28,
        borderWidth: 1,
        borderColor: "rgba(167, 139, 250, 0.20)",
      }}
      handleIndicatorStyle={{
        backgroundColor: "#71717A",
        width: 44,
        height: 4,
        borderRadius: 2,
      }}
    >
      <BottomSheetView>
        <Box className="px-5 pt-2 pb-8">
          {/* Header */}
          <HStack className="items-center justify-between pb-3.5 border-b border-white/[0.08]">
            <HStack className="items-center gap-x-3">
              <Box className="w-10 h-10 rounded-full bg-white/10 items-center justify-center">
                <Server size={20} color="white" />
              </Box>
              <VStack>
                <Text className="text-white font-bold text-base">
                  Server Connection
                </Text>
                <Text className="text-white/50 text-xs">
                  Live diagnostics & health
                </Text>
              </VStack>
            </HStack>

            <FadeOutScaleDown
              testID="close-server-details-sheet"
              onPress={() => sheetRef.current?.dismiss()}
              className="w-8 h-8 rounded-full bg-white/10 items-center justify-center active:bg-white/20"
            >
              <X size={18} color="white" />
            </FadeOutScaleDown>
          </HStack>

          {/* Status Banner */}
          <Box
            className="mt-4 p-3.5 rounded-2xl border"
            style={{
              backgroundColor:
                status === "online"
                  ? "rgba(6, 78, 59, 0.4)"
                  : status === "server_offline"
                    ? "rgba(127, 29, 29, 0.4)"
                    : status === "no_internet"
                      ? "rgba(113, 63, 18, 0.4)"
                      : "rgba(39, 39, 42, 0.4)",
              borderColor:
                status === "online"
                  ? "rgba(34, 197, 94, 0.4)"
                  : status === "server_offline"
                    ? "rgba(239, 68, 68, 0.4)"
                    : status === "no_internet"
                      ? "rgba(234, 179, 8, 0.4)"
                      : "rgba(156, 163, 175, 0.4)",
            }}
          >
            <HStack className="items-center gap-x-3">
              <Box
                className="w-9 h-9 rounded-full items-center justify-center"
                style={{
                  backgroundColor: `${statusColor}20`,
                }}
              >
                {status === "online" && (
                  <CircleCheck size={20} color={statusColor} />
                )}
                {status === "server_offline" && (
                  <CircleAlert size={20} color={statusColor} />
                )}
                {status === "no_internet" && (
                  <WifiOff size={20} color={statusColor} />
                )}
                {status === "checking" && (
                  <RefreshCw size={20} color={statusColor} />
                )}
              </Box>

              <VStack className="flex-1">
                <Text
                  className="font-bold text-sm"
                  style={{ color: statusColor }}
                >
                  {CONNECTIVITY_LABELS[status]}
                </Text>
                <Text className="text-white/70 text-xs mt-0.5">
                  {status === "online" &&
                    "HTTP 200 OK • All streaming & metadata services operational"}
                  {status === "server_offline" &&
                    "Internet reachable, but server is not responding"}
                  {status === "no_internet" &&
                    "Device is offline. Cached & downloaded music available"}
                  {status === "checking" &&
                    "Testing server latency and connectivity..."}
                </Text>
              </VStack>
            </HStack>
          </Box>

          {/* Details Section */}
          <VStack className="mt-4 p-3.5 rounded-2xl bg-white/[0.04] border border-white/[0.06] gap-y-3">
            {/* Server Name */}
            <HStack className="items-center justify-between">
              <HStack className="items-center gap-x-2">
                <Server size={14} color="#A1A1AA" />
                <Text className="text-white/60 text-xs font-medium">
                  Server
                </Text>
              </HStack>
              <Text
                className="text-white text-xs font-semibold max-w-[200px]"
                numberOfLines={1}
              >
                {serverName}
              </Text>
            </HStack>

            {/* Host URL */}
            <HStack className="items-center justify-between">
              <HStack className="items-center gap-x-2">
                <Globe size={14} color="#A1A1AA" />
                <Text className="text-white/60 text-xs font-medium">Host</Text>
              </HStack>
              <Text
                className="text-white text-xs font-semibold max-w-[200px]"
                numberOfLines={1}
              >
                {displayHost}
              </Text>
            </HStack>

            {/* Backend Type */}
            <HStack className="items-center justify-between">
              <HStack className="items-center gap-x-2">
                <Activity size={14} color="#A1A1AA" />
                <Text className="text-white/60 text-xs font-medium">Type</Text>
              </HStack>
              <Box className="px-2 py-0.5 rounded-full bg-purple-900/40 border border-purple-500/40">
                <Text className="text-[10px] font-bold text-purple-200 uppercase tracking-wider">
                  {(serverType || "Navidrome").toUpperCase()}
                </Text>
              </Box>
            </HStack>

            {/* Latency / Ping */}
            <HStack className="items-center justify-between">
              <HStack className="items-center gap-x-2">
                <Activity size={14} color="#A1A1AA" />
                <Text className="text-white/60 text-xs font-medium">
                  Latency
                </Text>
              </HStack>
              <Text className="text-white text-xs font-semibold">
                {lastLatency !== null ? `${lastLatency} ms` : "—"}
              </Text>
            </HStack>

            {/* Last Connected */}
            <HStack className="items-center justify-between">
              <HStack className="items-center gap-x-2">
                <Clock size={14} color="#A1A1AA" />
                <Text className="text-white/60 text-xs font-medium">
                  Last Connected
                </Text>
              </HStack>
              <Text className="text-white text-xs font-semibold">
                {formatTimestamp(lastConnected)}
              </Text>
            </HStack>
          </VStack>

          {/* Test Connection Button */}
          <FadeOutScaleDown
            testID="server-details-refresh-button"
            onPress={handleRefresh}
            className="mt-4 py-3 rounded-xl bg-white/10 active:bg-white/20 items-center justify-center flex-row gap-x-2"
          >
            {isRefreshing ? (
              <ActivityIndicator size="small" color="white" />
            ) : (
              <RefreshCw size={16} color="white" />
            )}
            <Text className="text-white font-semibold text-xs">
              {isRefreshing ? "Testing Connection..." : "Test Connection"}
            </Text>
          </FadeOutScaleDown>
        </Box>
      </BottomSheetView>
    </CenteredBottomSheetModal>
  );
}
