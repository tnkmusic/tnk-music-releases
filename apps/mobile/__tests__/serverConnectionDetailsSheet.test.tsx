import type React from "react";
import TestRenderer, { act } from "react-test-renderer";

jest.mock("lucide-react-native/dist/esm/icons/activity.mjs", () => "Activity");
jest.mock(
  "lucide-react-native/dist/esm/icons/circle-alert.mjs",
  () => "CircleAlert",
);
jest.mock(
  "lucide-react-native/dist/esm/icons/circle-check.mjs",
  () => "CircleCheck",
);
jest.mock("lucide-react-native/dist/esm/icons/clock.mjs", () => "Clock");
jest.mock("lucide-react-native/dist/esm/icons/globe.mjs", () => "Globe");
jest.mock(
  "lucide-react-native/dist/esm/icons/refresh-cw.mjs",
  () => "RefreshCw",
);
jest.mock("lucide-react-native/dist/esm/icons/server.mjs", () => "Server");
jest.mock("lucide-react-native/dist/esm/icons/wifi-off.mjs", () => "WifiOff");
jest.mock("lucide-react-native/dist/esm/icons/x.mjs", () => "X");

jest.mock("@/components/ui/box", () => {
  const React = require("react");
  const { View } = require("react-native");
  return {
    Box: (props: any) => React.createElement(View, props, props.children),
  };
});
jest.mock("@/components/ui/hstack", () => {
  const React = require("react");
  const { View } = require("react-native");
  return {
    HStack: (props: any) => React.createElement(View, props, props.children),
  };
});
jest.mock("@/components/ui/vstack", () => {
  const React = require("react");
  const { View } = require("react-native");
  return {
    VStack: (props: any) => React.createElement(View, props, props.children),
  };
});
jest.mock("@/components/ui/text", () => {
  const React = require("react");
  const { Text } = require("react-native");
  return {
    Text: (props: any) => React.createElement(Text, props, props.children),
  };
});

jest.mock("@/components/CenteredBottomSheetModal", () => {
  return function MockCenteredBottomSheetModal({
    children,
  }: {
    children: React.ReactNode;
  }) {
    return <>{children}</>;
  };
});

jest.mock("@gorhom/bottom-sheet", () => ({
  BottomSheetView: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
}));

jest.mock("@/components/FadeOutScaleDown", () => {
  const React = require("react");
  const { Pressable } = require("react-native");
  return (props: any) =>
    React.createElement(Pressable, { ...props }, props.children);
});

import ServerConnectionDetailsSheet, {
  closeServerConnectionDetailsSheet,
  openServerConnectionDetailsSheet,
} from "@/components/player/ServerConnectionDetailsSheet";

var mockStatus = "online";
const mockRefresh = jest.fn();

jest.mock("@/components/auth/ServerStatusIndicator", () => ({
  useServerConnectivity: () => [mockStatus, mockRefresh],
  getLastConnectedTime: () => new Date("2026-11-10T14:18:00Z"),
  getLastCheckedTime: () => new Date("2026-11-10T14:18:00Z"),
  getLastLatencyMs: () => 42,
  CONNECTIVITY_COLORS: {
    online: "#22C55E",
    server_offline: "#EF4444",
    no_internet: "#EAB308",
    checking: "#9CA3AF",
  },
  CONNECTIVITY_LABELS: {
    online: "Server online",
    server_offline: "Server offline",
    no_internet: "No internet connection",
    checking: "Checking connection",
  },
  DEFAULT_SERVER_URL: "https://music.tnk21.com",
}));

jest.mock("@/stores/auth", () => ({
  useAuthBase: (selector: any) =>
    selector({
      url: "https://music.tnk21.com",
      serverType: "navidrome",
      serverId: "srv-1",
      password: "SUPER_SECRET_PASSWORD",
      token: "SENSITIVE_AUTH_TOKEN",
    }),
}));

jest.mock("@/stores/servers", () => ({
  useServersBase: (selector: any) =>
    selector({
      servers: [
        {
          id: "srv-1",
          name: "TnK High-Res Music",
          url: "https://music.tnk21.com",
          type: "navidrome",
        },
      ],
    }),
}));

describe("ServerConnectionDetailsSheet", () => {
  beforeAll(() => {
    if (typeof window !== "undefined" && !window.dispatchEvent) {
      window.dispatchEvent = jest.fn();
    }
  });

  it("renders server connection details without exposing sensitive passwords or tokens", () => {
    mockStatus = "online";
    const sheetRef = {
      current: { dismiss: jest.fn(), present: jest.fn() },
    } as any;

    let renderer!: TestRenderer.ReactTestRenderer;
    act(() => {
      renderer = TestRenderer.create(
        <ServerConnectionDetailsSheet sheetRef={sheetRef} />,
      );
    });

    const textNodes = renderer.root.findAll(
      (node: any) => node.type === "Text",
    );
    const fullText =
      textNodes.map((n: any) => n.props.children).join(" ") || "";

    // Displays human-readable diagnostics
    expect(fullText).toContain("Server Connection");
    expect(fullText).toContain("TnK High-Res Music");
    expect(fullText).toContain("music.tnk21.com");
    expect(fullText).toContain("NAVIDROME");
    expect(fullText).toContain("42 ms");
    expect(fullText).toContain("Server online");

    // Critical security check: Never display sensitive credentials
    expect(fullText).not.toContain("SUPER_SECRET_PASSWORD");
    expect(fullText).not.toContain("SENSITIVE_AUTH_TOKEN");

    act(() => {
      renderer.unmount();
    });
  });

  it("triggers connection refresh when Test Connection is pressed", () => {
    mockStatus = "online";
    const sheetRef = {
      current: { dismiss: jest.fn(), present: jest.fn() },
    } as any;

    let renderer!: TestRenderer.ReactTestRenderer;
    act(() => {
      renderer = TestRenderer.create(
        <ServerConnectionDetailsSheet sheetRef={sheetRef} />,
      );
    });

    const refreshButton = renderer.root.findByProps({
      testID: "server-details-refresh-button",
    });

    act(() => {
      refreshButton.props.onPress();
    });

    expect(mockRefresh).toHaveBeenCalled();

    act(() => {
      renderer.unmount();
    });
  });

  it("opens and closes sheet via openServerConnectionDetailsSheet and closeServerConnectionDetailsSheet", () => {
    const sheetRef = {
      current: { dismiss: jest.fn(), present: jest.fn() },
    } as any;

    let renderer!: TestRenderer.ReactTestRenderer;
    act(() => {
      renderer = TestRenderer.create(
        <ServerConnectionDetailsSheet sheetRef={sheetRef} />,
      );
    });

    act(() => {
      openServerConnectionDetailsSheet();
    });
    expect(sheetRef.current.present).toHaveBeenCalledTimes(1);

    act(() => {
      closeServerConnectionDetailsSheet();
    });
    expect(sheetRef.current.dismiss).toHaveBeenCalledTimes(1);

    act(() => {
      renderer.unmount();
    });
  });
});
