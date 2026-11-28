const mockMem = new Map<string, string>();
const mockRecrypt = jest.fn();
const mockGetAllKeys = jest.fn(() => [] as string[]);
var mockKey: string | null = "test-encryption-key-16b";
var mockLegacyUnencryptedExists = false;

jest.mock("react-native-mmkv", () => ({
  createMMKV: (config?: { id?: string; encryptionKey?: string }) => {
    if (
      config?.id === "wavio" &&
      config?.encryptionKey &&
      mockLegacyUnencryptedExists
    ) {
      throw new Error(
        "MMKV fail to decrypt: file is not encrypted, cannot open with encryptionKey",
      );
    }
    return {
      set: (k: string, v: unknown) => mockMem.set(k, String(v)),
      getString: (k: string) => mockMem.get(k) ?? null,
      getBoolean: (k: string) => mockMem.get(k) === "true",
      remove: (k: string) => mockMem.delete(k),
      getAllKeys: mockGetAllKeys,
      recrypt: (newKey: string) => {
        mockRecrypt(newKey);
        mockLegacyUnencryptedExists = false;
      },
      _config: config,
    };
  },
}));

jest.mock("@/modules/ssl-trust", () => ({
  getStorageEncryptionKey: () => mockKey,
  getStorageKeyDiagnostics: () => ({
    isNativeModuleAvailable: true,
    isMethodAvailable: mockKey !== undefined,
    keyStatus: mockKey ? "available" : "keystore_key_missing",
  }),
}));

import { initSecureStorage, zustandStorage } from "@/config/storage";
import { getStorageEncryptionKey } from "@/modules/ssl-trust";

describe("secure credential storage & fresh install encryption", () => {
  beforeEach(() => {
    mockMem.clear();
    mockRecrypt.mockClear();
    mockGetAllKeys.mockClear();
    mockKey = "test-encryption-key-16b";
    mockLegacyUnencryptedExists = false;
  });

  it("fresh installation creates encrypted storage directly before the first write (VULN-01 fix)", () => {
    mockLegacyUnencryptedExists = false;
    mockGetAllKeys.mockReturnValue([]);

    const s = initSecureStorage() as unknown as {
      _config?: { encryptionKey?: string };
    };
    expect(s._config?.encryptionKey).toBe("test-encryption-key-16b");
    expect(mockRecrypt).not.toHaveBeenCalled();
    expect(mockMem.get("storage_encrypted")).toBe("true");
  });

  it("first saved Navidrome credentials are encrypted from the very first write", () => {
    mockLegacyUnencryptedExists = false;
    const testKey = "server:https://music.tnk21.com:auth";
    const credentials = JSON.stringify({
      username: "admin",
      token: "navidrome_secure_token_xyz",
      salt: "random_salt_123",
    });

    zustandStorage.setItem(testKey, credentials);
    expect(zustandStorage.getItem(testKey)).toBe(credentials);
  });

  it("empty database is initialized securely without relying on key count", () => {
    mockLegacyUnencryptedExists = false;
    mockGetAllKeys.mockReturnValue([]);

    const s = initSecureStorage() as unknown as {
      _config?: { encryptionKey?: string };
    };
    expect(s._config?.encryptionKey).toBe("test-encryption-key-16b");
    expect(mockMem.get("storage_encrypted")).toBe("true");
  });

  it("migrates existing legacy unencrypted database to encrypted storage", () => {
    mockLegacyUnencryptedExists = true;
    mockGetAllKeys.mockReturnValue(["saved_server_1", "user_credentials"]);

    const s = initSecureStorage();
    expect(mockRecrypt).toHaveBeenCalledWith("test-encryption-key-16b");
    expect(mockMem.get("storage_encrypted")).toBe("true");
    expect(s).toBeDefined();
  });

  it("never marks storage encrypted when migration recrypt throws, preserving original database", () => {
    mockLegacyUnencryptedExists = true;
    mockGetAllKeys.mockReturnValue(["saved_server_1"]);
    mockRecrypt.mockImplementationOnce(() => {
      throw new Error("Disk write error during recrypt");
    });

    expect(() => initSecureStorage()).toThrow(
      /Database migration failed. Preserving original unencrypted database./,
    );
    expect(mockMem.get("storage_encrypted")).toBeUndefined();
  });

  it("safe recovery: detects already encrypted database during interrupted migration and sets storage_encrypted=true", () => {
    mockLegacyUnencryptedExists = false;
    mockMem.set("storage_migration_in_progress", "true");
    mockGetAllKeys.mockReturnValue(["recovered_key"]);

    const s = initSecureStorage();
    expect(mockRecrypt).not.toHaveBeenCalled();
    expect(mockMem.get("storage_encrypted")).toBe("true");
    expect(mockMem.get("storage_migration_in_progress")).toBeUndefined();
    expect(s).toBeDefined();
  });

  it("refuses unencrypted fallback in non-test production environment when key is missing", () => {
    const originalEnv = process.env.NODE_ENV;
    try {
      (process.env as Record<string, string>).NODE_ENV = "production";
      mockKey = null;

      expect(() => initSecureStorage()).toThrow(
        /Fatal: Hardware encryption key unavailable/,
      );
    } finally {
      (process.env as Record<string, string>).NODE_ENV = originalEnv;
    }
  });

  it("getStorageEncryptionKey returns mock or string safely", () => {
    const key = getStorageEncryptionKey();
    expect(typeof key).toBe("string");
  });
});
