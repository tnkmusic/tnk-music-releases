export type StableAbi = "arm64-v8a" | "armeabi-v7a";

export type StableManifestAsset = {
  abi: StableAbi;
  filename: string;
  size: number;
  sha256: string;
  url: string;
};

export type StableManifest = {
  channel: "stable";
  version: string;
  releaseNotes: string;
  assets: StableManifestAsset[];
};

const ALLOWED_ABIS: StableAbi[] = ["arm64-v8a", "armeabi-v7a"];
const UPDATE_HOST = "updates.tnk21.com";

export function parseStableManifest(input: unknown): StableManifest {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new Error("Invalid update manifest");
  }

  const data = input as Record<string, unknown>;

  if (data.channel !== "stable") {
    throw new Error("Unsupported update channel");
  }

  if (
    typeof data.version !== "string" ||
    !/^\d+\.\d+\.\d+$/.test(data.version)
  ) {
    throw new Error("Invalid update version");
  }

  if (typeof data.releaseNotes !== "string") {
    throw new Error("Invalid release notes");
  }

  if (!Array.isArray(data.assets) || data.assets.length === 0) {
    throw new Error("Update manifest contains no APK assets");
  }

  const seenAbis = new Set<string>();

  const assets = data.assets.map((item): StableManifestAsset => {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      throw new Error("Invalid APK asset");
    }

    const asset = item as Record<string, unknown>;

    if (
      typeof asset.abi !== "string" ||
      !ALLOWED_ABIS.includes(asset.abi as StableAbi)
    ) {
      throw new Error("Unsupported APK architecture");
    }

    const abi = asset.abi as StableAbi;

    if (seenAbis.has(abi)) {
      throw new Error("Duplicate APK architecture");
    }
    seenAbis.add(abi);

    const expectedFilename = `tnk-music-${data.version}-${abi}.apk`;

    if (
      typeof asset.filename !== "string" ||
      asset.filename !== expectedFilename
    ) {
      throw new Error("Invalid APK filename");
    }

    if (
      typeof asset.size !== "number" ||
      !Number.isSafeInteger(asset.size) ||
      asset.size <= 0
    ) {
      throw new Error("Invalid APK file size");
    }

    if (
      typeof asset.sha256 !== "string" ||
      !/^[a-f0-9]{64}$/i.test(asset.sha256)
    ) {
      throw new Error("Invalid APK SHA-256 checksum");
    }

    if (typeof asset.url !== "string") {
      throw new Error("Invalid APK download URL");
    }

    let url: URL;
    try {
      url = new URL(asset.url);
    } catch {
      throw new Error("Invalid APK download URL");
    }

    if (
      url.protocol !== "https:" ||
      url.hostname !== UPDATE_HOST ||
      url.port !== "" ||
      url.username !== "" ||
      url.password !== "" ||
      url.pathname !== `/stable/${expectedFilename}` ||
      url.search !== "" ||
      url.hash !== ""
    ) {
      throw new Error("APK download URL is not trusted");
    }

    return {
      abi,
      filename: expectedFilename,
      size: asset.size,
      sha256: asset.sha256.toLowerCase(),
      url: url.toString(),
    };
  });

  return {
    channel: "stable",
    version: data.version,
    releaseNotes: data.releaseNotes,
    assets,
  };
}
