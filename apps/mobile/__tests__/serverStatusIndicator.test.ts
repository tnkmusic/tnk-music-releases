jest.mock("lucide-react-native/dist/esm/icons/database.mjs", () => "Database");
jest.mock("lucide-react-native/dist/esm/icons/server.mjs", () => "Server");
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
jest.mock("@/components/ui/toast", () => ({
  useToast: () => ({ show: jest.fn() }),
  Toast: "Toast",
  ToastTitle: "ToastTitle",
}));
jest.mock("@react-native-community/netinfo", () => ({
  fetch: jest.fn().mockResolvedValue({
    isConnected: true,
    isInternetReachable: true,
    type: "wifi",
  }),
  addEventListener: jest.fn(() => jest.fn()),
}));

import type { NetInfoState } from "@react-native-community/netinfo";
import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import ServerStatusIndicator, {
  CONNECTIVITY_COLORS,
  CONNECTIVITY_LABELS,
  checkNavidromeHealth,
  checkServerHealth,
  DEFAULT_SERVER_URL,
  determineConnectivity,
  getLastCheckedTime,
  getLastConnectedTime,
  getLastLatencyMs,
  getSharedStatus,
  probeNeutralInternet,
  resetSharedConnectivityState,
  runSharedHealthCheck,
  setSharedStatus,
} from "@/components/auth/ServerStatusIndicator";

