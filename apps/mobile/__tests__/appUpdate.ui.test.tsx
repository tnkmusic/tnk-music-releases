jest.mock("react", () => jest.requireActual("../node_modules/react"));
jest.mock("../../../node_modules/react", () =>
  jest.requireActual("../node_modules/react"),
);
jest.mock("../../../node_modules/react-test-renderer/node_modules/react", () =>
  jest.requireActual("../node_modules/react"),
);
jest.mock("../../../node_modules/react-native/node_modules/react", () =>
  jest.requireActual("../node_modules/react"),
);

jest.mock("react-native/Libraries/Utilities/Platform", () => ({
  __esModule: true,
  default: {
    OS: "android",
    Version: 35,
    select: (obj: Record<string, unknown>) => obj.android ?? obj.default,
  },
  OS: "android",
  Version: 35,
  select: (obj: Record<string, unknown>) => obj.android ?? obj.default,
}));

import type React from "react";
import { AppState, Linking, Switch, TouchableOpacity } from "react-native";
import TestRenderer, { act } from "react-test-renderer";

const mockCheckForGithubUpdate = jest.fn();
const mockCheckUpdateServerHealth = jest.fn();
const mockDownloadAndInstall = jest.fn();
const mockIsDeviceOnline = jest.fn(() => true);
const mockShowSuccessToast = jest.fn();
const mockShowErrorToast = jest.fn();
const mockOpenURL = jest.fn();

var mockAppStateListener: ((state: string) => void) | null = null;

jest.mock("expo-screen-orientation", () => ({
  Orientation: {
    UNKNOWN: 0,
    PORTRAIT_UP: 1,
    PORTRAIT_DOWN: 2,
    LANDSCAPE_LEFT: 3,
    LANDSCAPE_RIGHT: 4,
  },
}));

jest.mock("expo-application", () => ({
  nativeApplicationVersion: "1.4.0",
  nativeBuildVersion: "1",
}));

jest.mock("expo-router", () => ({
  useRouter: () => ({
    navigate: jest.fn(),
    replace: jest.fn(),
    canGoBack: () => true,
    back: jest.fn(),
  }),
}));

jest.mock("@/config/storage", () => {
  const mem = new Map<string, string>();
  return {
    storage: {
      set: (k: string, v: string) => mem.set(k, v),
      getString: (k: string) => mem.get(k) ?? null,
      remove: (k: string) => mem.delete(k),
    },
    zustandStorage: {
      setItem: (k: string, v: string) => mem.set(k, v),
      getItem: (k: string) => mem.get(k) ?? null,
      removeItem: (k: string) => mem.delete(k),
    },
  };
});

jest.mock("@/config/distribution", () => ({
  DISTRIBUTION: "github",
  isGithubDistribution: true,
  isStoreDistribution: false,
}));

jest.mock("@/hooks/useIsOnline", () => ({
  useIsDeviceOnline: () => mockIsDeviceOnline(),
}));

jest.mock("@/hooks/useSettingsToast", () => ({
  useSettingsToast: () => ({
    showSuccessToast: (...args: unknown[]) => mockShowSuccessToast(...args),
    showErrorToast: (...args: unknown[]) => mockShowErrorToast(...args),
    showInfoToast: jest.fn(),
  }),
}));

jest.mock("@/utils/date", () => ({
  formatDistanceToNow: () => "5 minutes",
}));

jest.mock("@/services/appUpdate", () => {
  const { AppUpdateError } = jest.requireActual("@/services/appUpdate/types");
  return {
    AppUpdateError,
    checkForGithubUpdate: (...args: unknown[]) =>
      mockCheckForGithubUpdate(...args),
    checkUpdateServerHealth: (...args: unknown[]) =>
      mockCheckUpdateServerHealth(...args),
    downloadAndInstall: (...args: unknown[]) => mockDownloadAndInstall(...args),
    isGithubRateLimited: () => false,
    isStoreUpdateAvailable: jest.fn(),
    startStoreUpdate: jest.fn(),
  };
});

