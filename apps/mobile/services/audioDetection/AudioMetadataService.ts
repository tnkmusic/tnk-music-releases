import { File } from "expo-file-system";
import { AudioCodecDetector } from "./AudioCodecDetector";
import { AudioFormatDetector } from "./AudioFormatDetector";
import {
  AudioQualityClassifier,
  DEFAULT_HIRES_POLICY,
} from "./AudioQualityClassifier";
import { PlaybackQualityAnalyzer } from "./PlaybackQualityAnalyzer";
import { SpatialAudioDetector } from "./SpatialAudioDetector";
import type {
  AudioCodec,
  AudioTrackMetadataInput,
  ClassifiedAudioQuality,
  ExtractedAudioMetadata,
  HiResPolicyConfig,
} from "./types";

/**
 * AudioMetadataService
 * Central detection and metadata service for TnK Music.
 * Caches results and classifies audio properties without blocking the UI.
 */
export class AudioMetadataService {
  private static cache = new Map<string, ClassifiedAudioQuality>();
  private static metadataCache = new Map<string, ExtractedAudioMetadata>();

  /**
   * Main entry point: classifies audio quality and format for any track input.
   */
  public static classifyTrack(
    track: AudioTrackMetadataInput | null | undefined,
    options?: { policy?: HiResPolicyConfig },
  ): ClassifiedAudioQuality | null {
    if (
      !track ||
      track.isRadio ||
      track.source === "podcast" ||
      track.isPodcast
    ) {
      return null;
    }

    const cacheKey = AudioMetadataService.buildCacheKey(
      track,
      options?.policy?.profile,
    );
    if (AudioMetadataService.cache.has(cacheKey)) {
      return AudioMetadataService.cache.get(cacheKey)!;
    }

    // 1. Resolve Container Format (Never codec names like ALAC, AAC, E-AC-3)
    const containerFormat = AudioFormatDetector.resolveFromMetadata({
      suffix: track.suffix || track.format,
      contentType: track.contentType,
      container: track.container,
      pathOrUrl:
        track.path ||
        ((track as Record<string, unknown>).filePath as string | undefined) ||
        ((track as Record<string, unknown>).filename as string | undefined) ||
        ((track as Record<string, unknown>).fileName as string | undefined) ||
        track.url ||
        track.uri,
      codec: track.codec || track.audioCodec,
    });

    // 2. Resolve Codec and Stream Properties
    const rawCodec = (
      track.codec ||
      track.audioCodec ||
      track.audio_codec ||
      ""
    ).toLowerCase();
    const rawFormat = (
      track.format ||
      track.suffix ||
      track.container ||
      ""
    ).toLowerCase();

    let audioCodec: AudioCodec = "UNKNOWN";
    if (rawCodec.includes("flac") || containerFormat === "FLAC") {
      audioCodec = "FLAC";
    } else if (
      rawCodec.includes("alac") ||
      rawFormat === "alac" ||
      containerFormat === "ALAC"
    ) {
      audioCodec = "ALAC";
    } else if (rawCodec.includes("aac") || rawCodec.includes("mp4a")) {
      audioCodec = "AAC";
    } else if (rawCodec.includes("mp3") || containerFormat === "MP3") {
      audioCodec = "MP3";
    } else if (rawCodec.includes("opus") || containerFormat === "OPUS") {
      audioCodec = "OPUS";
    } else if (
      rawCodec.includes("vorbis") ||
      rawFormat.includes("vorbis") ||
      containerFormat === "OGG"
    ) {
      audioCodec = "VORBIS";
    } else if (
      rawCodec.includes("pcm") ||
      containerFormat === "WAV" ||
      containerFormat === "AIFF"
    ) {
      audioCodec = "PCM";
    } else if (
      rawCodec.includes("dsd") ||
      containerFormat === "DSD" ||
      containerFormat === "DSF" ||
      containerFormat === "DFF"
    ) {
      audioCodec = "DSD";
    } else if (
      rawCodec.includes("eac3") ||
      rawCodec.includes("ec-3") ||
      rawCodec.includes("e-ac-3")
    ) {
      audioCodec = "E-AC-3";
    } else if (rawCodec.includes("ac3") || rawCodec.includes("ac-3")) {
      audioCodec = "AC-3";
    } else if (rawCodec.includes("truehd")) {
      audioCodec = "TRUEHD";
    } else if (
      rawCodec.includes("mha1") ||
      rawCodec.includes("mhm1") ||
      rawCodec.includes("mpegh")
    ) {
      audioCodec = "MPEG-H";
    } else if (rawCodec.includes("dtsx") || rawCodec.includes("dts:x")) {
      audioCodec = "DTS:X";
    } else if (rawCodec.includes("dts")) {
      audioCodec = "DTS";
    } else if (rawCodec.includes("ape") || containerFormat === "APE") {
      audioCodec = "APE";
    } else if (rawCodec.includes("wavpack") || containerFormat === "WAVPACK") {
      audioCodec = "WAVPACK";
    } else if (rawCodec.includes("wma") || containerFormat === "WMA") {
      audioCodec = "WMA";
    } else if (containerFormat === "M4A") {
      // Default M4A to AAC unless bit depth or profile signals ALAC
      const rawBitDepthCheck =
        track.bitDepth ?? track.bitsPerSample ?? track.bits_per_sample ?? null;
      if (
        rawBitDepthCheck &&
        rawBitDepthCheck > 0 &&
        !rawCodec.includes("aac") &&
        !rawCodec.includes("mp4a")
      ) {
        audioCodec = "ALAC";
      } else {
        audioCodec = "AAC";
      }
    }

    // 3. Extract Bit Depth (Strictly valid ONLY for lossless; null for lossy)
    const rawBitDepth =
      track.bitDepth ??
      track.bitsPerSample ??
      track.bits_per_sample ??
      track.bit_depth ??
      null;

    // 4. Extract Sample Rate
    const rawSampleRate = track.samplingRate ?? track.sampleRate ?? null;
    const sampleRateHz =
      rawSampleRate && rawSampleRate > 0
        ? rawSampleRate >= 1000
          ? rawSampleRate
          : rawSampleRate * 1000
        : null;

    // 5. Extract Channels
    const channels = track.channelCount ?? track.channels ?? 2;

    // 6. Spatial Audio Detection
    const spatialResult = SpatialAudioDetector.detect({
      codec: audioCodec,
      codecProfile: track.profile || track.audioProfile,
      channelCount: channels,
      channelLayout: AudioCodecDetector.resolveChannelLayout(channels),
      tagProfile: track.tagProfile,
      comment: track.comment || track.description,
      rawTags: {
        isAtmos: track.isAtmos || track.atmos,
        is360RA: track.is360RA,
        isMpegh: track.isMpegh,
        isDTSX: track.isDTSX,
      },
    });

    // 7. Quality & Hi-Res Classification
    const qualityResult = AudioQualityClassifier.classify({
      containerFormat,
      codec: audioCodec,
      bitDepth: rawBitDepth,
      sampleRate: sampleRateHz,
      isTranscoded: Boolean(track.isTranscoded),
      policy: options?.policy || DEFAULT_HIRES_POLICY,
    });

    // Valid bit depth for display (strictly lossless only)
    const validBitDepth =
      qualityResult.isLossless && rawBitDepth && rawBitDepth > 0
        ? Math.round(rawBitDepth)
        : null;

    const bitDepthText = validBitDepth ? `${validBitDepth}-BIT` : null;

    // Formatted Sample Rate string (e.g. "96 kHz")
    let sampleRateText: string | null = null;
    let sampleRateDetailedText: string | null = null;
    if (sampleRateHz && sampleRateHz > 0) {
      const khz = sampleRateHz >= 1000 ? sampleRateHz / 1000 : sampleRateHz;
      const formattedKhz = Number.isInteger(khz) ? String(khz) : khz.toFixed(1);
      sampleRateText = `${formattedKhz} kHz`;
      sampleRateDetailedText = `${sampleRateHz.toLocaleString()} Hz (${formattedKhz} kHz)`;
    }

    // Formatted Bitrate string
    const rawBitrate = track.bitRate ?? track.bitrate ?? null;
    const bitrateText =
      rawBitrate && rawBitrate > 0
        ? `${Math.round(rawBitrate).toLocaleString()} kbps`
        : null;

    // 8. Playback Quality Analyzer
    const isLocalOrOffline = Boolean(
      track.url?.startsWith("file://") ||
        (track.path && !track.path.startsWith("http")),
    );

    const playbackResult = PlaybackQualityAnalyzer.analyze({
      sourceCodec: audioCodec,
      sourceBitDepth: validBitDepth,
      sourceSampleRate: sampleRateHz,
      sourceIsLossless: qualityResult.isLossless,
      sourceIsSpatial: spatialResult.format !== "NONE",
      deliveredCodec: track.transcodedSuffix || track.transcodedContentType,
      isTranscoded: Boolean(track.isTranscoded),
      isOfflineLocal: isLocalOrOffline,
    });

    // Specs string
    const specsParts = [
      bitrateText,
      sampleRateText,
      spatialResult.surroundBadgeText,
    ].filter((p): p is string => Boolean(p));
    const specsString = specsParts.length > 0 ? specsParts.join(" • ") : null;

    let formatLabel: string =
      containerFormat === "UNKNOWN" ? "AUDIO" : containerFormat;
    if (
      containerFormat === "OGG" &&
      (audioCodec === "VORBIS" ||
        rawCodec.includes("vorbis") ||
        rawFormat.includes("vorbis"))
    ) {
      formatLabel = "OGG Vorbis";
    } else if (containerFormat === "OPUS") {
      formatLabel = "Opus";
    } else if (containerFormat === "WAVPACK") {
      formatLabel = "WavPack";
    }

    const result: ClassifiedAudioQuality = {
      formatLabel,
      codec: audioCodec,
      codecDisplayName: AudioMetadataService.getCodecDisplayName(audioCodec),
      bitDepthText,
      sampleRateText,
      sampleRateDetailedText,
      bitrateText,
      channelLayoutText: spatialResult.channelConfigText,
      surroundBadgeText: spatialResult.surroundBadgeText,
      isLossless: qualityResult.isLossless,
      isLossy: qualityResult.isLossy,
      isHiRes: qualityResult.isHiRes,
      isCdQuality: qualityResult.isCdQuality,
      qualityClass: qualityResult.qualityClass,
      qualityClassLabel: qualityResult.qualityClassLabel,
      spatialFormat: spatialResult.format,
      spatialBadgeLabel: spatialResult.badgeLabel,
      spatialDescription: spatialResult.description,
      playbackQuality: playbackResult.status,
      playbackQualityLabel: playbackResult.statusLabel,
      deliveredFormat: playbackResult.deliveredFormatText,
      deliveredSampleRate: playbackResult.deliveredSampleRateText,
      deliveredBitDepth: playbackResult.deliveredBitDepthText,
      specsString,
    };

    AudioMetadataService.cache.set(cacheKey, result);
    return result;
  }

