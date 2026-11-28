import { memo, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { useSectionEnabled } from "@/components/home/enabledSections";
import HomeSection from "@/components/home/sections/HomeSection";
import HomeTrackItem from "@/components/home/sections/HomeTrackItem";
import { TRACK_LIST_SKELETON } from "@/components/home/sections/skeletons";
import { useSongs } from "@/hooks/backend/useLists";
import { useOfflineTracks } from "@/hooks/offline";
import { useIsOnline } from "@/hooks/useIsOnline";
import type { Child } from "@/services/openSubsonic/types";
import { useCurrentMusicFolderId } from "@/stores/musicFolders";
import type { QueueSource } from "@/stores/queue";

interface TracksSectionProps {
  sectionIndex: number;
}

const QUEUE_SOURCE: QueueSource = {
  type: "allTracks",
  name: "Tracks",
};

function TracksSection({ sectionIndex }: TracksSectionProps) {
  const { t } = useTranslation();
  const enabled = useSectionEnabled(sectionIndex);
  const musicFolderId = useCurrentMusicFolderId();
  const isOnline = useIsOnline();
  const offlineTracks = useOfflineTracks(!isOnline);

  const {
    data: serverData,
    isLoading: serverLoading,
    error: serverError,
  } = useSongs({ size: 10, musicFolderId }, { enabled });

  const songs = useMemo<Child[]>(() => {
    const serverSongs = serverData?.songs?.song ?? [];
    if (serverSongs.length > 0) {
      return serverSongs.slice(0, 10);
    }
    if (!isOnline && offlineTracks && offlineTracks.length > 0) {
      return offlineTracks.slice(0, 10);
    }
    return [];
  }, [serverData?.songs?.song, isOnline, offlineTracks]);

  const hasOffline = !isOnline && (offlineTracks?.length ?? 0) > 0;
  const isLoading = !enabled || (serverLoading && !hasOffline);
  const error = hasOffline ? null : serverError;

  return (
    <HomeSection
      title={t("app.home.tracks", "Tracks")}
      seeAllHref="/(app)/(tabs)/(home)/tracks"
      isLoading={isLoading}
      error={error}
      isEmpty={!songs.length}
      layout="vertical"
      skeleton={TRACK_LIST_SKELETON}
    >
      {songs.map((song, index) => (
        <HomeTrackItem
          key={`home-track-${song.id}`}
          track={song}
          trackList={songs}
          index={index}
          rightAction="menu"
          queueSource={QUEUE_SOURCE}
        />
      ))}
    </HomeSection>
  );
}

export default memo(TracksSection);
