jest.mock("lucide-react-native/dist/esm/icons/database.mjs", () => "Database");
jest.mock("lucide-react-native/dist/esm/icons/server.mjs", () => "Server");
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
    createDynamicScopedStorage: () => ({
      setItem: (k: string, v: string) => mem.set(k, v),
      getItem: (k: string) => mem.get(k) ?? null,
      removeItem: (k: string) => mem.delete(k),
    }),
    getAuthScope: () => "scope",
  };
});

jest.mock("@/config/i18n", () => ({
  __esModule: true,
  default: { t: (k: string) => k },
}));

jest.mock("@/modules/ssl-trust", () => ({
  resolveServerBase: (url: string) => url,
  getCertificateInfo: jest.fn(),
  isCertificateTrusted: jest.fn().mockResolvedValue(false),
  isSSLError: () => false,
  isSslTrustAvailable: () => false,
}));

jest.mock("@/services/local/keys", () => ({
  parseLocalPodcastEpisodeId: () => null,
  parseLocalTrackId: () => null,
}));

const mockPingGet = jest.fn();
jest.mock("@/services/backend/probe", () => {
  const actual = jest.requireActual("@/services/backend/probe");
  return {
    ...actual,
    createBareClient: () => ({ get: mockPingGet }),
  };
});

jest.mock("@/services/jellyfin/auth", () => ({
  authenticateByName: jest.fn(),
}));

jest.mock("@/services/navidrome/auth", () => ({
  nativeLogin: jest.fn(),
}));

jest.mock("@/services/openSubsonic/auth", () => ({
  computeSubsonicToken: async () => "token123",
  encodePasswordParam: (p: string) => `enc:${p}`,
  generateSalt: () => "salt123",
  subsonicAuthParams: () => ({ u: "testuser", t: "tok", s: "salt" }),
  subsonicAuthQuery: () => "u=testuser&t=tok&s=salt",
  isCredentialErrorCode: (code: unknown) =>
    typeof code === "number" && [40, 41, 42, 43, 44].includes(code),
}));

const authState = {
  url: "https://music.example.com",
  username: "testuser",
  password: "password123",
  subsonicSalt: "salt123",
  subsonicToken: "token123",
  serverType: "navidrome",
  useTokenAuth: true,
};

jest.mock("@/stores/auth", () => ({
  useAuthBase: {
    getState: () => authState,
  },
  currentAuthScope: () => "scope",
}));

jest.mock("@/stores/app", () => ({
  useAppBase: {
    getState: () => ({
      maxBitRate: null,
      cellularMaxBitRate: null,
      streamingFormat: "raw",
      cellularStreamingFormat: "same",
    }),
  },
}));

jest.mock("@/stores/offline", () => ({
  __esModule: true,
  default: {
    getState: () => ({
      artworkCache: {},
      artworkAliases: {},
    }),
  },
}));

import { checkNavidromeHealth } from "@/components/auth/ServerStatusIndicator";
import { authenticateRemote } from "@/services/auth/authenticate";
import {
  downloadUrl,
  hlsStreamUrl,
  streamUrl,
} from "@/services/backend/streaming";
import { buildAuthorizationHeader } from "@/services/jellyfin";
import { toListen } from "@/services/listenBrainz/payload";
import openSubsonicApiInstance from "@/services/openSubsonic";
import { artworkUrl } from "@/utils/artwork";
import { USER_AGENT } from "@/utils/userAgent";