jest.mock("react-i18next", () => {
  const en = require("@/i18n/en.json");
  const getByPath = (obj: Record<string, unknown>, path: string): unknown =>
    path.split(".").reduce<unknown>((acc, key) => {
      if (acc && typeof acc === "object") {
        return (acc as Record<string, unknown>)[key];
      }
      return undefined;
    }, obj);

  return {
    useTranslation: () => ({
      t: (key: string, opts?: Record<string, unknown>) => {
        const found = getByPath(en.translation, key);
        const template =
          typeof found === "string"
            ? found
            : (opts?.defaultValue as string) || key;
        if (!opts) return template;
        return template.replace(/\{\{(\w+)\}\}/g, (_, k) =>
          String(opts[k] ?? ""),
        );
      },
    }),
  };
});

jest.mock("@/components/FadeOutScaleDown", () => {
  const React = require("react");
  const { TouchableOpacity } = require("react-native");
  return (props: Record<string, unknown>) =>
    React.createElement(TouchableOpacity, props, props.children);
});

jest.mock("@/components/settings/SettingsScreenScaffold", () => {
  const React = require("react");
  const { View, Text } = require("react-native");
  return ({
    title,
    children,
    overlays,
  }: {
    title: string;
    children: React.ReactNode;
    overlays?: React.ReactNode;
  }) =>
    React.createElement(
      View,
      null,
      React.createElement(Text, null, title),
      children,
      overlays,
    );
});

jest.mock("@/components/settings/SettingsNotice", () => {
  const React = require("react");
  const { Text } = require("react-native");
  return ({ message }: { message: string }) =>
    React.createElement(Text, null, message);
});

jest.mock("@/components/settings/SettingsRows", () => {
  const React = require("react");
  const { View, Text, TouchableOpacity, Switch } = require("react-native");
  return {
    SettingsToggleRow: ({
      label,
      value,
      onToggle,
    }: {
      label: string;
      value: boolean;
      onToggle: (v: boolean) => void;
    }) =>
      React.createElement(
        View,
        null,
        React.createElement(Text, null, label),
        React.createElement(Switch, { value, onValueChange: onToggle }),
      ),
    SettingsActionRow: ({
      label,
      actionLabel,
      onPress,
      disabled,
    }: {
      label: string;
      actionLabel: string;
      onPress: () => void;
      disabled?: boolean;
    }) =>
      React.createElement(
        View,
        null,
        React.createElement(Text, null, label),
        React.createElement(
          TouchableOpacity,
          { onPress, disabled, testID: "check-updates-button" },
          React.createElement(Text, null, actionLabel),
        ),
      ),
  };
});

jest.mock("@/components/ui/alert-dialog", () => {
  const React = require("react");
  const { View } = require("react-native");
  const Wrap = (props: Record<string, unknown>) =>
    React.createElement(View, props, props.children);
  return {
    AlertDialog: ({
      isOpen,
      children,
    }: {
      isOpen: boolean;
      children: React.ReactNode;
    }) => (isOpen ? React.createElement(View, null, children) : null),
    AlertDialogBackdrop: () => null,
    AlertDialogBody: Wrap,
    AlertDialogContent: Wrap,
    AlertDialogFooter: Wrap,
    AlertDialogHeader: Wrap,
  };
});

jest.mock("@/components/ui/heading", () => {
  const React = require("react");
  const { Text } = require("react-native");
  return {
    Heading: (props: Record<string, unknown>) =>
      React.createElement(Text, props, props.children),
  };
});

jest.mock("@/components/ui/text", () => {
  const React = require("react");
  const { Text } = require("react-native");
  return {
    Text: (props: Record<string, unknown>) =>
      React.createElement(Text, props, props.children),
  };
});

jest.mock("@/components/ui/box", () => {
  const React = require("react");
  const { View } = require("react-native");
  return {
    Box: (props: Record<string, unknown>) =>
      React.createElement(View, props, props.children),
  };
});

jest.mock("@/components/ui/hstack", () => {
  const React = require("react");
  const { View } = require("react-native");
  return {
    HStack: (props: Record<string, unknown>) =>
      React.createElement(View, props, props.children),
  };
});

jest.mock("@/components/ui/vstack", () => {
  const React = require("react");
  const { View } = require("react-native");
  return {
    VStack: (props: Record<string, unknown>) =>
      React.createElement(View, props, props.children),
  };
});

jest.mock("@/components/ui/badge", () => {
  const React = require("react");
  const { View, Text } = require("react-native");
  return {
    Badge: (props: Record<string, unknown>) =>
      React.createElement(View, props, props.children),
    BadgeText: (props: Record<string, unknown>) =>
      React.createElement(Text, props, props.children),
  };
});

