import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, type AppStateStatus, Platform } from "react-native";
import {
  isGithubDistribution,
  isStoreDistribution,
} from "@/config/distribution";
import { useIsDeviceOnline } from "@/hooks/useIsOnline";
import {
  AppUpdateError,
  checkForGithubUpdate,
  checkUpdateServerHealth,
  downloadAndInstall,
  type GithubUpdate,
  isGithubRateLimited,
  isStoreUpdateAvailable,
  startStoreUpdate,
  type UpdateErrorCode,
} from "@/services/appUpdate";
import useApp, { useAppBase } from "@/stores/app";

export type UpdateStatus =
  | "idle"
  | "checking"
  | "available"
  | "downloading"
  | "installing"
  | "installed"
  | "installCanceled"
  | "upToDate"
  | "checkFailed"
  | "error";

export type UpdateServerStatus =
  | "unknown"
  | "checking"
  | "online"
  | "unavailable"
  | "offline"
  | "store";

// Re-check automatically at most every 6 hours (manual checks bypass it).
export const AUTO_CHECK_INTERVAL_MS = 6 * 60 * 60 * 1000;

// Direct-APK updater runs on side-loaded Android builds.
const githubUpdaterSupported =
  isGithubDistribution && Platform.OS === "android";

const AUTO_CHECK_ELIGIBLE_STATUSES = new Set<UpdateStatus>([
  "idle",
  "upToDate",
  "checkFailed",
]);

/**
 * Orchestrates both launch/6-hour automatic update checks and manual checks,
 * download verification, and user-confirmed Android package installation.
 */