describe("TnK Music - Client Identification to Navidrome & Subsonic Servers", () => {
  beforeEach(() => {
    mockPingGet.mockReset();
  });

  describe("USER_AGENT", () => {
    it("identifies outgoing requests as TnK Music", () => {
      expect(USER_AGENT).toMatch(/^TnK Music\//);
      expect(USER_AGENT).not.toMatch(/^Wavio\//);
    });
  });

  describe("OpenSubsonic API client interceptor", () => {
    it("attaches client name 'TnK Music' and TnK Music User-Agent to outgoing Subsonic requests", async () => {
      const headerMap: Record<string, string> = {};
      // biome-ignore lint/suspicious/noExplicitAny: Axios internal request config mock
      const mockRequest: any = {
        params: {},
        baseURL: "",
        headers: {
          set: (name: string, value: string) => {
            headerMap[name] = value;
          },
        },
      };

      // Find the request interceptor handler registered on openSubsonicApiInstance
      // biome-ignore lint/suspicious/noExplicitAny: Axios internal interceptor structure
      const handlers = (openSubsonicApiInstance.interceptors.request as any)
        .handlers;
      expect(handlers.length).toBeGreaterThan(0);

      const interceptor = handlers[0].fulfilled;
      const result = await interceptor(mockRequest);

      // Verify the client parameter 'c' sent to Subsonic / Navidrome
      expect(result.params.c).toBe("TnK Music");
      expect(result.params.c).not.toBe("wavio");
      expect(result.params.c).not.toBe("Wavio");

      // Verify User-Agent header
      expect(headerMap["User-Agent"]).toMatch(/^TnK Music\//);
    });
  });

  describe("Streaming and Download URLs", () => {
    it("streamUrl includes c=TnK%20Music", () => {
      const url = streamUrl("song-42");
      expect(url).toContain("c=TnK%20Music");
      expect(url).not.toContain("c=wavio");
      expect(url).not.toContain("c=Wavio");
      expect(url).toContain("id=song-42");
    });

    it("hlsStreamUrl includes c=TnK%20Music", () => {
      const url = hlsStreamUrl("song-42");
      expect(url).toContain("c=TnK%20Music");
      expect(url).not.toContain("c=wavio");
      expect(url).not.toContain("c=Wavio");
      expect(url).toContain("id=song-42");
    });

    it("downloadUrl includes c=TnK%20Music", () => {
      const url = downloadUrl("song-42");
      expect(url).toContain("c=TnK%20Music");
      expect(url).not.toContain("c=wavio");
      expect(url).not.toContain("c=Wavio");
      expect(url).toContain("id=song-42");
    });
  });

  describe("Artwork URLs", () => {
    it("artworkUrl includes c=TnK%20Music", () => {
      const url = artworkUrl("al-99");
      expect(url).toContain("c=TnK%20Music");
      expect(url).not.toContain("c=wavio");
      expect(url).not.toContain("c=Wavio");
      expect(url).toContain("id=al-99");
    });
  });

  describe("Authentication ping requests", () => {
    it("authenticateRemote sends c='TnK Music' to Navidrome /rest/ping", async () => {
      mockPingGet.mockResolvedValueOnce({
        data: {
          "subsonic-response": {
            status: "ok",
            version: "1.16.1",
            type: "navidrome",
            serverVersion: "0.54.0",
            openSubsonic: true,
          },
        },
      });

      await authenticateRemote(
        "navidrome",
        "https://music.example.com",
        "testuser",
        "password123",
      );

      expect(mockPingGet).toHaveBeenCalled();
      const callArgs = mockPingGet.mock.calls[0];
      const [endpoint, config] = callArgs;
      expect(endpoint).toBe("/rest/ping");
      expect(config.params.c).toBe("TnK Music");
      expect(config.params.c).not.toBe("wavio");
      expect(config.params.c).not.toBe("Wavio");
    });
  });

  describe("Navidrome Server Status Indicator health check", () => {
    const originalFetch = global.fetch;

    afterEach(() => {
      global.fetch = originalFetch;
    });

    it("checkNavidromeHealth ping URL uses c=TnK%20Music", async () => {
      global.fetch = jest.fn().mockResolvedValue({
        status: 200,
        ok: true,
        json: async () => ({
          "subsonic-response": {
            status: "ok",
            version: "1.16.1",
            type: "navidrome",
          },
        }),
      });

      const isHealthy = await checkNavidromeHealth(
        "https://music.tnk21.com",
        2000,
      );
      expect(isHealthy).toBe(true);
      expect(global.fetch).toHaveBeenCalledWith(
        "https://music.tnk21.com/rest/ping.view?v=1.16.1&c=TnK%20Music&f=json",
        expect.anything(),
      );
    });
  });

  describe("Jellyfin Client Identification", () => {
    it("buildAuthorizationHeader uses Client='TnK Music'", () => {
      const authHeader = buildAuthorizationHeader("token-abc");
      expect(authHeader).toContain('Client="TnK Music"');
      expect(authHeader).toContain('Device="TnK Music"');
      expect(authHeader).not.toContain('Client="Wavio"');
    });
  });

  describe("ListenBrainz Client Identification", () => {
    it("toListen identifies media_player and submission_client as TnK Music", () => {
      const listen = toListen(
        {
          listenedAt: 1700000000,
          track: {
            trackName: "Song Title",
            artistName: "Artist Name",
          },
        },
        { includeTimestamp: true },
      );

      expect(listen.track_metadata.additional_info?.media_player).toBe(
        "TnK Music",
      );
      expect(listen.track_metadata.additional_info?.submission_client).toBe(
        "TnK Music",
      );
    });
  });
});
