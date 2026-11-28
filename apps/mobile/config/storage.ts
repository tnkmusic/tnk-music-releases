import { AppState } from "react-native";
import { createMMKV, type MMKV } from "react-native-mmkv";
import type {
  PersistStorage,
  StateStorage,
  StorageValue,
} from "zustand/middleware";
import {
  getStorageEncryptionKey,
  getStorageKeyDiagnostics,
} from "@/modules/ssl-trust";
import {
  type BackgroundTimer,
  clearBackgroundTimer,
  setBackgroundTimeout,
} from "@/services/backgroundTimer";

export function initSecureStorage(): MMKV {
  const encryptionKey = getStorageEncryptionKey();
  if (!encryptionKey) {
    if (process.env.NODE_ENV === "test") {
      return createMMKV({ id: "wavio" });
    }
    const diag = getStorageKeyDiagnostics();
    console.error(
      `[storage] Fatal: Hardware encryption key unavailable (${diag.keyStatus}). Refusing unencrypted fallback in production.`,
    );
    if (__DEV__ && diag.keyStatus === "native_method_missing") {
      throw new Error(
        "[storage] Fatal: Native method getStorageEncryptionKey is missing in the installed development binary (native_method_missing). " +
          "A native Android rebuild is required because native Kotlin code in modules/ssl-trust was added/updated. " +
          "Please rebuild and reinstall the development APK with: bun run mobile:android",
      );
    }
    throw new Error(
      `[storage] Fatal: Hardware encryption key unavailable (${diag.keyStatus}). Refusing unencrypted fallback in production.`,
    );
  }

  try {
    const metaStorage = createMMKV({ id: "wavio_storage_meta" });
    const isEncrypted = metaStorage.getBoolean("storage_encrypted");

    // 1. Fast path: storage is already verified and marked encrypted
    if (isEncrypted) {
      return createMMKV({
        id: "wavio",
        encryptionKey,
      });
    }

    // 2. Safe recovery path for interrupted migrations
    const migrationInProgress = metaStorage.getBoolean(
      "storage_migration_in_progress",
    );
    if (migrationInProgress) {
      try {
        const recoveredStorage = createMMKV({ id: "wavio", encryptionKey });
        // Verify database is functional and decryptable without relying on key count
        recoveredStorage.getAllKeys();
        metaStorage.set("storage_encrypted", true);
        metaStorage.remove("storage_migration_in_progress");
        return recoveredStorage;
      } catch {
        // Interrupted before recrypt could finish; fall through to legacy migration
      }
    }

    // 3. Primary path: attempt to open/create directly using encryptionKey.
    // - On a fresh install, this creates the database encrypted from byte 0 (VULN-01 fix).
    // - On an empty database, this succeeds securely without needing keys to exist.
    // - On an existing unencrypted legacy database, MMKV fails to decrypt and throws, routing to migration.
    try {
      const secureStorage = createMMKV({ id: "wavio", encryptionKey });
      // Probe to verify that the instance is operational
      secureStorage.getAllKeys();
      metaStorage.set("storage_encrypted", true);
      return secureStorage;
    } catch {
      // Opening with encryptionKey failed -> existing unencrypted legacy database exists on disk
      try {
        const legacyStorage = createMMKV({ id: "wavio" });
        metaStorage.set("storage_migration_in_progress", true);
        legacyStorage.recrypt(encryptionKey);
        metaStorage.remove("storage_migration_in_progress");
        metaStorage.set("storage_encrypted", true);
        return legacyStorage;
      } catch (migrationErr) {
        metaStorage.remove("storage_migration_in_progress");
        console.error(
          "[storage] Migration to encrypted storage failed, preserving original database:",
          migrationErr,
        );
        // Crucial: never mark storage encrypted when migration fails
        throw new Error(
          "[storage] Database migration failed. Preserving original unencrypted database.",
        );
      }
    }
  } catch (err) {
    if (String(err).includes("Database migration failed")) {
      throw err;
    }
    console.error(
      "[storage] Fatal: Encrypted storage initialization failed:",
      err,
    );
    if (process.env.NODE_ENV === "test") {
      return createMMKV({ id: "wavio" });
    }
    throw err;
  }
}

export const storage = initSecureStorage();

export const zustandStorage: StateStorage = {
  setItem: (name, value) => {
    return storage.set(name, value);
  },
  getItem: (name) => {
    const value = storage.getString(name);
    return value ?? null;
  },
  removeItem: (name) => {
    return storage.remove(name);
  },
};

export const createScopedStorage = (scope: string): StateStorage => ({
  setItem: (name, value) => {
    return storage.set(`${scope}:${name}`, value);
  },
  getItem: (name) => {
    const value = storage.getString(`${scope}:${name}`);
    return value ?? null;
  },
  removeItem: (name) => {
    return storage.remove(`${scope}:${name}`);
  },
});

