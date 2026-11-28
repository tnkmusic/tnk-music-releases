import axios from "axios";
import {
  parseStableManifest,
  type StableManifest,
} from "@/services/appUpdate/manifest";

export const UPDATE_SERVER_URL = "https://updates.tnk21.com/stable/latest.json";

export const UPDATE_HEALTH_URL = "https://updates.tnk21.com/health.txt";

const updateServer = axios.create({
  timeout: 10000,
  headers: {
    Accept: "application/json",
    "User-Agent": "TnKMusic-Updater",
  },
});

export async function fetchStableManifest(): Promise<StableManifest> {
  const response = await updateServer.get<unknown>(UPDATE_SERVER_URL);
  return parseStableManifest(response.data);
}

/**
 * Probes the official TnK update server health endpoint without fetching
 * or failing on an unpublished manifest.
 */
export async function checkUpdateServerHealth(): Promise<boolean> {
  try {
    const response = await updateServer.get<string>(UPDATE_HEALTH_URL, {
      timeout: 5000,
      headers: {
        Accept: "text/plain",
      },
      validateStatus: (status) => status >= 200 && status < 300,
    });
    return response.status >= 200 && response.status < 300;
  } catch {
    return false;
  }
}