  /**
   * Reads and inspects local audio file bytes asynchronously.
   */
  public static async inspectLocalFile(
    fileUri: string,
  ): Promise<ExtractedAudioMetadata | null> {
    const cleanUri = fileUri.replace(/^file:\/\//, "");
    try {
      const file = new File(cleanUri);
      if (!file.exists) return null;

      const cacheKey = `${fileUri}:${file.size}:${file.modificationTime ?? 0}`;
      if (AudioMetadataService.metadataCache.has(cacheKey)) {
        return AudioMetadataService.metadataCache.get(cacheKey)!;
      }

      // Read initial window for binary sniffing
      const fullBytes = await file.bytes();
      const bytes = fullBytes.subarray(0, Math.min(fullBytes.length, 65536));
      const containerFormat = AudioFormatDetector.detectFromBytes(bytes);
      const streamInfo = AudioCodecDetector.inspectFromBytes(bytes);

      const metadata: ExtractedAudioMetadata = {
        containerFormat,
        audioCodec: streamInfo?.codec ?? "UNKNOWN",
        codecProfile: streamInfo?.codecProfile,
        bitDepth: streamInfo?.bitDepth ?? null,
        sampleRate: streamInfo?.sampleRate ?? null,
        channelCount: streamInfo?.channelCount ?? 2,
        channelLayout: streamInfo?.channelLayout ?? "STEREO",
        bitrateKbps: streamInfo?.bitrateKbps ?? null,
        durationSec: streamInfo?.durationSec ?? null,
        fileSizeBytes: file.size,
      };

      AudioMetadataService.metadataCache.set(cacheKey, metadata);
      return metadata;
    } catch {
      return null;
    }
  }

  private static buildCacheKey(
    track: AudioTrackMetadataInput,
    policyProfile?: string,
  ): string {
    const id = track.id || track.url || track.path || "track";
    const mod = track.size ?? 0;
    const tc = track.isTranscoded ? "tc" : "raw";
    return `${id}:${mod}:${tc}:${policyProfile || "default"}`;
  }

  private static inflightEnrichments = new Set<string>();

  /**
   * Asynchronously inspects the playing track and fills in missing
   * bitDepth, samplingRate, format, or suffix from local cache or the server.
   */
  public static async enrichTrackIfNeeded(
    track: AudioTrackMetadataInput | null | undefined,
  ): Promise<void> {
    if (
      !track?.id ||
      track.isRadio ||
      track.source === "podcast" ||
      track.isPodcast
    ) {
      return;
    }

    // If technical specs are already complete, nothing to enrich
    if (
      track.suffix &&
      track.bitDepth != null &&
      track.samplingRate != null
    ) {
      return;
    }

    if (AudioMetadataService.inflightEnrichments.has(track.id)) {
      return;
    }
    AudioMetadataService.inflightEnrichments.add(track.id);

    try {
      // Lazy load dependencies to prevent polluting unit tests with native MMKV/storage
      const [{ default: useOffline }, { cachedTrackUri }, { default: useQueue }, { getIsEffectivelyOnline }] =
        await Promise.all([
          import("@/stores/offline"),
          import("@/services/trackCache"),
          import("@/stores/queue"),
          import("@/services/network"),
        ]);

      // 1. Check local offline download or prefetch cache on disk first
      let localPath: string | null = null;
      try {
        const downloaded = useOffline.getState().getDownloadedTrack(track.id);
        if (downloaded?.path) {
          localPath = downloaded.path;
        } else {
          localPath = cachedTrackUri(track.id);
        }
      } catch {}

      if (localPath) {
        const extracted = await AudioMetadataService.inspectLocalFile(localPath);
        if (
          extracted &&
          (extracted.bitDepth ||
            extracted.sampleRate ||
            extracted.containerFormat !== "UNKNOWN")
        ) {
          const patch: Record<string, unknown> = {};
          if (extracted.bitDepth) patch.bitDepth = extracted.bitDepth;
          if (extracted.sampleRate) patch.samplingRate = extracted.sampleRate;
          if (extracted.containerFormat !== "UNKNOWN") {
            patch.suffix = extracted.containerFormat.toLowerCase();
            if (extracted.containerFormat === "FLAC") {
              patch.contentType = "audio/flac";
            }
          }
          if (extracted.channelCount) {
            patch.channelCount = extracted.channelCount;
          }
          if (Object.keys(patch).length > 0) {
            AudioMetadataService.invalidateTrack(track.id);
            useQueue.getState().updateTrack(track.id, patch);
            return;
          }
        }
      }

      // 2. Query server for authoritative track metadata
      if (getIsEffectivelyOnline()) {
        const { getSong } = await import("@/services/backend/browsing");
        const rsp = await getSong(track.id);
        const child = rsp?.song;
        if (child) {
          const suffix =
            child.suffix ||
            (child.path
              ? child.path.split(/[?#]/)[0].match(/\.([a-z0-9]{1,5})$/i)?.[1]?.toLowerCase()
              : undefined);
          const childRecord = child as unknown as Record<string, unknown>;
          const bitDepth =
            child.bitDepth ??
            child.bitsPerSample ??
            (childRecord.bits_per_sample as number | undefined) ??
            (childRecord.bit_depth as number | undefined);
          const samplingRate =
            child.samplingRate ??
            (childRecord.sampleRate as number | undefined) ??
            (childRecord.sample_rate as number | undefined);
          const bitRate =
            child.bitRate ??
            (childRecord.bitrate as number | undefined);
          const channelCount = child.channelCount ?? child.channels;

          const patch: Record<string, unknown> = {};
          if (suffix && !track.suffix) patch.suffix = suffix;
          if (child.contentType && !track.contentType) {
            patch.contentType = child.contentType;
          }
          if (child.path && !track.path) patch.path = child.path;
          if (bitDepth != null && track.bitDepth == null) {
            patch.bitDepth = bitDepth;
          }
          if (samplingRate != null && track.samplingRate == null) {
            patch.samplingRate = samplingRate;
          }
          if (bitRate != null && track.bitRate == null) {
            patch.bitRate = bitRate;
          }
          if (child.size != null && track.size == null) {
            patch.size = child.size;
          }
          if (channelCount != null && track.channelCount == null) {
            patch.channelCount = channelCount;
          }
          if (child.codec && !track.codec) patch.codec = child.codec;
          if (child.audioCodec && !track.audioCodec) {
            patch.audioCodec = child.audioCodec;
          }

          if (Object.keys(patch).length > 0) {
            AudioMetadataService.invalidateTrack(track.id);
            useQueue.getState().updateTrack(track.id, patch);
          }
        }
      }
    } catch {
      // Non-blocking enrichment failure
    } finally {
      AudioMetadataService.inflightEnrichments.delete(track.id);
    }
  }

  public static invalidateTrack(trackId: string): void {
    for (const key of AudioMetadataService.cache.keys()) {
      if (key.startsWith(`${trackId}:`)) {
        AudioMetadataService.cache.delete(key);
      }
    }
  }

  private static getCodecDisplayName(codec: AudioCodec): string {
    switch (codec) {
      case "FLAC":
        return "FLAC (Free Lossless Audio Codec)";
      case "ALAC":
        return "ALAC (Apple Lossless Audio Codec)";
      case "AAC":
        return "AAC (Advanced Audio Coding)";
      case "MP3":
        return "MP3 (MPEG Audio Layer III)";
      case "PCM":
        return "PCM (Pulse Code Modulation Uncompressed)";
      case "OPUS":
        return "Opus Interactive Audio Codec";
      case "VORBIS":
        return "Ogg Vorbis";
      case "DSD":
        return "DSD (Direct Stream Digital)";
      case "E-AC-3":
        return "E-AC-3 (Dolby Digital Plus)";
      case "AC-3":
        return "AC-3 (Dolby Digital)";
      case "TRUEHD":
        return "Dolby TrueHD Lossless";
      case "MPEG-H":
        return "MPEG-H 3D Audio";
      case "DTS":
        return "DTS Digital Surround";
      case "DTS:X":
        return "DTS:X Multidimensional Audio";
      case "APE":
        return "Monkey's Audio Lossless";
      case "WAVPACK":
        return "WavPack Hybrid Lossless";
      default:
        return codec;
    }
  }
}
