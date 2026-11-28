import NetInfo, { type NetInfoState } from "@react-native-community/netinfo";
import Database from "lucide-react-native/dist/esm/icons/database.mjs";
import Server from "lucide-react-native/dist/esm/icons/server.mjs";
import { useCallback, useEffect, useState } from "react";
import {
  AppState,
  type AppStateStatus,
  Platform,
  Pressable,
  type StyleProp,
  ToastAndroid,
  View,
  type ViewStyle,
} from "react-native";
import { Toast, ToastTitle, useToast } from "@/components/ui/toast";
import { useAuthBase } from "@/stores/auth";

export type ConnectivityState =
  | "online"
  | "server_offline"
  | "no_internet"
  | "checking";

export type ServerStatus = ConnectivityState;

export const DEFAULT_SERVER_URL = "https://music.tnk21.com";
export const HEALTH_CHECK_TIMEOUT_MS = 5000;
export const INTERNET_CHECK_TIMEOUT_MS = 4000;

export const CONNECTIVITY_COLORS: Record<ConnectivityState, string> = {
  online: "#22C55E",
  server_offline: "#EF4444",
  no_internet: "#EAB308",
  checking: "#9CA3AF",
};

export const CONNECTIVITY_LABELS: Record<ConnectivityState, string> = {
  online: "Server online",
  server_offline: "Server offline",
  no_internet: "No internet connection",
  checking: "Checking connection",
};

export const NEUTRAL_CHECK_URLS = [
  "https://www.cloudflare.com/cdn-cgi/trace",
  "https://captive.apple.com/hotspot-detect.html",
  "https://www.google.com/generate_204",
];

/**
 * Probes neutral public endpoints in parallel to confirm if the wider internet
 * is reachable when the target server cannot be contacted.
 */
export async function probeNeutralInternet(
  timeoutMs = INTERNET_CHECK_TIMEOUT_MS,
  signal?: AbortSignal,
): Promise<boolean> {
  return new Promise((resolve) => {
    const controller = new AbortController();
    const onParentAbort = () => {
      controller.abort();
      resolve(false);
    };
    if (signal) {
      if (signal.aborted) {
        resolve(false);
        return;
      }
      signal.addEventListener("abort", onParentAbort);
    }

    let settled = false;
    let remaining = NEUTRAL_CHECK_URLS.length;

    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        controller.abort();
        if (signal) signal.removeEventListener("abort", onParentAbort);
        resolve(false);
      }
    }, timeoutMs);

    const onFinish = (success: boolean) => {
      if (settled) return;
      if (success) {
        settled = true;
        clearTimeout(timer);
        controller.abort();
        if (signal) signal.removeEventListener("abort", onParentAbort);
        resolve(true);
      } else {
        remaining -= 1;
        if (remaining <= 0) {
          settled = true;
          clearTimeout(timer);
          if (signal) signal.removeEventListener("abort", onParentAbort);
          resolve(false);
        }
      }
    };

    for (const checkUrl of NEUTRAL_CHECK_URLS) {
      fetch(checkUrl, { method: "HEAD", signal: controller.signal })
        .then(() => onFinish(true))
        .catch(() => onFinish(false));
    }
  });
}

/**
 * Lightweight HTTP health check against Navidrome ping endpoint.
 *
 * Requirements:
 * - Fixed server URL: https://music.tnk21.com
 * - Ping endpoint: /rest/ping.view?v=1.16.1&c=TnK%20Music&f=json
 * - Short timeout (5 seconds).
 * - HTTP 200 with valid Subsonic/Navidrome payload ("subsonic-response") confirms Navidrome is running.
 * - HTTP 401/403/404, 5xx server errors, timeouts, or network exceptions return false.
 * - Never sends credentials.
 */