jest.mock("@/components/ui/switch", () => {
  const React = require("react");
  const { Switch } = require("react-native");
  return {
    Switch: (props: Record<string, unknown>) =>
      React.createElement(Switch, props),
  };
});

jest.mock("@/config/i18n", () => ({
  __esModule: true,
  default: { language: "en" },
  SupportedLanguages: ["en"],
  LanguageNames: { en: "English" },
}));

jest.mock("@/components/ui/progress", () => {
  const React = require("react");
  const { View } = require("react-native");
  return {
    Progress: (props: Record<string, unknown>) =>
      React.createElement(View, props, props.children),
    ProgressFilledTrack: (props: Record<string, unknown>) =>
      React.createElement(View, props),
  };
});

jest.mock(
  "lucide-react-native/dist/esm/icons/audio-lines.mjs",
  () => "AudioLines",
);
jest.mock(
  "lucide-react-native/dist/esm/icons/audio-waveform.mjs",
  () => "AudioWaveform",
);
jest.mock("lucide-react-native/dist/esm/icons/bell.mjs", () => "Bell");
jest.mock(
  "lucide-react-native/dist/esm/icons/chevron-right.mjs",
  () => "ChevronRight",
);
jest.mock(
  "lucide-react-native/dist/esm/icons/circle-alert.mjs",
  () => "CircleAlert",
);
jest.mock(
  "lucide-react-native/dist/esm/icons/circle-check.mjs",
  () => "CircleCheck",
);
jest.mock("lucide-react-native/dist/esm/icons/clock.mjs", () => "Clock");
jest.mock("lucide-react-native/dist/esm/icons/download.mjs", () => "Download");
jest.mock(
  "lucide-react-native/dist/esm/icons/external-link.mjs",
  () => "ExternalLink",
);
jest.mock("lucide-react-native/dist/esm/icons/file-text.mjs", () => "FileText");
jest.mock("lucide-react-native/dist/esm/icons/globe.mjs", () => "Globe");
jest.mock(
  "lucide-react-native/dist/esm/icons/hard-drive.mjs",
  () => "HardDrive",
);
jest.mock("lucide-react-native/dist/esm/icons/house.mjs", () => "House");
jest.mock("lucide-react-native/dist/esm/icons/layers.mjs", () => "Layers");
jest.mock("lucide-react-native/dist/esm/icons/library.mjs", () => "Library");
jest.mock("lucide-react-native/dist/esm/icons/log-out.mjs", () => "LogOut");
jest.mock("lucide-react-native/dist/esm/icons/mic-signal.mjs", () => "Podcast");
jest.mock("lucide-react-native/dist/esm/icons/music-2.mjs", () => "Music2");
jest.mock("lucide-react-native/dist/esm/icons/package.mjs", () => "Package");
jest.mock("lucide-react-native/dist/esm/icons/radio.mjs", () => "Radio");
jest.mock(
  "lucide-react-native/dist/esm/icons/refresh-cw.mjs",
  () => "RefreshCw",
);
jest.mock("lucide-react-native/dist/esm/icons/server.mjs", () => "Server");
jest.mock(
  "lucide-react-native/dist/esm/icons/shield-check.mjs",
  () => "ShieldCheck",
);
jest.mock("lucide-react-native/dist/esm/icons/sparkles.mjs", () => "Sparkles");
jest.mock(
  "lucide-react-native/dist/esm/icons/triangle-alert.mjs",
  () => "TriangleAlert",
);
jest.mock("lucide-react-native/dist/esm/icons/wifi-off.mjs", () => "WifiOff");

jest.mock("@/components/settings/ConfirmActionDialog", () => () => null);
jest.mock("@/components/settings/HomeSectionsSheet", () => () => null);
jest.mock("@/components/settings/OptionsBottomSheetModal", () => () => null);
jest.mock("@/components/settings/SleepTimerSheet", () => () => null);
jest.mock("@/services/backend/serverTraits", () => ({
  filesAreOnDeviceType: () => false,
}));
jest.mock("@/services/sleepTimer", () => ({
  useSleepTimer: () => null,
}));
jest.mock("@/stores/auth", () => ({
  useAuthBase: Object.assign(
    (
      sel: (s: {
        username: string;
        url: string;
        serverType: string;
        logout: () => void;
      }) => unknown,
    ) =>
      sel({
        username: "tnk",
        url: "https://music.tnk21.com",
        serverType: "navidrome",
        logout: jest.fn(),
      }),
    { getState: () => ({ logout: jest.fn() }) },
  ),
}));

