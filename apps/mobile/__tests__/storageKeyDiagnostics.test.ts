let mockNativeInstance: Record<string, unknown> | null = null;

jest.mock("expo", () => ({
  requireOptionalNativeModule: jest.fn(() => mockNativeInstance),
}));

type StorageKeyDiagnostics =
  import("@/modules/ssl-trust").StorageKeyDiagnostics;

describe("Hardware Storage Key Diagnostics & Retrieval", () => {
  beforeEach(() => {
    mockNativeInstance = null;
    jest.resetModules();
  });

  it("detects native_module_missing when Native is null", () => {
    mockNativeInstance = null;
    let diag: StorageKeyDiagnostics = {} as StorageKeyDiagnostics;
    let key: string | null = null;

    jest.isolateModules(() => {
      const sslTrust = require("@/modules/ssl-trust");
      diag = sslTrust.getStorageKeyDiagnostics();
      key = sslTrust.getStorageEncryptionKey();
    });

    expect(diag.keyStatus).toBe("native_module_missing");
    expect(diag.isNativeModuleAvailable).toBe(false);
    expect(diag.isMethodAvailable).toBe(false);
    expect(key).toBeNull();
  });

  it("detects native_method_missing when getStorageEncryptionKey is undefined on Native", () => {
    mockNativeInstance = {
      initTrustStore: jest.fn(),
    };
    let diag: StorageKeyDiagnostics = {} as StorageKeyDiagnostics;
    let key: string | null = null;

    jest.isolateModules(() => {
      const sslTrust = require("@/modules/ssl-trust");
      diag = sslTrust.getStorageKeyDiagnostics();
      key = sslTrust.getStorageEncryptionKey();
    });

    expect(diag.keyStatus).toBe("native_method_missing");
    expect(diag.isNativeModuleAvailable).toBe(true);
    expect(diag.isMethodAvailable).toBe(false);
    expect(key).toBeNull();
  });

  it("detects keystore_key_missing when native method returns null or empty string", () => {
    mockNativeInstance = {
      getStorageEncryptionKey: jest.fn(() => ""),
    };
    let diag: StorageKeyDiagnostics = {} as StorageKeyDiagnostics;
    let key: string | null = null;

    jest.isolateModules(() => {
      const sslTrust = require("@/modules/ssl-trust");
      diag = sslTrust.getStorageKeyDiagnostics();
      key = sslTrust.getStorageEncryptionKey();
    });

    expect(diag.keyStatus).toBe("keystore_key_missing");
    expect(diag.isNativeModuleAvailable).toBe(true);
    expect(diag.isMethodAvailable).toBe(true);
    expect(key).toBeNull();
  });

  it("detects keystore_error when native method throws an exception", () => {
    mockNativeInstance = {
      getStorageEncryptionKey: jest.fn(() => {
        throw new Error("KeyStore locked by device credentials");
      }),
    };
    let diag: StorageKeyDiagnostics = {} as StorageKeyDiagnostics;
    let key: string | null = null;

    jest.isolateModules(() => {
      const sslTrust = require("@/modules/ssl-trust");
      diag = sslTrust.getStorageKeyDiagnostics();
      key = sslTrust.getStorageEncryptionKey();
    });

    expect(diag.keyStatus).toBe("keystore_error");
    expect(diag.errorDetail).toBe("KeyStore locked by device credentials");
    expect(key).toBeNull();
  });

  it("returns key and available status when native method returns a valid hex key", () => {
    mockNativeInstance = {
      getStorageEncryptionKey: jest.fn(
        () => "e4a2b9c8d7e6f5a4b3c2d1e0f9a8b7c6",
      ),
    };
    let diag: StorageKeyDiagnostics = {} as StorageKeyDiagnostics;
    let key: string | null = null;

    jest.isolateModules(() => {
      const sslTrust = require("@/modules/ssl-trust");
      diag = sslTrust.getStorageKeyDiagnostics();
      key = sslTrust.getStorageEncryptionKey();
    });

    expect(diag.keyStatus).toBe("available");
    expect(diag.isNativeModuleAvailable).toBe(true);
    expect(diag.isMethodAvailable).toBe(true);
    expect(key).toBe("e4a2b9c8d7e6f5a4b3c2d1e0f9a8b7c6");
  });
});