export async function checkNavidromeHealth(
  url = DEFAULT_SERVER_URL,
  timeoutMs = HEALTH_CHECK_TIMEOUT_MS,
  signal?: AbortSignal,
): Promise<boolean> {
  const controller = new AbortController();
  const onParentAbort = () => controller.abort();
  if (signal) {
    if (signal.aborted) return false;
    signal.addEventListener("abort", onParentAbort);
  }

  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const cleanUrl = url.replace(/\/+$/, "");
    const client = encodeURIComponent(
      process.env.EXPO_PUBLIC_CLIENT_NAME || "TnK Music",
    );
    const pingEndpoint = `${cleanUrl}/rest/ping.view?v=1.16.1&c=${client}&f=json`;
    const res = await fetch(pingEndpoint, {
      method: "GET",
      signal: controller.signal,
      headers: { Accept: "application/json" },
    });
    clearTimeout(timer);
    if (signal) signal.removeEventListener("abort", onParentAbort);

    if (res.status === 200) {
      try {
        const data = await res.json();
        return Boolean(
          data && (data["subsonic-response"] || data.subsonicResponse),
        );
      } catch {
        return false;
      }
    }
    return false;
  } catch {
    clearTimeout(timer);
    if (signal) signal.removeEventListener("abort", onParentAbort);
    return false;
  }
}

/**
 * Multi-backend server health check supporting Navidrome, OpenSubsonic, and Jellyfin.
 */
export async function checkServerHealth(
  url = DEFAULT_SERVER_URL,
  timeoutMs = HEALTH_CHECK_TIMEOUT_MS,
  signal?: AbortSignal,
): Promise<boolean> {
  const isNavidrome = await checkNavidromeHealth(url, timeoutMs, signal);
  if (isNavidrome) return true;

  if (signal?.aborted) return false;

  // Check Jellyfin public endpoint if not Subsonic
  try {
    const cleanUrl = url.replace(/\/+$/, "");
    const controller = new AbortController();
    const onParentAbort = () => controller.abort();
    if (signal) {
      if (signal.aborted) return false;
      signal.addEventListener("abort", onParentAbort);
    }
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const res = await fetch(`${cleanUrl}/System/Info/Public`, {
      method: "GET",
      signal: controller.signal,
      headers: { Accept: "application/json" },
    });
    clearTimeout(timer);
    if (signal) signal.removeEventListener("abort", onParentAbort);
    if (res.status === 200) {
      const data = await res.json();
      return Boolean(data && (data.Version || data.ServerName || data.Id));
    }
  } catch {
    // Not Jellyfin or unreachable
  }

  return false;
}

/**
 * Accurately determines connectivity across 4 states:
 * - online (#22C55E): Device has internet and Navidrome ping succeeds.
 * - server_offline (#EF4444): Device has internet, but Navidrome cannot be reached.
 * - no_internet (#EAB308): Device has no active connection or cannot reach the internet.
 * - checking (#9CA3AF): Status unknown or check in flight.
 */
export async function determineConnectivity(
  serverUrl = DEFAULT_SERVER_URL,
  timeoutMs = HEALTH_CHECK_TIMEOUT_MS,
  signal?: AbortSignal,
  getNetInfo: () => Promise<NetInfoState> = () => NetInfo.fetch(),
  probeInternet: (
    timeoutMs?: number,
    signal?: AbortSignal,
  ) => Promise<boolean> = probeNeutralInternet,
): Promise<ConnectivityState> {
  const startTime = Date.now();
  // 1. Check local network connectivity
  try {
    const netState = await getNetInfo();
    if (netState.isConnected === false) {
      lastCheckedAt = Date.now();
      return "no_internet";
    }
    if (netState.isInternetReachable === false) {
      lastCheckedAt = Date.now();
      return "no_internet";
    }
  } catch {
    // If NetInfo fetch errors, continue with probe
  }

  if (signal?.aborted) return "checking";

  // 2. Probe server health endpoint
  const serverOk = await checkServerHealth(serverUrl, timeoutMs, signal);
  lastCheckedAt = Date.now();
  if (serverOk) {
    lastLatencyMs = Date.now() - startTime;
    lastConnectedAt = Date.now();
    return "online";
  }

  if (signal?.aborted) return "checking";

  // 3. Server failed. Corroborate whether the wider internet is reachable
  // to distinguish SERVER OFFLINE from NO INTERNET.
  const internetOk = await probeInternet(INTERNET_CHECK_TIMEOUT_MS, signal);
  lastCheckedAt = Date.now();
  if (internetOk) {
    return "server_offline";
  }

  return "no_internet";
}

/* ========================================================================== */
/* SHARED CONNECTIVITY MONITOR (Singleton)                                    */
/* Prevents duplicate polling intervals, avoids duplicate HTTP requests,      */
/* and synchronizes status between Login, Home, and any other screen.         */
/* ========================================================================== */