export function useAppUpdate({ autoCheck = false } = {}) {
  const autoUpdateCheckEnabled = useApp((s) => s.autoUpdateCheckEnabled);
  const lastDismissedUpdateVersion = useApp(
    (s) => s.lastDismissedUpdateVersion,
  );
  const setLastDismissedUpdateVersion = useApp(
    (s) => s.setLastDismissedUpdateVersion,
  );
  const lastUpdateCheckAt = useApp((s) => s.lastUpdateCheckAt);
  const setLastUpdateCheckAt = useApp((s) => s.setLastUpdateCheckAt);
  const isDeviceOnline = useIsDeviceOnline();

  const [status, setStatus] = useState<UpdateStatus>("idle");
  const [update, setUpdate] = useState<GithubUpdate | null>(null);
  const [progress, setProgress] = useState(0);
  const [errorCode, setErrorCode] = useState<UpdateErrorCode | null>(null);
  const [serverStatus, setServerStatus] = useState<UpdateServerStatus>(() =>
    isStoreDistribution ? "store" : !isDeviceOnline ? "offline" : "unknown",
  );

  const abortRef = useRef<AbortController | null>(null);
  const checkingRef = useRef(false);
  const ranStoreAutoCheckRef = useRef(false);
  const statusRef = useRef<UpdateStatus>(status);
  statusRef.current = status;

  useEffect(() => {
    if (isStoreDistribution) {
      setServerStatus("store");
      return;
    }
    if (!isDeviceOnline) {
      setServerStatus("offline");
    } else {
      setServerStatus((prev) => (prev === "offline" ? "unknown" : prev));
    }
  }, [isDeviceOnline]);

  const refreshServerStatus = useCallback(async () => {
    if (isStoreDistribution) {
      setServerStatus("store");
      return;
    }
    if (!isDeviceOnline) {
      setServerStatus("offline");
      return;
    }
    setServerStatus("checking");
    const healthy = await checkUpdateServerHealth();
    setServerStatus(healthy ? "online" : "unavailable");
  }, [isDeviceOnline]);

  // `manual` bypasses the 6-hour throttle and dismissed-version filter.
  const runGithubCheck = useCallback(
    async (manual: boolean) => {
      if (checkingRef.current) return;
      if (!isDeviceOnline) {
        setServerStatus("offline");
        if (manual) setStatus("checkFailed");
        return;
      }

      checkingRef.current = true;
      setErrorCode(null);
      setStatus("checking");
      try {
        const result = await checkForGithubUpdate();
        setLastUpdateCheckAt(Date.now());
        setServerStatus(result?.source === "github" ? "unavailable" : "online");
        if (!result) {
          setUpdate(null);
          setStatus(manual ? "upToDate" : "idle");
          return;
        }
        if (!manual && result.version === lastDismissedUpdateVersion) {
          setStatus("idle");
          return;
        }
        setUpdate(result);
        setStatus("available");
      } catch (error) {
        setServerStatus(!isDeviceOnline ? "offline" : "unavailable");
        if (isGithubRateLimited(error)) setLastUpdateCheckAt(Date.now());
        setStatus(manual ? "checkFailed" : "idle");
      } finally {
        checkingRef.current = false;
      }
    },
    [isDeviceOnline, lastDismissedUpdateVersion, setLastUpdateCheckAt],
  );

  const runStoreCheck = useCallback(
    async (manual: boolean) => {
      if (checkingRef.current) return;
      checkingRef.current = true;
      setStatus("checking");
      try {
        const available = await isStoreUpdateAvailable();
        setLastUpdateCheckAt(Date.now());
        if (available) {
          await startStoreUpdate();
          setStatus("idle");
        } else {
          setStatus(manual ? "upToDate" : "idle");
        }
      } catch {
        setStatus(manual ? "checkFailed" : "idle");
      } finally {
        checkingRef.current = false;
      }
    },
    [setLastUpdateCheckAt],
  );

  // Manual "Check for updates" — used by the settings screen.
  const check = useCallback(async () => {
    if (isStoreDistribution) {
      await runStoreCheck(true);
      return;
    }
    if (githubUpdaterSupported) {
      await runGithubCheck(true);
    }
  }, [runGithubCheck, runStoreCheck]);

  const startDownload = useCallback(async () => {
    if (!update?.asset) return;
    const controller = new AbortController();
    abortRef.current = controller;
    setErrorCode(null);
    setProgress(0);
    setStatus("downloading");
    try {
      const outcome = await downloadAndInstall(
        update,
        (fraction) => setProgress(fraction),
        controller.signal,
        () => setStatus("installing"),
      );
      if (controller.signal.aborted) return;
      setStatus(outcome === "canceled" ? "installCanceled" : "installed");
    } catch (error) {
      if (controller.signal.aborted) return;
      setErrorCode(
        error instanceof AppUpdateError ? error.code : "downloadFailed",
      );
      setStatus("error");
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
      }
    }
  }, [update]);

  const cancelDownload = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setProgress(0);
    setErrorCode(null);
    setStatus(update ? "available" : "idle");
  }, [update]);

  const dismiss = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    if (update) setLastDismissedUpdateVersion(update.version);
    setUpdate(null);
    setProgress(0);
    setErrorCode(null);
    setStatus("idle");
  }, [update, setLastDismissedUpdateVersion]);

  // Clears transient dialog/toast state without suppressing future prompts.
  const reset = useCallback(() => {
    setUpdate(null);
    setProgress(0);
    setErrorCode(null);
    setStatus("idle");
  }, []);

  const maybeAutoCheck = useCallback(() => {
    if (!autoCheck || !autoUpdateCheckEnabled || !isDeviceOnline) return;
    if (checkingRef.current) return;
    if (!AUTO_CHECK_ELIGIBLE_STATUSES.has(statusRef.current)) return;

    if (isStoreDistribution) {
      if (ranStoreAutoCheckRef.current) return;
      ranStoreAutoCheckRef.current = true;
      void runStoreCheck(false);
      return;
    }
    if (!githubUpdaterSupported) return;

    const latestCheck = useAppBase.getState().lastUpdateCheckAt;
    const throttled =
      latestCheck != null && Date.now() - latestCheck < AUTO_CHECK_INTERVAL_MS;
    if (throttled) return;

    void runGithubCheck(false);
  }, [
    autoCheck,
    autoUpdateCheckEnabled,
    isDeviceOnline,
    runGithubCheck,
    runStoreCheck,
  ]);

  useEffect(() => {
    maybeAutoCheck();
  }, [maybeAutoCheck]);

  useEffect(() => {
    if (!autoCheck) return;
    const subscription = AppState.addEventListener(
      "change",
      (nextState: AppStateStatus) => {
        if (nextState === "active") {
          maybeAutoCheck();
        }
      },
    );
    return () => subscription.remove();
  }, [autoCheck, maybeAutoCheck]);

  return {
    status,
    update,
    progress,
    errorCode,
    serverStatus,
    lastCheckedAt: lastUpdateCheckAt,
    isOffline: !isDeviceOnline,
    check,
    refreshServerStatus,
    startDownload,
    cancelDownload,
    dismiss,
    reset,
    isStore: isStoreDistribution,
    supported: githubUpdaterSupported || isStoreDistribution,
  };
}