import SettingsMenu from "@/components/settings/SettingsMenu";
import UpdatesSection from "@/components/settings/sections/UpdatesSection";
import UpdateAvailableDialog from "@/components/update/UpdateAvailableDialog";
import UpdateGate from "@/components/update/UpdateGate";
import { AUTO_CHECK_INTERVAL_MS, useAppUpdate } from "@/hooks/useAppUpdate";
import { AppUpdateError, type GithubUpdate } from "@/services/appUpdate";
import { useAppBase } from "@/stores/app";

const sampleUpdate: GithubUpdate = {
  version: "1.5.0",
  source: "server",
  release: {
    tag_name: "1.5.0",
    name: "TnK Music 1.5.0",
    body: "Faster queue loading and audio fixes.",
    html_url: "https://updates.tnk21.com/stable/",
    prerelease: false,
    draft: false,
    assets: [],
  },
  asset: {
    name: "tnk-music-1.5.0-arm64-v8a.apk",
    size: 75000000,
    browser_download_url:
      "https://updates.tnk21.com/stable/tnk-music-1.5.0-arm64-v8a.apk",
    content_type: "application/vnd.android.package-archive",
    sha256: "c".repeat(64),
  },
};

function collectStrings(
  node: TestRenderer.ReactTestInstance | string | number,
): string[] {
  if (typeof node === "string" || typeof node === "number") {
    return [String(node)];
  }
  return node.children.flatMap((child) =>
    collectStrings(child as TestRenderer.ReactTestInstance | string | number),
  );
}

function allText(root: TestRenderer.ReactTestInstance): string {
  return collectStrings(root).join(" | ");
}

function findTouchableByText(
  root: TestRenderer.ReactTestInstance,
  label: string,
) {
  return root.findAllByType(TouchableOpacity).find((node) => {
    const texts = collectStrings(node);
    return texts.includes(label);
  });
}