let sharedStatus: ConnectivityState = "checking";
let inFlightPromise: Promise<ConnectivityState> | null = null;
let globalAbortController: AbortController | null = null;
let lastConnectedAt: number | null = null;
let lastCheckedAt: number | null = null;
let lastLatencyMs: number | null = null;

export function getLastConnectedTime(): Date | null {
  return lastConnectedAt ? new Date(lastConnectedAt) : null;
}

export function getLastCheckedTime(): Date | null {
  return lastCheckedAt ? new Date(lastCheckedAt) : null;
}

export function getLastLatencyMs(): number | null {
  return lastLatencyMs;
}
const listeners = new Set<(status: ConnectivityState) => void>();
let subscriberCount = 0;
let pollTimer: ReturnType<typeof setInterval> | null = null;
let appStateSubscription: { remove: () => void } | null = null;
let netInfoSubscription: (() => void) | null = null;
let authSubscription: (() => void) | null = null;

export function getSharedStatus(): ConnectivityState {
  return sharedStatus;
}

export function setSharedStatus(next: ConnectivityState) {
  if (sharedStatus === next) return;
  sharedStatus = next;
  for (const listener of listeners) {
    listener(next);
  }
}

function resolveTargetUrl(customUrl?: string): string {
  if (customUrl) return customUrl;
  try {
    const activeUrl = useAuthBase?.getState?.()?.url;
    if (activeUrl) return activeUrl;
  } catch {
    // Fallback if auth store is unavailable
  }
  return DEFAULT_SERVER_URL;
}

/**
 * Triggers a shared health check without duplicate overlapping requests.
 * Concurrent callers await the same in-flight promise.
 */
export function runSharedHealthCheck(
  customUrl?: string,
): Promise<ConnectivityState> {
  if (inFlightPromise) {
    return inFlightPromise;
  }

  if (globalAbortController) {
    globalAbortController.abort();
  }
  globalAbortController = new AbortController();

  const url = resolveTargetUrl(customUrl);

  inFlightPromise = (async () => {
    try {
      const nextStatus = await determineConnectivity(
        url,
        HEALTH_CHECK_TIMEOUT_MS,
        globalAbortController?.signal,
      );
      if (!globalAbortController?.signal.aborted) {
        setSharedStatus(nextStatus);
        return nextStatus;
      }
      return sharedStatus;
    } catch {
      if (!globalAbortController?.signal.aborted) {
        setSharedStatus("server_offline");
        return "server_offline";
      }
      return sharedStatus;
    } finally {
      inFlightPromise = null;
    }
  })();

  return inFlightPromise;
}

/**
 * React hook to observe and interact with the shared server connectivity state.
 */
export function useServerConnectivity(
  customUrl?: string,
  refreshIntervalMs = 30000,
): [ConnectivityState, () => void] {
  const [status, setStatus] = useState<ConnectivityState>(sharedStatus);

  useEffect(() => {
    listeners.add(setStatus);
    subscriberCount += 1;

    // Start single global poll & listeners when the first component mounts
    if (subscriberCount === 1) {
      void runSharedHealthCheck(customUrl);

      pollTimer = setInterval(() => {
        void runSharedHealthCheck(customUrl);
      }, refreshIntervalMs);

      netInfoSubscription = NetInfo.addEventListener((state) => {
        if (
          state.isConnected === false ||
          state.isInternetReachable === false
        ) {
          setSharedStatus("no_internet");
        } else {
          void runSharedHealthCheck(customUrl);
        }
      });

      appStateSubscription = AppState.addEventListener(
        "change",
        (nextState: AppStateStatus) => {
          if (nextState === "active") {
            void runSharedHealthCheck(customUrl);
          }
        },
      );

      try {
        authSubscription = useAuthBase?.subscribe?.((state, prevState) => {
          if (state.url !== prevState.url) {
            void runSharedHealthCheck();
          }
        });
      } catch {
        // Auth store subscription unavailable
      }
    } else {
      // For subsequent subscribers, re-check only if status is still checking
      if (sharedStatus === "checking") {
        void runSharedHealthCheck(customUrl);
      }
    }

    return () => {
      listeners.delete(setStatus);
      subscriberCount -= 1;

      // Tear down global timers and listeners when all components unmount
      if (subscriberCount <= 0) {
        subscriberCount = 0;
        if (pollTimer) {
          clearInterval(pollTimer);
          pollTimer = null;
        }
        if (netInfoSubscription) {
          netInfoSubscription();
          netInfoSubscription = null;
        }
        if (appStateSubscription) {
          appStateSubscription.remove();
          appStateSubscription = null;
        }
        if (authSubscription) {
          authSubscription();
          authSubscription = null;
        }
        if (globalAbortController) {
          globalAbortController.abort();
          globalAbortController = null;
        }
      }
    };
  }, [customUrl, refreshIntervalMs]);

  const refresh = useCallback(() => {
    void runSharedHealthCheck(customUrl);
  }, [customUrl]);

  return [status, refresh];
}

