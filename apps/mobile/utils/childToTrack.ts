import i18n from "@/config/i18n";
import { streamUrl } from "@/services/backend/streaming";
import type { Child } from "@/services/openSubsonic/types";
import useOffline from "@/stores/offline";
import { artworkUrl } from "@/utils/artwork";

export function childToTrack(child: Child) {
  const offlineStore = useOffline.getState();
  const offlineTrack = offlineStore.getDownloadedTrack(child.id);

  // Use offline track if available, otherwise use streaming URL
  const url = offlineTrack ? offlineTrack.path : streamUrl(child.id);

  // The local library's own mapper already substituted this same placeholder, so
  // an equal title means "untagged" there too.
  const unknown = i18n.t("app.shared.unknown");
  const title = child.title?.trim();

  const childRecord = child as unknown as Record<string, unknown>;
  const rawSuffix = child.suffix?.replace(/^\./, "")?.trim();
  const pathExt = child.path
    ? child.path.split(/[?#]/)[0].match(/\.([a-z0-9]{1,5})$/i)?.[1]?.toLowerCase()
    : undefined;
  const suffix = rawSuffix || pathExt;
  const contentType =
    child.contentType ||
    (suffix === "flac"
      ? "audio/flac"
      : suffix === "mp3"
        ? "audio/mpeg"
        : suffix === "m4a"
          ? "audio/mp4"
          : suffix === "wav"
            ? "audio/wav"
            : suffix === "ogg"
              ? "audio/ogg"
              : suffix === "opus"
                ? "audio/opus"
                : undefined);

  return {
    id: child.id,
    url,
    // type: TrackType.HLS,
    // Local files frequently lack tags; keep consumers (player UI, lock screen,
    // car, widget) from receiving undefined for these display fields.
    title: title || unknown,
    // …but consumers that write a permanent record rather than render a row
    // (ListenBrainz) must skip the track instead of filing it as "Unknown".
    isUntitled: !title || title === unknown,
    artist: child.artist ?? "",
    album: child.album ?? "",
    artwork: artworkUrl(child.coverArt),
    coverArt: child.coverArt,
    genre: child.genre,
    duration: child.duration,
    contentType,
    suffix,
    codec:
      child.codec ??
      child.audioCodec ??
      (suffix === "flac" ? "flac" : contentType?.split("/").pop()),
    profile: child.profile,
    audioCodec: child.audioCodec ?? (suffix === "flac" ? "FLAC" : undefined),
    audioProfile: child.audioProfile,
    tagProfile: child.tagProfile,
    isAtmos: child.isAtmos,
    is360RA: child.is360RA,
    isMpegh: child.isMpegh,
    isDTSX: child.isDTSX,
    comment: child.comment,
    description: child.description,
    channelCount: child.channelCount ?? child.channels,
    bitDepth:
      child.bitDepth ??
      child.bitsPerSample ??
      (childRecord.bits_per_sample as number | undefined) ??
      (childRecord.bit_depth as number | undefined),
    bitRate:
      child.bitRate ??
      (childRecord.bitrate as number | undefined),
    transcodedContentType: child.transcodedContentType,
    transcodedSuffix: child.transcodedSuffix,
    isTranscoded: Boolean(
      child.transcodedContentType || child.transcodedSuffix,
    ),
    // The server-reported size of the original file. Carried so the prefetch
    // cache's admission control (cacheEstimatedBytes) can use the exact number
    // for a raw fetch instead of a duration × bitrate guess, which is at its
    // worst on lossless sources.
    size: child.size,
    samplingRate:
      child.samplingRate ??
      (childRecord.sampleRate as number | undefined) ??
      (childRecord.sample_rate as number | undefined),
    starred: child.starred,
    userRating: child.userRating,
    artistId: child.artistId,
    artists: child.artists,
    albumId: child.albumId,
    track: child.track,
    musicBrainzId: child.musicBrainzId,
    replayGain: child.replayGain,
    path: child.path,
    // Add offline indicator
    isOffline: !!offlineTrack,
  };
}
