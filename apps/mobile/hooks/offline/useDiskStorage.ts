import { useEffect, useState } from "react";

export function useDiskStorage() {
  const [diskStats, setDiskStats] = useState<{ free: number; total: number }>({
    free: 0,
    total: 0,
  });

  useEffect(() => {
    let cancelled = false;
    async function loadStats() {
      try {
        const { getFreeDiskStorageAsync, getTotalDiskCapacityAsync } =
          await import("expo-file-system/legacy");
        const [free, total] = await Promise.all([
          getFreeDiskStorageAsync().catch(() => 0),
          getTotalDiskCapacityAsync().catch(() => 0),
        ]);
        if (!cancelled) {
          setDiskStats({ free, total });
        }
      } catch {
        if (!cancelled) {
          setDiskStats({ free: 0, total: 0 });
        }
      }
    }
    loadStats();
    return () => {
      cancelled = true;
    };
  }, []);

  return diskStats;
}