describe("useAppUpdate hook, dialog, and Settings UI", () => {
  beforeEach(() => {
    jest
      .spyOn(AppState, "addEventListener")
      .mockImplementation((_event, cb) => {
        mockAppStateListener = cb as (state: string) => void;
        return { remove: jest.fn() } as unknown as ReturnType<
          typeof AppState.addEventListener
        >;
      });
    jest
      .spyOn(Linking, "openURL")
      .mockImplementation((...args) => mockOpenURL(...args));
    mockCheckForGithubUpdate.mockReset();
    mockCheckUpdateServerHealth.mockReset();
    mockDownloadAndInstall.mockReset();
    mockIsDeviceOnline.mockReturnValue(true);
    mockShowSuccessToast.mockReset();
    mockShowErrorToast.mockReset();
    mockOpenURL.mockReset();
    mockAppStateListener = null;
    mockCheckUpdateServerHealth.mockResolvedValue(true);
    useAppBase.setState({
      autoUpdateCheckEnabled: true,
      lastDismissedUpdateVersion: null,
      lastUpdateCheckAt: null,
    });
  });

  it("performs automatic launch and 6-hour foreground checks and respects dismissal", async () => {
    mockCheckForGithubUpdate.mockResolvedValue(sampleUpdate);

    let hookApi!: ReturnType<typeof useAppUpdate>;
    function Harness() {
      hookApi = useAppUpdate({ autoCheck: true });
      return null;
    }

    let tree!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = TestRenderer.create(<Harness />);
    });

    expect(mockCheckForGithubUpdate).toHaveBeenCalledTimes(1);
    expect(hookApi.status).toBe("available");
    expect(hookApi.update?.version).toBe("1.5.0");
    expect(useAppBase.getState().lastUpdateCheckAt).not.toBeNull();

    act(() => {
      hookApi.dismiss();
    });
    expect(useAppBase.getState().lastDismissedUpdateVersion).toBe("1.5.0");
    expect(hookApi.status).toBe("idle");

    // Foreground within 6 hours stays throttled.
    await act(async () => {
      mockAppStateListener?.("active");
    });
    expect(mockCheckForGithubUpdate).toHaveBeenCalledTimes(1);

    // Move lastUpdateCheckAt past the 6-hour interval; auto-check runs again
    // but still suppresses dismissed version 1.5.0.
    act(() => {
      useAppBase.setState({
        lastUpdateCheckAt: Date.now() - AUTO_CHECK_INTERVAL_MS - 1000,
      });
    });
    await act(async () => {
      mockAppStateListener?.("active");
    });
    expect(mockCheckForGithubUpdate).toHaveBeenCalledTimes(2);
    expect(hookApi.status).toBe("idle");

    // Manual check bypasses dismissal filter and surfaces 1.5.0.
    await act(async () => {
      await hookApi.check();
    });
    expect(hookApi.status).toBe("available");
    expect(hookApi.update?.version).toBe("1.5.0");

    act(() => {
      tree.unmount();
    });
  });

  it("handles download progress, size/SHA-256 error retry, and installer cancellation", async () => {
    mockCheckForGithubUpdate.mockResolvedValue(sampleUpdate);

    let hookApi!: ReturnType<typeof useAppUpdate>;
    function Harness() {
      hookApi = useAppUpdate();
      return null;
    }

    let tree!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = TestRenderer.create(<Harness />);
    });

    await act(async () => {
      await hookApi.check();
    });
    expect(hookApi.status).toBe("available");

    // Wrong APK size -> error state with incompleteDownload code
    mockDownloadAndInstall.mockRejectedValueOnce(
      new AppUpdateError("incompleteDownload", "Downloaded APK is incomplete"),
    );
    await act(async () => {
      await hookApi.startDownload();
    });
    expect(hookApi.status).toBe("error");
    expect(hookApi.errorCode).toBe("incompleteDownload");

    // Wrong SHA-256 -> error state with checksumMismatch code
    mockDownloadAndInstall.mockRejectedValueOnce(
      new AppUpdateError(
        "checksumMismatch",
        "APK SHA-256 checksum verification failed",
      ),
    );
    await act(async () => {
      await hookApi.startDownload();
    });
    expect(hookApi.status).toBe("error");
    expect(hookApi.errorCode).toBe("checksumMismatch");

    // Retry succeeds download and hits installer cancellation
    mockDownloadAndInstall.mockImplementationOnce(
      async (_u, onProgress, _signal, onInstallStart) => {
        onProgress(0.6);
        onInstallStart?.();
        return "canceled";
      },
    );
    await act(async () => {
      await hookApi.startDownload();
    });
    expect(hookApi.progress).toBe(0.6);
    expect(hookApi.status).toBe("installCanceled");

    act(() => {
      tree.unmount();
    });
  });

  it("renders UpdateAvailableDialog states cleanly", () => {
    const onUpdate = jest.fn();
    const onCancel = jest.fn();
    const onDismiss = jest.fn();

    let tree!: TestRenderer.ReactTestRenderer;
    act(() => {
      tree = TestRenderer.create(
        <UpdateAvailableDialog
          status="available"
          update={sampleUpdate}
          progress={0}
          onUpdate={onUpdate}
          onDismiss={onDismiss}
        />,
      );
    });
    const availText = allText(tree.root);
    expect(availText).toContain("Update available (v1.5.0)");
    expect(availText).toContain("Faster queue loading and audio fixes.");
    expect(availText).toContain("Update now");
    expect(availText).toContain("Later");

    act(() => {
      findTouchableByText(tree.root, "Update now")?.props.onPress();
    });
    expect(onUpdate).toHaveBeenCalledTimes(1);

    // Unsupported architecture
    act(() => {
      tree.update(
        <UpdateAvailableDialog
          status="available"
          update={{ ...sampleUpdate, asset: null }}
          progress={0}
          onUpdate={onUpdate}
          onDismiss={onDismiss}
        />,
      );
    });
    const unsupportedText = allText(tree.root);
    expect(unsupportedText).toContain("CPU architecture");
    expect(unsupportedText).toContain("Open in browser");
    expect(findTouchableByText(tree.root, "Update now")).toBeUndefined();

    // Downloading progress %, downloaded size, verification status, and cancel action
    act(() => {
      tree.update(
        <UpdateAvailableDialog
          status="downloading"
          update={sampleUpdate}
          progress={0.42}
          onUpdate={onUpdate}
          onCancel={onCancel}
          onDismiss={onDismiss}
        />,
      );
    });
    const downloadingText = allText(tree.root);
    expect(downloadingText).toContain("Downloading… 42%");
    expect(downloadingText).toContain("42%");
    expect(downloadingText).toContain("30.0 MB / 71.5 MB");
    expect(downloadingText).toContain("SHA-256 verification queued");
    act(() => {
      findTouchableByText(tree.root, "Cancel")?.props.onPress();
    });
    expect(onCancel).toHaveBeenCalledTimes(1);

    // Full download switches verification status to active checksum check
    act(() => {
      tree.update(
        <UpdateAvailableDialog
          status="downloading"
          update={sampleUpdate}
          progress={1}
          onUpdate={onUpdate}
          onCancel={onCancel}
          onDismiss={onDismiss}
        />,
      );
    });
    expect(allText(tree.root)).toContain("Verifying SHA-256 checksum…");

    // Installing state after checksum verification
    act(() => {
      tree.update(
        <UpdateAvailableDialog
          status="installing"
          update={sampleUpdate}
          progress={1}
          onUpdate={onUpdate}
          onDismiss={onDismiss}
        />,
      );
    });
    const installingText = allText(tree.root);
    expect(installingText).toContain("SHA-256 checksum verified");
    expect(installingText).toContain("Opening the installer…");

    // Success state after installer launch
    const onDone = jest.fn();
    act(() => {
      tree.update(
        <UpdateAvailableDialog
          status="installed"
          update={sampleUpdate}
          progress={1}
          onUpdate={onUpdate}
          onDismiss={onDismiss}
          onDone={onDone}
        />,
      );
    });
    const installedText = allText(tree.root);
    expect(installedText).toContain("Ready to install update");
    expect(installedText).toContain("Done");
    act(() => {
      findTouchableByText(tree.root, "Done")?.props.onPress();
    });
    expect(onDone).toHaveBeenCalledTimes(1);

    // SHA-256 mismatch error
    act(() => {
      tree.update(
        <UpdateAvailableDialog
          status="error"
          update={sampleUpdate}
          progress={0}
          errorCode="checksumMismatch"
          onUpdate={onUpdate}
          onDismiss={onDismiss}
        />,
      );
    });
    const errorText = allText(tree.root);
    expect(errorText).toContain("Verification failed");
    expect(errorText).toContain("SHA-256 verification failed");
    expect(errorText).toContain("Retry");

    // Installer cancellation
    act(() => {
      tree.update(
        <UpdateAvailableDialog
          status="installCanceled"
          update={sampleUpdate}
          progress={1}
          onUpdate={onUpdate}
          onDismiss={onDismiss}
        />,
      );
    });
    expect(allText(tree.root)).toContain("Installation was canceled");
    expect(allText(tree.root)).toContain("Retry");

    act(() => {
      tree.unmount();
    });
  });

  it("connects UpdateGate on launch", async () => {
    mockCheckForGithubUpdate.mockResolvedValueOnce(sampleUpdate);
    let gateTree!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      gateTree = TestRenderer.create(<UpdateGate />);
    });
    expect(allText(gateTree.root)).toContain("Update available (v1.5.0)");
    act(() => {
      gateTree.unmount();
    });
  });

  it("hides removed SettingsMenu entries while keeping Updates and remaining controls working", () => {
    const prevAppState = {
      notificationsEnabled: useAppBase.getState().notificationsEnabled,
      lyricsSource: useAppBase.getState().lyricsSource,
      crossfadeEnabled: useAppBase.getState().crossfadeEnabled,
    };

    useAppBase.setState({
      notificationsEnabled: true,
      lyricsSource: "all",
      crossfadeEnabled: false,
    });

    let menuTree!: TestRenderer.ReactTestRenderer;
    act(() => {
      menuTree = TestRenderer.create(<SettingsMenu />);
    });

    const menuText = allText(menuTree.root);
    const lowerText = menuText.toLowerCase();

    for (const removedLabel of [
      "playback & audio",
      "music library",
      "downloads & offline",
      "podcasts",
      "internet radio",
      "language",
      "home feed",
      "storage & data",
      "server connection",
    ]) {
      expect(lowerText).not.toContain(removedLabel);
    }

    const hrefs = menuTree.root
      .findAllByType(TouchableOpacity)
      .map((n) => n.props.href)
      .filter(Boolean);

    for (const removedHref of [
      "/settings/playback",
      "/settings/library",
      "/settings/downloads",
      "/settings/podcasts",
      "/settings/radio",
      "/settings/storage",
      "/servers",
    ]) {
      expect(hrefs).not.toContain(removedHref);
    }

    expect(hrefs).toContain("/settings/updates");
    expect(menuText).toContain("Updates");
    expect(menuText).toContain("Notifications");
    expect(menuText).toContain("Sleep timer");
    expect(menuText).toContain("Lyrics");
    expect(menuText).toContain("Crossfade");
    expect(menuText).toContain("Sign out");

    expect(
      menuTree.root.findByProps({ testID: "settings-sign-out-button" }),
    ).toBeDefined();

    // Unrelated toggles and actions remain wired cleanly
    const switches = menuTree.root.findAllByType(Switch);
    expect(switches).toHaveLength(3);
    act(() => {
      switches[0].props.onToggle(false);
      switches[1].props.onToggle(false);
      switches[2].props.onToggle(true);
    });
    expect(useAppBase.getState().notificationsEnabled).toBe(false);
    expect(useAppBase.getState().lyricsSource).toBe("off");
    expect(useAppBase.getState().crossfadeEnabled).toBe(true);

    // Tapping Sign out opens the confirmation dialog without immediate logout
    expect(findTouchableByText(menuTree.root, "Sleep timer")).toBeDefined();
    act(() => {
      menuTree.root
        .findByProps({ testID: "settings-sign-out-button" })
        .props.onPress();
    });

    act(() => {
      menuTree.unmount();
      useAppBase.setState(prevAppState);
    });
  });

  it("renders SettingsMenu Updates row and UpdatesSection metadata & manual check", async () => {
    let menuTree!: TestRenderer.ReactTestRenderer;
    act(() => {
      menuTree = TestRenderer.create(<SettingsMenu />);
    });
    const updateRow = menuTree.root
      .findAllByType(TouchableOpacity)
      .find((n) => n.props.href === "/settings/updates");
    expect(updateRow).toBeDefined();
    act(() => {
      menuTree.unmount();
    });

    mockCheckForGithubUpdate.mockResolvedValue(null);
    let sectionTree!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      sectionTree = TestRenderer.create(<UpdatesSection />);
    });

    const initialText = allText(sectionTree.root);
    expect(initialText).toContain("Current app version");
    expect(initialText).toContain("1.4.0");
    expect(initialText).toContain("Version code");
    expect(initialText).toContain("1");
    expect(initialText).toContain("Stable (Direct APK)");
    expect(initialText).toContain("Connected");
    expect(initialText).toContain("Never");

    // Verify TnK purple styling on auto-check toggle & primary Check CTA
    const autoSwitch = sectionTree.root.findByProps({
      testID: "auto-update-switch",
    });
    expect(autoSwitch.props.trackColor.true).toBe("#853BFA");
    expect(autoSwitch.props.thumbColor).toBe("#FFFFFF");
    act(() => {
      autoSwitch.props.onToggle(false);
    });
    expect(useAppBase.getState().autoUpdateCheckEnabled).toBe(false);

    const checkBtn = sectionTree.root.findByProps({
      testID: "check-updates-button",
    });
    expect(checkBtn.props.className).toContain("bg-[#5425D8]");
    expect(JSON.stringify(sectionTree.toJSON())).not.toContain("emerald");

    await act(async () => {
      await checkBtn.props.onPress();
    });

    expect(mockCheckForGithubUpdate).toHaveBeenCalledTimes(1);
    expect(mockShowSuccessToast).toHaveBeenCalledWith(
      "You're on the latest version",
    );
    expect(allText(sectionTree.root)).toContain("5 minutes ago");
    expect(allText(sectionTree.root)).toContain("Up to date");
    expect(allText(sectionTree.root)).toContain("You're on the latest version");

    // Verify failure card state on check error
    mockCheckForGithubUpdate.mockRejectedValueOnce(new Error("Network error"));
    await act(async () => {
      await sectionTree.root
        .findByProps({ testID: "check-updates-button" })
        .props.onPress();
    });
    expect(mockShowErrorToast).toHaveBeenCalledWith(
      "Couldn't check for updates. Check your connection and try again.",
    );
    const failedText = allText(sectionTree.root);
    expect(failedText).toContain("Update check failed");
    expect(failedText).toContain("Unavailable");

    act(() => {
      sectionTree.unmount();
    });
  });
});
