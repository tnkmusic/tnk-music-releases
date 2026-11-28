const mockGet = jest.fn();

jest.mock("axios", () => {
  const instance = {
    get: (...args: unknown[]) => mockGet(...args),
  };

  return {
    __esModule: true,
    default: {
      create: () => instance,
    },
  };
});

import {
  checkUpdateServerHealth,
  fetchStableManifest,
  UPDATE_HEALTH_URL,
  UPDATE_SERVER_URL,
} from "@/services/appUpdate/server";

const validManifest = {
  channel: "stable",
  version: "1.5.0",
  releaseNotes: "Performance improvements.",
  assets: [
    {
      abi: "arm64-v8a",
      filename: "tnk-music-1.5.0-arm64-v8a.apk",
      size: 150000000,
      sha256: "a".repeat(64),
      url: "https://updates.tnk21.com/stable/tnk-music-1.5.0-arm64-v8a.apk",
    },
  ],
};

beforeEach(() => {
  mockGet.mockReset();
});

describe("appUpdate/server", () => {
  it("requests the official stable manifest URL", async () => {
    mockGet.mockResolvedValue({ data: validManifest });

    await fetchStableManifest();

    expect(mockGet).toHaveBeenCalledWith(UPDATE_SERVER_URL);
    expect(UPDATE_SERVER_URL).toBe(
      "https://updates.tnk21.com/stable/latest.json",
    );
  });

  it("returns a validated stable manifest", async () => {
    mockGet.mockResolvedValue({ data: validManifest });

    await expect(fetchStableManifest()).resolves.toEqual(validManifest);
  });

  it("rejects an invalid server manifest", async () => {
    mockGet.mockResolvedValue({
      data: { ...validManifest, channel: "beta" },
    });

    await expect(fetchStableManifest()).rejects.toThrow(
      "Unsupported update channel",
    );
  });

  it("propagates a server connection failure for backup handling", async () => {
    mockGet.mockRejectedValue(new Error("Network Error"));

    await expect(fetchStableManifest()).rejects.toThrow("Network Error");
  });

  it("reports healthy when health endpoint responds 200", async () => {
    mockGet.mockResolvedValue({ status: 200, data: "ok" });

    await expect(checkUpdateServerHealth()).resolves.toBe(true);
    expect(mockGet).toHaveBeenCalledWith(
      UPDATE_HEALTH_URL,
      expect.objectContaining({ timeout: 5000 }),
    );
  });

  it("reports unavailable when health check fails", async () => {
    mockGet.mockRejectedValue(new Error("Timeout"));

    await expect(checkUpdateServerHealth()).resolves.toBe(false);
  });
});
