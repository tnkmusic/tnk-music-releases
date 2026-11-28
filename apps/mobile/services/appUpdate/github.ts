import axios from "axios";
import * as Application from "expo-application";
import type { GithubRelease } from "@/services/appUpdate/types";
import { reportError } from "@/services/errorReporting";

// Optional override for private or custom release repositories.
export const UPDATE_REPO = process.env.EXPO_PUBLIC_UPDATE_REPO || "";

// Official TnK backup repository. This is used only when the update server
// cannot provide a valid manifest.
export const GITHUB_BACKUP_REPO = "nirmal-simats/tnk-music-releases";

const githubApi = axios.create({
  baseURL: "https://api.github.com",
  timeout: 10000,
  headers: {
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": `TnKMusic/${Application.nativeApplicationVersion ?? "0.0.0"}`,
  },
});

export function isGithubRateLimited(error: unknown): boolean {
  if (!axios.isAxiosError(error)) return false;
  const status = error.response?.status;
  return status === 403 || status === 429;
}

// An explicit repo argument takes priority. Without one, preserve the existing
// environment-variable behavior used by the current tests and configurations.
export async function fetchLatestRelease(
  repoOverride?: string,
): Promise<GithubRelease | null> {
  const repo =
    repoOverride || process.env.EXPO_PUBLIC_UPDATE_REPO || UPDATE_REPO;

  if (!repo) return null;

  try {
    const { data } = await githubApi.get<GithubRelease>(
      `/repos/${repo}/releases/latest`,
    );

    if (!data || typeof data.tag_name !== "string") return null;
    if (data.draft || data.prerelease) return null;
    return data;
  } catch (error) {
    const status = axios.isAxiosError(error)
      ? error.response?.status
      : undefined;

    if (!isGithubRateLimited(error)) {
      reportError(error, {
        area: "api",
        api: "github",
        endpoint: `/repos/${repo}/releases/latest`,
        status,
        notFoundIsExpected: true,
      });
    }

    if (status === 404) return null;
    throw error;
  }
}

export const releasesPageUrl =
  `https://github.com/${UPDATE_REPO || GITHUB_BACKUP_REPO}/releases`;