/**
 * Resets the shared connectivity singleton for test isolation.
 */
export function resetSharedConnectivityState(): void {
  sharedStatus = "checking";
  inFlightPromise = null;
  lastConnectedAt = null;
  lastCheckedAt = null;
  lastLatencyMs = null;
  if (pollTimer) {
    clearInterval(pollTimer);
    pollTimer = null;
  }
  if (netInfoSubscription) {
    netInfoSubscription();
    netInfoSubscription = null;
  }
  if (appStateSubscription) {
    appStateSubscription.remove();
    appStateSubscription = null;
  }
  if (authSubscription) {
    authSubscription();
    authSubscription = null;
  }
  if (globalAbortController) {
    globalAbortController.abort();
    globalAbortController = null;
  }
  listeners.clear();
  subscriberCount = 0;
}

/* ========================================================================== */
/* UI COMPONENT                                                               */
/* ========================================================================== */

export interface ServerStatusIndicatorProps {
  serverUrl?: string;
  refreshIntervalMs?: number;
  size?: number;
  color?: string;
  strokeWidth?: number;
  className?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  icon?: "database" | "server";
  dotBorderColor?: string;
  onPress?: () => void;
  disabled?: boolean;
}

export default function ServerStatusIndicator({
  serverUrl,
  refreshIntervalMs = 30000,
  size = 20,
  color = "white",
  strokeWidth = 1.8,
  className,
  style,
  testID = "server-status-indicator",
  icon = "database",
  dotBorderColor = "#08080B",
  onPress,
  disabled = false,
}: ServerStatusIndicatorProps) {
  const [status] = useServerConnectivity(serverUrl, refreshIntervalMs);
  const toast = useToast();

  const handlePress = useCallback(() => {
    if (disabled) return;
    if (onPress) {
      onPress();
      return;
    }
    const message = CONNECTIVITY_LABELS[status];
    if (Platform.OS === "android") {
      ToastAndroid.show(message, ToastAndroid.SHORT);
    } else {
      toast.show({
        placement: "top",
        render: ({ id }) => (
          <Toast nativeID={`toast-${id}`} action="info">
            <ToastTitle>{message}</ToastTitle>
          </Toast>
        ),
      });
    }
  }, [disabled, status, toast, onPress]);

  const dotColor = CONNECTIVITY_COLORS[status];

  return (
    <Pressable
      onPress={disabled ? undefined : handlePress}
      disabled={disabled}
      hitSlop={disabled ? 0 : 12}
      className={
        className ||
        (disabled
          ? "p-1 rounded-full"
          : "p-1 rounded-full active:bg-white/[0.08]")
      }
      style={[
        {
          alignItems: "center",
          justifyContent: "center",
        },
        style,
      ]}
      accessibilityLabel={`Server status: ${CONNECTIVITY_LABELS[status]}`}
      accessibilityHint={
        disabled
          ? undefined
          : onPress
            ? "Tap to open server connection details"
            : "Tap to show server status"
      }
      accessibilityRole={disabled ? "none" : "button"}
      testID={testID}
    >
      <View
        style={{
          width: size,
          height: size,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {icon === "server" ? (
          <Server size={size} color={color} strokeWidth={strokeWidth} />
        ) : (
          <Database size={size} color={color} strokeWidth={strokeWidth} />
        )}
        <View
          testID={`server-status-dot-${status}`}
          style={{
            position: "absolute",
            bottom: -1,
            right: -2,
            width: 8,
            height: 8,
            borderRadius: 4,
            backgroundColor: dotColor,
            borderWidth: 1.5,
            borderColor: dotBorderColor,
          }}
        />
      </View>
    </Pressable>
  );
}