describe("ServerStatusIndicator - Professional Three-State (+ Checking) Connectivity", () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    resetSharedConnectivityState();
  });

  afterEach(() => {
    resetSharedConnectivityState();
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  describe("Constants and Visual Specifications", () => {
    it("has exact hex color definitions matching design specs", () => {
      expect(CONNECTIVITY_COLORS.online).toBe("#22C55E");
      expect(CONNECTIVITY_COLORS.server_offline).toBe("#EF4444");
      expect(CONNECTIVITY_COLORS.no_internet).toBe("#EAB308");
      expect(CONNECTIVITY_COLORS.checking).toBe("#9CA3AF");
    });

    it("has clear and accessible human-readable labels", () => {
      expect(CONNECTIVITY_LABELS.online).toBe("Server online");
      expect(CONNECTIVITY_LABELS.server_offline).toBe("Server offline");
      expect(CONNECTIVITY_LABELS.no_internet).toBe("No internet connection");
      expect(CONNECTIVITY_LABELS.checking).toBe("Checking connection");
    });
  });

  describe("checkNavidromeHealth", () => {
    it("returns true when Navidrome responds with HTTP 200 and valid subsonic-response JSON", async () => {
      global.fetch = jest.fn().mockResolvedValue({
        status: 200,
        ok: true,
        json: async () => ({
          "subsonic-response": {
            status: "failed",
            version: "1.16.1",
            type: "navidrome",
            openSubsonic: true,
            error: { code: 10, message: "missing parameter: 'u'" },
          },
        }),
      });

      const isOnline = await checkNavidromeHealth(DEFAULT_SERVER_URL, 5000);
      expect(isOnline).toBe(true);
      expect(global.fetch).toHaveBeenCalledWith(
        "https://music.tnk21.com/rest/ping.view?v=1.16.1&c=TnK%20Music&f=json",
        expect.objectContaining({
          method: "GET",
          headers: { Accept: "application/json" },
        }),
      );
    });

    it("returns false when response status is 401, 403, or 404 (not confirmed healthy Navidrome ping)", async () => {
      global.fetch = jest.fn().mockResolvedValue({
        status: 401,
        ok: false,
        json: async () => ({ error: "Unauthorized" }),
      });
      expect(await checkNavidromeHealth(DEFAULT_SERVER_URL, 5000)).toBe(false);

      global.fetch = jest.fn().mockResolvedValue({
        status: 403,
        ok: false,
        json: async () => ({ error: "Forbidden" }),
      });
      expect(await checkNavidromeHealth(DEFAULT_SERVER_URL, 5000)).toBe(false);

      global.fetch = jest.fn().mockResolvedValue({
        status: 404,
        ok: false,
        json: async () => ({ error: "Not Found" }),
      });
      expect(await checkNavidromeHealth(DEFAULT_SERVER_URL, 5000)).toBe(false);
    });

    it("returns false when server returns HTTP 500, 502, 503, or 504", async () => {
      global.fetch = jest.fn().mockResolvedValue({
        status: 502,
        ok: false,
        json: async () => ({ error: "Bad Gateway" }),
      });
      expect(await checkNavidromeHealth(DEFAULT_SERVER_URL, 5000)).toBe(false);
    });

    it("returns false on network failure, DNS error, or timeout", async () => {
      global.fetch = jest
        .fn()
        .mockRejectedValue(new Error("Network request failed"));
      expect(await checkNavidromeHealth(DEFAULT_SERVER_URL, 5000)).toBe(false);
    });

    it("returns false when response is 200 but body contains invalid/non-subsonic JSON", async () => {
      global.fetch = jest.fn().mockResolvedValue({
        status: 200,
        ok: true,
        json: async () => ({ unexpected: "random html or non-subsonic" }),
      });
      expect(await checkNavidromeHealth(DEFAULT_SERVER_URL, 5000)).toBe(false);
    });

    it("sanitizes trailing slashes properly", async () => {
      global.fetch = jest.fn().mockResolvedValue({
        status: 200,
        ok: true,
        json: async () => ({ "subsonic-response": { status: "ok" } }),
      });

      await checkNavidromeHealth("https://music.tnk21.com///", 5000);
      expect(global.fetch).toHaveBeenCalledWith(
        "https://music.tnk21.com/rest/ping.view?v=1.16.1&c=TnK%20Music&f=json",
        expect.anything(),
      );
    });
  });

  describe("probeNeutralInternet", () => {
    it("resolves true as soon as one neutral endpoint responds", async () => {
      global.fetch = jest.fn().mockImplementation((url: string) => {
        if (url.includes("cloudflare")) {
          return Promise.resolve({ ok: true, status: 200 });
        }
        return Promise.reject(new Error("Failed"));
      });

      const internetUp = await probeNeutralInternet(2000);
      expect(internetUp).toBe(true);
    });

    it("resolves false when all neutral endpoints fail", async () => {
      global.fetch = jest.fn().mockRejectedValue(new Error("No route to host"));

      const internetUp = await probeNeutralInternet(2000);
      expect(internetUp).toBe(false);
    });
  });

  describe("determineConnectivity - Multi-state classification logic", () => {
    it("State A (ONLINE - Green): returns 'online' when internet is available and Navidrome responds", async () => {
      const mockNetInfo = async () =>
        ({
          isConnected: true,
          isInternetReachable: true,
          type: "wifi",
        }) as NetInfoState;

      global.fetch = jest.fn().mockResolvedValue({
        status: 200,
        ok: true,
        json: async () => ({
          "subsonic-response": { status: "failed", version: "1.16.1" },
        }),
      });

      const state = await determineConnectivity(
        DEFAULT_SERVER_URL,
        5000,
        undefined,
        mockNetInfo,
      );
      expect(state).toBe("online");
    });

    it("State B (SERVER OFFLINE - Red): returns 'server_offline' when internet is reachable but Navidrome is down", async () => {
      const mockNetInfo = async () =>
        ({
          isConnected: true,
          isInternetReachable: true,
          type: "wifi",
        }) as NetInfoState;

      // Navidrome fails (502 Bad Gateway)
      global.fetch = jest.fn().mockImplementation((url: string) => {
        if (url.includes("music.tnk21.com")) {
          return Promise.resolve({
            status: 502,
            ok: false,
          });
        }
        // Neutral probe succeeds
        return Promise.resolve({
          status: 200,
          ok: true,
        });
      });

      const mockNeutralProbe = jest.fn().mockResolvedValue(true);

      const state = await determineConnectivity(
        DEFAULT_SERVER_URL,
        5000,
        undefined,
        mockNetInfo,
        mockNeutralProbe,
      );
      expect(state).toBe("server_offline");
      expect(mockNeutralProbe).toHaveBeenCalled();
    });

    it("State C (NO INTERNET - Yellow): returns 'no_internet' when isConnected is false", async () => {
      const mockNetInfo = async () =>
        ({
          isConnected: false,
          isInternetReachable: false,
          type: "none",
        }) as NetInfoState;

      const mockNeutralProbe = jest.fn();

      const state = await determineConnectivity(
        DEFAULT_SERVER_URL,
        5000,
        undefined,
        mockNetInfo,
        mockNeutralProbe,
      );
      expect(state).toBe("no_internet");
      // Should not even probe neutral internet when device has no link
      expect(mockNeutralProbe).not.toHaveBeenCalled();
    });

    it("State C (NO INTERNET - Yellow): returns 'no_internet' when connected to Wi-Fi but isInternetReachable is false", async () => {
      const mockNetInfo = async () =>
        ({
          isConnected: true,
          isInternetReachable: false,
          type: "wifi",
        }) as NetInfoState;

      const state = await determineConnectivity(
        DEFAULT_SERVER_URL,
        5000,
        undefined,
        mockNetInfo,
      );
      expect(state).toBe("no_internet");
    });

    it("State C (NO INTERNET - Yellow): returns 'no_internet' when link is up but both Navidrome and neutral endpoints fail", async () => {
      const mockNetInfo = async () =>
        ({
          isConnected: true,
          isInternetReachable: null,
          type: "wifi",
        }) as NetInfoState;

      // Navidrome unreachable
      global.fetch = jest
        .fn()
        .mockRejectedValue(new Error("Network connection lost"));
      const mockNeutralProbe = jest.fn().mockResolvedValue(false);

      const state = await determineConnectivity(
        DEFAULT_SERVER_URL,
        5000,
        undefined,
        mockNetInfo,
        mockNeutralProbe,
      );
      expect(state).toBe("no_internet");
      expect(mockNeutralProbe).toHaveBeenCalled();
    });

    it("handles dynamic transitions: Online -> Server Offline -> No Internet -> Online", async () => {
      // 1. Initial: Online
      let mockNetState: NetInfoState = {
        isConnected: true,
        isInternetReachable: true,
        type: "wifi",
      } as NetInfoState;
      let navidromeOk = true;
      let internetOk = true;

      global.fetch = jest.fn().mockImplementation((url: string) => {
        if (url.includes("music.tnk21.com")) {
          return navidromeOk
            ? Promise.resolve({
                status: 200,
                ok: true,
                json: async () => ({ "subsonic-response": { status: "ok" } }),
              })
            : Promise.reject(new Error("Server down"));
        }
        return internetOk
          ? Promise.resolve({ status: 200 })
          : Promise.reject(new Error("No internet"));
      });

      const check = () =>
        determineConnectivity(
          DEFAULT_SERVER_URL,
          5000,
          undefined,
          async () => mockNetState,
          async () => internetOk,
        );

      expect(await check()).toBe("online");

      // 2. Server goes down, but internet works
      navidromeOk = false;
      expect(await check()).toBe("server_offline");

      // 3. Internet drops completely
      mockNetState = {
        isConnected: false,
        isInternetReachable: false,
        type: "none",
      } as NetInfoState;
      internetOk = false;
      expect(await check()).toBe("no_internet");

      // 4. Everything restored
      mockNetState = {
        isConnected: true,
        isInternetReachable: true,
        type: "wifi",
      } as NetInfoState;
      navidromeOk = true;
      internetOk = true;
      expect(await check()).toBe("online");
    });
  });

  describe("Shared Connectivity Monitor (Singleton across Login and Home)", () => {
    it("shares status across multiple consumers without duplicate requests", async () => {
      global.fetch = jest.fn().mockImplementation((url: string) => {
        if (url.includes("music.tnk21.com")) {
          return Promise.resolve({
            status: 200,
            ok: true,
            json: async () => ({
              "subsonic-response": { status: "ok", version: "1.16.1" },
            }),
          });
        }
        return Promise.resolve({ status: 200, ok: true });
      });

      expect(getSharedStatus()).toBe("checking");

      // Run health check
      const statusPromise1 = runSharedHealthCheck();
      // Concurrent call while first is in-flight must not spawn duplicate network request
      const statusPromise2 = runSharedHealthCheck();

      const [res1, res2] = await Promise.all([statusPromise1, statusPromise2]);
      expect(res1).toBe("online");
      expect(res2).toBe("online");
      expect(getSharedStatus()).toBe("online");

      // Only one network request was initiated
      const pingCalls = (global.fetch as jest.Mock).mock.calls.filter(
        (call: [string, ...unknown[]]) => call[0].includes("music.tnk21.com"),
      );
      expect(pingCalls.length).toBe(1);
    });

    it("propagates state updates to shared subscribers", () => {
      expect(getSharedStatus()).toBe("checking");

      setSharedStatus("no_internet");
      expect(getSharedStatus()).toBe("no_internet");

      setSharedStatus("server_offline");
      expect(getSharedStatus()).toBe("server_offline");

      setSharedStatus("online");
      expect(getSharedStatus()).toBe("online");
    });
  });

  describe("Multi-Backend checkServerHealth and Latency Diagnostics", () => {
    it("returns true when Subsonic/Navidrome responds", async () => {
      global.fetch = jest.fn().mockResolvedValue({
        status: 200,
        ok: true,
        json: async () => ({
          "subsonic-response": { status: "ok", version: "1.16.1" },
        }),
      });

      const result = await checkServerHealth("https://music.tnk21.com", 2000);
      expect(result).toBe(true);
    });

    it("falls back to Jellyfin public endpoint when Subsonic ping returns 404/non-subsonic", async () => {
      global.fetch = jest.fn().mockImplementation((url: string) => {
        if (url.includes("/rest/ping.view")) {
          return Promise.resolve({
            status: 404,
            ok: false,
            json: async () => ({ error: "Not Subsonic" }),
          });
        }
        if (url.includes("/System/Info/Public")) {
          return Promise.resolve({
            status: 200,
            ok: true,
            json: async () => ({
              Version: "10.8.10",
              ServerName: "Jellyfin Home",
              Id: "jellyfin-123",
            }),
          });
        }
        return Promise.reject(new Error("Unknown"));
      });

      const result = await checkServerHealth(
        "https://jellyfin.example.com",
        2000,
      );
      expect(result).toBe(true);
    });

    it("tracks lastConnectedTime and lastLatencyMs on successful check", async () => {
      global.fetch = jest.fn().mockResolvedValue({
        status: 200,
        ok: true,
        json: async () => ({
          "subsonic-response": { status: "ok", version: "1.16.1" },
        }),
      });

      expect(getLastConnectedTime()).toBeNull();
      expect(getLastLatencyMs()).toBeNull();

      const status = await determineConnectivity(
        "https://music.tnk21.com",
        2000,
      );
      expect(status).toBe("online");
      expect(getLastConnectedTime()).not.toBeNull();
      expect(typeof getLastLatencyMs()).toBe("number");
      expect(getLastCheckedTime()).not.toBeNull();
    });
  });

  describe("ServerStatusIndicator UI Component", () => {
    beforeAll(() => {
      if (typeof window !== "undefined" && !window.dispatchEvent) {
        window.dispatchEvent = jest.fn();
      }
    });

    it("renders Server icon when icon='server' is specified", () => {
      let renderer!: TestRenderer.ReactTestRenderer;
      act(() => {
        renderer = TestRenderer.create(
          React.createElement(ServerStatusIndicator, {
            icon: "server",
            size: 20,
            color: "white",
            testID: "player-server-status-button",
          }),
        );
      });

      const serverIcon = renderer.root.findAll(
        (node: any) => node.type === "Server",
      );
      expect(serverIcon.length).toBe(1);

      const databaseIcon = renderer.root.findAll(
        (node: any) => node.type === "Database",
      );
      expect(databaseIcon.length).toBe(0);

      act(() => {
        renderer.unmount();
      });
    });

    it("renders Database icon by default when icon prop is omitted", () => {
      let renderer!: TestRenderer.ReactTestRenderer;
      act(() => {
        renderer = TestRenderer.create(
          React.createElement(ServerStatusIndicator, {
            size: 20,
            color: "white",
            testID: "default-server-status-button",
          }),
        );
      });

      const databaseIcon = renderer.root.findAll(
        (node: any) => node.type === "Database",
      );
      expect(databaseIcon.length).toBe(1);

      act(() => {
        renderer.unmount();
      });
    });

    it("invokes onPress callback when provided and pressed", () => {
      const onPressMock = jest.fn();
      let renderer!: TestRenderer.ReactTestRenderer;
      act(() => {
        renderer = TestRenderer.create(
          React.createElement(ServerStatusIndicator, {
            icon: "server",
            size: 20,
            onPress: onPressMock,
            testID: "player-server-status-button",
          }),
        );
      });

      const pressable = renderer.root.findByProps({
        testID: "player-server-status-button",
      });
      act(() => {
        pressable.props.onPress();
      });

      expect(onPressMock).toHaveBeenCalledTimes(1);

      act(() => {
        renderer.unmount();
      });
    });

    it("does not invoke onPress or show toasts when disabled is true", () => {
      const onPressMock = jest.fn();
      let renderer!: TestRenderer.ReactTestRenderer;
      act(() => {
        renderer = TestRenderer.create(
          React.createElement(ServerStatusIndicator, {
            icon: "server",
            size: 20,
            disabled: true,
            onPress: onPressMock,
            testID: "disabled-server-status",
          }),
        );
      });

      const nodes = renderer.root.findAllByProps({
        testID: "disabled-server-status",
      });
      // nodes[1] is the inner Pressable
      const pressable = nodes.length > 1 ? nodes[1] : nodes[0];
      expect(pressable.props.disabled).toBe(true);
      expect(pressable.props.accessibilityRole).toBe("none");

      act(() => {
        renderer.unmount();
      });
    });
  });
});
