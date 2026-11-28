import { memo, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { useSectionEnabled } from "@/components/home/enabledSections";
import HomeSection from "@/components/home/sections/HomeSection";
import SongCard from "@/components/home/sections/SongCard";
import { SONG_CAROUSEL_SKELETON } from "@/components/home/sections/skeletons";
import { useRecentlyPlayedSongs } from "@/hooks/backend/useLists";
import type { Child } from "@/services/openSubsonic/types";
import { useCurrentMusicFolderId } from "@/stores/musicFolders";
import usePlayHistory, { type PlayHistoryEntry } from "@/stores/playHistory";

interface RecentlyPlayedTracksSectionProps {
  sectionIndex: number;
}

const historyEntryToChild = (entry: PlayHistoryEntry): Child =>
  ({
    id: entry.id,
    title: entry.title,
    artist: entry.artist,
    album: entry.album,
    artistId: entry.artistId,
    albumId: entry.albumId,
    coverArt: entry.coverArt,
    duration: entry.duration,
    contentType: entry.contentType,
    suffix: entry.suffix,
    path: entry.path,
    bitDepth: entry.bitDepth,
    samplingRate: entry.samplingRate,
    bitRate: entry.bitRate,
    size: entry.size,
    channelCount: entry.channelCount,
    codec: entry.codec,
    audioCodec: entry.audioCodec,
    isAtmos: entry.isAtmos,
    is360RA: entry.is360RA,
    isMpegh: entry.isMpegh,
    isDTSX: entry.isDTSX,
  }) as Child;

function RecentlyPlayedTracksSection({
  sectionIndex,
}: RecentlyPlayedTracksSectionProps) {
  const { t } = useTranslation();
  const enabled = useSectionEnabled(sectionIndex);
  const musicFolderId = useCurrentMusicFolderId();
  const history = usePlayHistory((state) => state.history);

  const {
    data: serverData,
    isLoading: serverLoading,
    error: serverError,
  } = useRecentlyPlayedSongs({ size: 20, musicFolderId }, { enabled });

  const songs = useMemo<Child[]>(() => {
    const list: Child[] = [];
    const seenIds = new Set<string>();
    const seenTitles = new Set<string>();

    const addTrack = (track: Child) => {
      if (!track?.id || seenIds.has(track.id)) return;
      const titleKey = (track.title ?? "").trim().toLowerCase();
      const artistKey = (track.artist ?? "").trim().toLowerCase();
      const normKey = titleKey && artistKey ? `${titleKey}:::${artistKey}` : "";
      if (normKey && seenTitles.has(normKey)) return;

      seenIds.add(track.id);
      if (normKey) seenTitles.add(normKey);
      list.push(track);
    };

    // 1. Client-side play history (most recently played on this device)
    for (const entry of history) {
      if (list.length >= 20) break;
      addTrack(historyEntryToChild(entry));
    }

    // 2. Server-side play history (Navidrome / Jellyfin / local)
    const serverSongs = serverData?.songs?.song ?? [];
    for (const song of serverSongs) {
      if (list.length >= 20) break;
      addTrack(song);
    }

    return list;
  }, [history, serverData?.songs?.song]);

  const hasHistory = history.length > 0;
  const isLoading = !enabled || (!hasHistory && serverLoading);
  const error = hasHistory ? null : serverError;

  return (
    <HomeSection
      title={t("app.home.recentlyPlayed")}
      isLoading={isLoading}
      error={error}
      isEmpty={!songs.length}
      skeleton={SONG_CAROUSEL_SKELETON}
    >
      {songs.map((song, index) => (
        <SongCard
          key={`recent-track-${song.id}`}
          track={song}
          trackList={songs}
          index={index}
        />
      ))}
    </HomeSection>
  );
}

export default memo(RecentlyPlayedTracksSection);