// On a (server, user) switch the app resets every scoped store in memory before
// rehydrating it from the incoming scope's bucket. zustand's persist middleware
// writes on *every* `set`, so those resets would flush initial state into the
// incoming scope's key — destroying the very data the rehydrate that follows is
// about to read (rehydrate itself only reads, so it never gets it back). Writes
// are suspended for the duration of the reset pass instead; reads stay live.
let scopedWritesSuspended = false;

export const withScopedWritesSuspended = <T>(reset: () => T): T => {
  scopedWritesSuspended = true;
  try {
    return reset();
  } finally {
    scopedWritesSuspended = false;
  }
};

// Resolves the scope on every call so persisted stores follow the active
// server. createJSONStorage caches its storage instance, so a one-shot
// `createScopedStorage(scope)` snapshots whichever scope was active at
// middleware init — switching servers would then keep reading/writing the
// previous server's bucket.
export const createDynamicScopedStorage = (
  getScope: () => string,
): StateStorage => ({
  setItem: (name, value) => {
    if (scopedWritesSuspended) return;
    return storage.set(`${getScope()}:${name}`, value);
  },
  getItem: (name) => {
    const value = storage.getString(`${getScope()}:${name}`);
    return value ?? null;
  },
  removeItem: (name) => {
    if (scopedWritesSuspended) return;
    return storage.remove(`${getScope()}:${name}`);
  },
});

// zustand's persist middleware stringifies the whole partialized store on every
// `set`, which is ruinous for a store that holds thousands of entries and is
// written once per download event (issue #205). This coalesces those writes
// into one serialization per `delayMs`. The key is resolved when the write is
// *issued*, not when it lands, so a write pending across a server switch still
// goes to the scope it belongs to. Anything that enumerates or deletes raw keys
// must call flushPendingScopedWrites() first, or it sees a stale value / has a
// late flush write over it.
const pendingFlushers = new Set<() => void>();

export const flushPendingScopedWrites = () => {
  for (const flush of [...pendingFlushers]) flush();
};

let flushOnBackgroundRegistered = false;

const registerFlushOnBackground = () => {
  if (flushOnBackgroundRegistered) return;
  flushOnBackgroundRegistered = true;
  AppState.addEventListener("change", (status) => {
    if (status !== "active") flushPendingScopedWrites();
  });
};

// For writers outside this module that coalesce their own writes (the React
// Query persister), so the background flush and flushPendingScopedWrites()
// reach them too.
export const registerPendingFlusher = (flush: () => void): (() => void) => {
  registerFlushOnBackground();
  pendingFlushers.add(flush);
  return () => {
    pendingFlushers.delete(flush);
  };
};

export const createThrottledScopedJSONStorage = <S>(
  getScope: () => string,
  delayMs: number,
): PersistStorage<S> => {
  let pending: { key: string; value: StorageValue<S> } | null = null;
  let timer: BackgroundTimer | null = null;

  const flush = () => {
    if (timer) {
      clearBackgroundTimer(timer);
      timer = null;
    }
    pendingFlushers.delete(flush);
    if (!pending) return;
    const { key, value } = pending;
    pending = null;
    storage.set(key, JSON.stringify(value));
  };

  registerFlushOnBackground();

  return {
    setItem: (name, value) => {
      if (scopedWritesSuspended) return;
      const key = `${getScope()}:${name}`;
      if (pending && pending.key !== key) flush();
      pending = { key, value };
      pendingFlushers.add(flush);
      if (!timer) timer = setBackgroundTimeout(flush, delayMs);
    },
    getItem: (name) => {
      const key = `${getScope()}:${name}`;
      if (pending?.key === key) flush();
      const value = storage.getString(key);
      return value ? (JSON.parse(value) as StorageValue<S>) : null;
    },
    removeItem: (name) => {
      if (scopedWritesSuspended) return;
      const key = `${getScope()}:${name}`;
      if (pending?.key === key) pending = null;
      storage.remove(key);
    },
  };
};

// Scope derivation lives in config/authScope.ts, kept free of native imports so
// tests and the migration helpers can use the real formula. Resolve the active
// session's scope with `currentAuthScope()` (stores/auth.ts).

// The persisted React Query cache: one key per query,
// `<scope>:wavio-rq:<queryHash>` (see config/queryPersister.ts), namespaced per
// (server, user) so switching servers never bleeds another server's cached
// responses into the UI.
export const scopedQueryCachePrefix = (scope: string) => `${scope}:wavio-rq:`;

// When the scope's cache was last restored — what its 7-day expiry counts from.
export const scopedQueryCacheTouchedKey = (scope: string) =>
  `${scope}:wavio-rq-touched`;

// The single-blob layout the per-query keys replaced; migrated on first restore.
export const scopedLegacyQueryCacheKey = (scope: string) =>
  `${scope}:wavio-rq-cache`;
