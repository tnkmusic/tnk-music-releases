import { queryTrackById } from "@/services/local/repository";
import { localEnvelope } from "@/services/local/unsupported";
import type { Lyrics } from "@/services/openSubsonic/types";
import { parseLrcContent } from "@/utils/lyrics";

// Playback itself doesn't go through these dispatched endpoints — the player
// builds a `file://` source synchronously via utils/streaming.ts#streamUrl and
// artwork via utils/artwork.ts#artworkUrl. What's left here is lyrics, which the
// indexer extracted into the `tracks.lyrics` column.
export const getLyricsBySongId = async (
  id: string,
  _opts: { enhanced?: boolean } = {},
) => {
  const row = await queryTrackById(id);
  const text = row?.lyrics?.trim();
  if (!text) {
    return localEnvelope({ lyricsList: { structuredLyrics: [] } });
  }

  // Parses LRC metadata headers ([ti:], [ar:], [by:], [offset:]), timestamps,
  // or plain lyrics without timestamps.
  const structured = parseLrcContent(
    text,
    row?.title ?? undefined,
    row?.artist ?? undefined,
  );

  return localEnvelope({
    lyricsList: { structuredLyrics: structured ? [structured] : [] },
  });
};

export const getLyrics = async (_params: {
  artist?: string;
  title?: string;
}) => {
  // Legacy by-name lookup; the local index keys lyrics by track id instead.
  const lyrics: Lyrics = {};
  return localEnvelope({ lyrics });
};
