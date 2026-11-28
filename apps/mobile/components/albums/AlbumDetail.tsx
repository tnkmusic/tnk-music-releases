import {
  type BottomSheetModal,
  BottomSheetScrollView,
} from "@gorhom/bottom-sheet";
import { AnimatedLegendList } from "@legendapp/list/reanimated";
import { useQueryClient } from "@tanstack/react-query";
import * as Clipboard from "expo-clipboard";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams, useRouter } from "expo-router";
import ArrowDown from "lucide-react-native/dist/esm/icons/arrow-down.mjs";
import ArrowLeft from "lucide-react-native/dist/esm/icons/arrow-left.mjs";
import CirclePause from "lucide-react-native/dist/esm/icons/circle-pause.mjs";
import CirclePlay from "lucide-react-native/dist/esm/icons/circle-play.mjs";
import PlusCircle from "lucide-react-native/dist/esm/icons/circle-plus.mjs";
import ClipboardIcon from "lucide-react-native/dist/esm/icons/clipboard.mjs";
import ClipboardCheck from "lucide-react-native/dist/esm/icons/clipboard-check.mjs";
import Disc3 from "lucide-react-native/dist/esm/icons/disc-3.mjs";
import Download from "lucide-react-native/dist/esm/icons/download.mjs";
import EllipsisVertical from "lucide-react-native/dist/esm/icons/ellipsis-vertical.mjs";
import Heart from "lucide-react-native/dist/esm/icons/heart.mjs";
import ListChecks from "lucide-react-native/dist/esm/icons/list-checks.mjs";
import ListPlus from "lucide-react-native/dist/esm/icons/list-plus.mjs";
import ListStart from "lucide-react-native/dist/esm/icons/list-start.mjs";
import RefreshCw from "lucide-react-native/dist/esm/icons/refresh-cw.mjs";
import Share2 from "lucide-react-native/dist/esm/icons/share-2.mjs";
import Shuffle from "lucide-react-native/dist/esm/icons/shuffle.mjs";
import Star from "lucide-react-native/dist/esm/icons/star.mjs";
import User from "lucide-react-native/dist/esm/icons/user.mjs";
import X from "lucide-react-native/dist/esm/icons/x.mjs";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Linking, StyleSheet } from "react-native";
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle as SvgCircle } from "react-native-svg";
import { Uniwind } from "uniwind";
import LastFM from "@/assets/images/lastfm.svg";
import MusicBrainz from "@/assets/images/musicbrainz.svg";
import AlbumListItem from "@/components/albums/AlbumListItem";
import AlbumListItemSkeleton from "@/components/albums/AlbumListItemSkeleton";
import ServerStatusIndicator from "@/components/auth/ServerStatusIndicator";
import CenteredBottomSheetModal from "@/components/CenteredBottomSheetModal";
import DownloadedBadge from "@/components/DownloadedBadge";
import EmptyDisplay from "@/components/EmptyDisplay";
import ErrorDisplay from "@/components/ErrorDisplay";
import FadeOutScaleDown from "@/components/FadeOutScaleDown";
import ImageWithFallback from "@/components/ImageWithFallback";
import CollectionDownloadedCount from "@/components/offline/CollectionDownloadedCount";
import RemoveDownloadsDialog from "@/components/offline/RemoveDownloadsDialog";
import RatingModal from "@/components/RatingModal";
import TrackListItem from "@/components/tracks/TrackListItem";
import TrackListItemSkeleton from "@/components/tracks/TrackListItemSkeleton";
import { Box } from "@/components/ui/box";
import { Heading } from "@/components/ui/heading";
import { HStack } from "@/components/ui/hstack";
import { ScrollView } from "@/components/ui/scroll-view";
import { Spinner } from "@/components/ui/spinner";
import { Text } from "@/components/ui/text";
import {
  Toast,
  ToastDescription,
  ToastTitle,
  useToast,
} from "@/components/ui/toast";
import { VStack } from "@/components/ui/vstack";
import { useAlbum, useArtist } from "@/hooks/backend/useBrowsing";
import {
  useSetRating,
  useStar,
  useUnstar,
} from "@/hooks/backend/useMediaAnnotation";
import { useCreateShare } from "@/hooks/backend/useSharing";
import {
  type DownloadCollectionMeta,
  useCollectionDownload,
  useHasPlayableTracks,
  useIsDetailCached,
  useOfflineAlbum,
} from "@/hooks/offline";
import { useIsPlaying } from "@/hooks/player";
import { useCapabilities } from "@/hooks/useCapabilities";
import { useIsOnline } from "@/hooks/useIsOnline";
import { useRefreshRecentPlay } from "@/hooks/useRefreshRecentPlay";
import { useScreenBottomPadding } from "@/hooks/useScreenBottomPadding";
import { useTrackListPress } from "@/hooks/useTrackListPress";
import { playTracks, togglePlayPause } from "@/services/player";
import useApp from "@/stores/app";
import useOffline from "@/stores/offline";
import useQueue, { type QueueSource } from "@/stores/queue";
import useRecentPlays from "@/stores/recentPlays";
import useTrackSelection from "@/stores/trackSelection";
import type { AlbumListRow } from "@/utils/albumDiscRows";
import { buildAlbumListRows } from "@/utils/albumDiscRows";
import { artworkUrl } from "@/utils/artwork";
import { childToTrack } from "@/utils/childToTrack";
import { formatDuration } from "@/utils/date";
import { loadingData } from "@/utils/loadingData";
import { logError } from "@/utils/log";
import { goBackOrHome } from "@/utils/navigation";
import { formatReleaseTypes } from "@/utils/releaseTypes";
import { TOAST_DURATION } from "@/utils/toastDuration";

const AnimatedBox = Animated.createAnimatedComponent(Box);

export default function AlbumDetail() {
  const [white, emerald500, gray200, black, gray400, red500] =
    Uniwind.getCSSVariable([
      "--color-white",
      "--color-emerald-500",
      "--color-gray-200",
      "--color-black",
      "--color-gray-400",
      "--color-red-500",
    ]) as string[];
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [showRatingModal, setShowRatingModal] = useState<boolean>(false);
  const [showRemoveDownloadsDialog, setShowRemoveDownloadsDialog] =
    useState<boolean>(false);
  const [clipboardText, setClipboardText] = useState("");
  const [clipoardCopyDone, setClipoardCopyDone] = useState(false);
  const isWideLayout = useApp((s) => s.isWideLayout);
  const bottomSheetModalRef = useRef<BottomSheetModal>(null);
  const bottomSheetShareModalRef = useRef<BottomSheetModal>(null);
  const doFavorite = useStar();
  const doUnfavorite = useUnstar();
  const doShare = useCreateShare();
  const doSetRating = useSetRating();
  const capabilities = useCapabilities();
  const isOnline = useIsOnline();
  const toast = useToast();
  const { data: serverData, isLoading, error } = useAlbum(id);
  const offlineAlbumData = useOfflineAlbum(id);
  // Offline (or before the server query resolves) fall back to the downloaded
  // collection so a saved album stays browsable after a logout clears the React
  // Query cache.
  const data = serverData ?? offlineAlbumData;
  // A rename or new cover on the server reaches the home shortcut from here.
  useRefreshRecentPlay(
    serverData?.album
      ? {
          id,
          type: "album",
          title: serverData.album.name,
          coverArt: serverData.album.coverArt,
        }
      : undefined,
  );
  const artistReachable = useIsDetailCached(
    data?.album?.artistId ? ["artist", data.album.artistId] : null,
  );
  const {
    data: discoverMoreData,
    isLoading: discoverMoreIsLoading,
    error: discoverMoreError,
  } = useArtist(data?.album?.artistId ?? "");
  const addRecentPlay = useRecentPlays((store) => store.addRecentPlay);
  const insets = useSafeAreaInsets();
  const screenBottomPadding = useScreenBottomPadding();
  const offsetY = useSharedValue(0);
  const headerStyle = useAnimatedStyle(() => {
    const opacity = interpolate(
      offsetY.value,
      [0, 220],
      [0, 1],
      Extrapolation.CLAMP,
    );
    // While the bar is (near-)invisible it must not intercept touches, else it
    // sits on top of the static back button in the list header and swallows it.
    return {
      opacity,
      pointerEvents: opacity > 0.5 ? "auto" : "none",
    };
  });
  const artworkStyle = useAnimatedStyle(() => {
    return {
      transform: [
        {
          scale: interpolate(
            offsetY.value,
            [0, 220],
            [1, 0.5],
            Extrapolation.CLAMP,
          ),
        },
      ],
    };
  });
  const scrollHandler = useAnimatedScrollHandler((event) => {
    offsetY.value = event.contentOffset.y;
  });

  const handlePresentModalPress = useCallback(() => {
    bottomSheetModalRef.current?.present();
  }, []);

  const handleGoToArtistPress = () => {
    bottomSheetModalRef.current?.dismiss();
    router.navigate(`/artists/${data?.album.artists?.[0].id}`);
  };

  const handleFavoritePress = () => {
    if (!data?.album?.id) return;
    const albumId = data.album.id;
    queryClient.setQueryData(["album", id], {
      ...data,
      album: {
        ...data?.album,
        starred: new Date().toISOString(),
      },
    });
    doFavorite.mutate(
      { id: albumId, albumId },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: ["starred2"] });
          toast.show({
            placement: "top",
            duration: TOAST_DURATION.default,
            render: () => (
              <Toast action="success">
                <ToastTitle>{t("app.shared.toastSuccessTitle")}</ToastTitle>
                <ToastDescription>
                  {t("app.albums.favoriteSuccessMessage")}
                </ToastDescription>
              </Toast>
            ),
          });
        },
        onError: (_error) => {
          queryClient.setQueryData(["album", id], {
            ...data,
            album: {
              ...data?.album,
              starred: undefined,
            },
          });
          toast.show({
            placement: "top",
            duration: TOAST_DURATION.default,
            render: () => (
              <Toast action="error">
                <ToastTitle>{t("app.shared.toastErrorTitle")}</ToastTitle>
                <ToastDescription>
                  {t("app.albums.favoriteErrorMessage")}
                </ToastDescription>
              </Toast>
            ),
          });
        },
      },
    );
  };

  const handleUnfavoritePress = () => {
    if (!data?.album?.id) return;
    const albumId = data.album.id;
    queryClient.setQueryData(["album", id], {
      ...data,
      album: {
        ...data?.album,
        starred: undefined,
      },
    });
    doUnfavorite.mutate(
      { id: albumId, albumId },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: ["starred2"] });
          toast.show({
            placement: "top",
            duration: TOAST_DURATION.default,
            render: () => (
              <Toast action="success">
                <ToastTitle>{t("app.shared.toastSuccessTitle")}</ToastTitle>
                <ToastDescription>
                  {t("app.albums.unfavoriteSuccessMessage")}
                </ToastDescription>
              </Toast>
            ),
          });
        },
        onError: (_error) => {
          queryClient.setQueryData(["album", id], {
            ...data,
            album: {
              ...data?.album,
              starred: new Date().toISOString(),
            },
          });
          toast.show({
            placement: "top",
            duration: TOAST_DURATION.default,
            render: () => (
              <Toast action="error">
                <ToastTitle>{t("app.shared.toastErrorTitle")}</ToastTitle>
                <ToastDescription>
                  {t("app.albums.unfavoriteErrorMessage")}
                </ToastDescription>
              </Toast>
            ),
          });
        },
      },
    );
  };

  const handlePlayNextPress = () => {
    const songs = data?.album?.song;
    if (!songs || songs.length === 0) return;
    const tracks = songs.map(childToTrack);
    const added = useQueue.getState().enqueueNext(tracks);
    bottomSheetModalRef.current?.dismiss();
    if (added === 0) return;
    toast.show({
      placement: "top",
      duration: TOAST_DURATION.default,
      render: () => (
        <Toast action="success">
          <ToastTitle>{t("app.shared.toastSuccessTitle")}</ToastTitle>
          <ToastDescription>
            {t("app.shared.addedToPlayNextMessage", { count: added })}
          </ToastDescription>
        </Toast>
      ),
    });
  };

  const handleAddToQueuePress = () => {
    const songs = data?.album?.song;
    if (!songs || songs.length === 0) return;
    const tracks = songs.map(childToTrack);
    const added = useQueue.getState().addToQueue(tracks);
    bottomSheetModalRef.current?.dismiss();
    if (added === 0) return;
    toast.show({
      placement: "top",
      duration: TOAST_DURATION.default,
      render: () => (
        <Toast action="success">
          <ToastTitle>{t("app.shared.toastSuccessTitle")}</ToastTitle>
          <ToastDescription>
            {t("app.shared.addedToQueueMessage", { count: added })}
          </ToastDescription>
        </Toast>
      ),
    });
  };

  // Opened with nothing selected: the sheet acts on the album as a whole, so
  // the point of this row is to start picking rows, not to seed one.
  const handleSelectMultiplePress = () => {
    bottomSheetModalRef.current?.dismiss();
    useTrackSelection.getState().enter();
  };

  const handleSharePress = () => {
    doShare.mutate(
      { id },
      {
        onSuccess: (data) => {
          setClipboardText(data?.shares?.share?.[0]?.url ?? "");
          queryClient.invalidateQueries({ queryKey: ["shares"] });
          bottomSheetModalRef.current?.dismiss();
          bottomSheetShareModalRef.current?.present();

          toast.show({
            placement: "top",
            duration: TOAST_DURATION.default,
            render: () => (
              <Toast action="success">
                <ToastTitle>{t("app.shared.toastSuccessTitle")}</ToastTitle>
                <ToastDescription>
                  {t("app.albums.shareSuccessMessage")}
                </ToastDescription>
              </Toast>
            ),
          });
        },
        onError: (_error) => {
          toast.show({
            placement: "top",
            duration: TOAST_DURATION.default,
            render: () => (
              <Toast action="error">
                <ToastTitle>{t("app.shared.toastErrorTitle")}</ToastTitle>
                <ToastDescription>
                  {t("app.albums.shareErrorMessage")}
                </ToastDescription>
              </Toast>
            ),
          });
        },
      },
    );
  };

  const handleAddToPlaylistPress = () => {
    bottomSheetModalRef.current?.dismiss();
    router.navigate({
      pathname: "/playlists/add-to-playlist",
      params: { ids: data?.album.song?.map((song) => song.id) },
    });
  };

  const handleAddAllToFavoritesPress = async () => {
    bottomSheetModalRef.current?.dismiss();
    const songs = data?.album?.song;
    if (!songs || songs.length === 0) return;
    try {
      for (const song of songs) {
        await doFavorite.mutateAsync({ id: song.id, song });
      }
      queryClient.invalidateQueries({ queryKey: ["starred2"] });
      toast.show({
        placement: "top",
        duration: TOAST_DURATION.default,
        render: () => (
          <Toast action="success">
            <ToastTitle>{t("app.shared.toastSuccessTitle")}</ToastTitle>
            <ToastDescription>
              {t("app.albums.addAllToFavoritesSuccessMessage")}
            </ToastDescription>
          </Toast>
        ),
      });
    } catch (e) {
      logError(e);
      toast.show({
        placement: "top",
        duration: TOAST_DURATION.default,
        render: () => (
          <Toast action="error">
            <ToastTitle>{t("app.shared.toastErrorTitle")}</ToastTitle>
            <ToastDescription>
              {t("app.albums.addAllToFavoritesErrorMessage")}
            </ToastDescription>
          </Toast>
        ),
      });
    }
  };

  const isPlaying = useIsPlaying();
  const albumTracks = data?.album?.song;
  // See PlaylistDetail: drift has to be measured against the server's list, not
  // the downloaded-only fallback.
  const serverAlbumTracks = serverData?.album?.song;
  const hasPlayableTracks = useHasPlayableTracks(albumTracks);
  const albumSource = useMemo<QueueSource>(
    () =>
      data?.album
        ? {
            type: "album",
            name: data.album.name,
            id: data.album.id,
            coverArt: data.album.coverArt,
          }
        : null,
    [data?.album],
  );
  const handleTrackPress = useTrackListPress(albumTracks, albumSource);
  const { rows: discRows, isMultiDisc } = useMemo(
    () => buildAlbumListRows(albumTracks, data?.album?.discTitles),
    [albumTracks, data?.album?.discTitles],
  );
  const albumMeta = useMemo<DownloadCollectionMeta | undefined>(
    () =>
      data?.album
        ? {
            id,
            kind: "album",
            name: data.album.name,
            coverArt: data.album.coverArt,
            artist: data.album.artist,
            artistId: data.album.artistId,
            artists: data.album.artists,
            year: data.album.year,
          }
        : undefined,
    [id, data?.album],
  );
  const albumDownload = useCollectionDownload(serverAlbumTracks, albumMeta);
  const downloadedMap = useOffline((s) => s.downloadedTracks);
  const progressMap = useOffline((s) => s.downloadProgress);
  const albumDownloadPercent = useMemo(() => {
    if (!albumDownload.trackedIds?.length) return 0;
    let completedCount = 0;
    let inProgressFraction = 0;
    for (const id of albumDownload.trackedIds) {
      if (id in downloadedMap) {
        completedCount += 1;
      } else if (progressMap[id]?.progress) {
        inProgressFraction += progressMap[id].progress / 100;
      }
    }
    return Math.min(
      99,
      Math.max(
        1,
        Math.round(
          ((completedCount + inProgressFraction) /
            albumDownload.trackedIds.length) *
            100,
        ),
      ),
    );
  }, [albumDownload.trackedIds, downloadedMap, progressMap]);

  const handleSaveOfflinePress = async () => {
    bottomSheetModalRef.current?.dismiss();
    try {
      await albumDownload.saveAll();
      toast.show({
        placement: "top",
        duration: TOAST_DURATION.default,
        render: () => (
          <Toast action="success">
            <ToastTitle>{t("app.shared.toastSuccessTitle")}</ToastTitle>
            <ToastDescription>
              {t("app.shared.offline.saveSuccessMessage")}
            </ToastDescription>
          </Toast>
        ),
      });
    } catch (error) {
      logError("Error saving album for offline:", error);
      toast.show({
        placement: "top",
        duration: TOAST_DURATION.default,
        render: () => (
          <Toast action="error">
            <ToastTitle>{t("app.shared.toastErrorTitle")}</ToastTitle>
            <ToastDescription>
              {t("app.shared.offline.saveErrorMessage")}
            </ToastDescription>
          </Toast>
        ),
      });
    }
  };

  const handleUpdateOfflinePress = async () => {
    bottomSheetModalRef.current?.dismiss();
    try {
      await albumDownload.updateToServer();
      toast.show({
        placement: "top",
        duration: TOAST_DURATION.default,
        render: () => (
          <Toast action="success">
            <ToastTitle>{t("app.shared.toastSuccessTitle")}</ToastTitle>
            <ToastDescription>
              {t("app.shared.offline.updateSuccessMessage")}
            </ToastDescription>
          </Toast>
        ),
      });
    } catch (error) {
      logError("Error updating album offline downloads:", error);
      toast.show({
        placement: "top",
        duration: TOAST_DURATION.default,
        render: () => (
          <Toast action="error">
            <ToastTitle>{t("app.shared.toastErrorTitle")}</ToastTitle>
            <ToastDescription>
              {t("app.shared.offline.updateErrorMessage")}
            </ToastDescription>
          </Toast>
        ),
      });
    }
  };

  const handleRemoveOfflinePress = () => {
    bottomSheetModalRef.current?.dismiss();
    setShowRemoveDownloadsDialog(true);
  };

  const handleConfirmRemoveOffline = async () => {
    setShowRemoveDownloadsDialog(false);
    try {
      await albumDownload.removeAll();
      toast.show({
        placement: "top",
        duration: TOAST_DURATION.default,
        render: () => (
          <Toast action="success">
            <ToastTitle>{t("app.shared.toastSuccessTitle")}</ToastTitle>
            <ToastDescription>
              {t("app.shared.offline.removeSuccessMessage")}
            </ToastDescription>
          </Toast>
        ),
      });
    } catch (error) {
      logError("Error removing album offline downloads:", error);
      toast.show({
        placement: "top",
        duration: TOAST_DURATION.default,
        render: () => (
          <Toast action="error">
            <ToastTitle>{t("app.shared.toastErrorTitle")}</ToastTitle>
            <ToastDescription>
              {t("app.shared.offline.removeErrorMessage")}
            </ToastDescription>
          </Toast>
        ),
      });
    }
  };
  const queueSource = useQueue((store) => store.source);
  const isActiveSource = queueSource?.type === "album" && queueSource.id === id;
  const handlePlayPress = () => {
    if (isActiveSource) {
      togglePlayPause();
      return;
    }
    if (!albumTracks || albumTracks.length === 0) return;
    playTracks(albumTracks.map(childToTrack), 0, {
      shuffleFromRandom: true,
      source: albumSource,
    });
    if (data?.album) {
      addRecentPlay({
        id,
        title: data.album.name,
        type: "album",
        coverArt: data.album.coverArt,
      });
    }
  };

  const setShuffle = useQueue((store) => store.setShuffle);

  const coverArtUri = data?.album?.coverArt
    ? artworkUrl(data?.album?.coverArt)
    : undefined;

  const releaseTypeString =
    data?.album?.releaseTypes && data.album.releaseTypes.length > 0
      ? formatReleaseTypes(data.album.releaseTypes, t)
      : data?.album?.isCompilation
        ? t("app.albums.typeCompilation")
        : t("app.albums.typeAlbum");

  const yearString =
    data?.album?.originalReleaseDate?.year || data?.album?.year || "";

  const songCountString = t("app.shared.songCount", {
    count: data?.album?.songCount ?? albumTracks?.length ?? 0,
  });

  const metadataString = useMemo(() => {
    const parts = [
      releaseTypeString,
      yearString ? String(yearString) : null,
      songCountString,
    ].filter(Boolean);
    return parts.join(" • ");
  }, [releaseTypeString, yearString, songCountString]);

  const handleShuffleAllPress = () => {
    if (!albumTracks || albumTracks.length === 0) return;
    setShuffle(true);
    const shuffledTracks = [...albumTracks].sort(() => Math.random() - 0.5);
    playTracks(shuffledTracks.map(childToTrack), 0, {
      shuffleFromRandom: true,
      source: albumSource,
    });
    if (data?.album) {
      addRecentPlay({
        id,
        title: data.album.name,
        type: "album",
        coverArt: data.album.coverArt,
      });
    }
  };

  const album = data?.album;
  const handleTrackPressCallback = useCallback(() => {
    if (album) {
      addRecentPlay({
        id,
        title: album.name,
        type: "album",
        coverArt: album.coverArt,
      });
    }
  }, [album, id, addRecentPlay]);

  const handleMusicBrainzPress = async () => {
    bottomSheetModalRef.current?.dismiss();
    if (
      data?.album?.musicBrainzId &&
      (await Linking.canOpenURL(
        `https://musicbrainz.org/album/${data?.album?.musicBrainzId}`,
      ))
    ) {
      Linking.openURL(
        `https://musicbrainz.org/album/${data?.album?.musicBrainzId}`,
      );
    }
  };

  const handleLastFMPress = async () => {
    if (
      data?.album?.name &&
      data?.album?.artist &&
      (await Linking.canOpenURL(
        `https://www.last.fm/music/${encodeURIComponent(data?.album?.artist)}/${encodeURIComponent(data?.album?.name)}`,
      ))
    ) {
      Linking.openURL(
        `https://www.last.fm/music/${encodeURIComponent(data?.album?.artist)}/${encodeURIComponent(data?.album?.name)}`,
      );
    }
  };

  const handleRatingPress = () => {
    bottomSheetModalRef.current?.dismiss();
    setShowRatingModal(true);
  };

  const handleCloseRatingModal = () => setShowRatingModal(false);

  const handleRatingChange = (rating: number) => {
    if (!data?.album?.id) return;
    doSetRating.mutate(
      { id: data.album.id, rating },
      {
        onSuccess: () => {
          setShowRatingModal(false);
          toast.show({
            placement: "top",
            duration: TOAST_DURATION.default,
            render: () => (
              <Toast action="success">
                <ToastTitle>{t("app.shared.toastSuccessTitle")}</ToastTitle>
                <ToastDescription>
                  {t("app.shared.rateSuccessMessage")}
                </ToastDescription>
              </Toast>
            ),
          });
        },
        onError: (error) => {
          logError(error);
          toast.show({
            placement: "top",
            duration: TOAST_DURATION.default,
            render: () => (
              <Toast action="error">
                <ToastTitle>{t("app.shared.toastErrorTitle")}</ToastTitle>
                <ToastDescription>
                  {t("app.shared.rateErrorMessage")}
                </ToastDescription>
              </Toast>
            ),
          });
        },
      },
    );
  };

  useEffect(() => {
    if (clipoardCopyDone) {
      const timer = setTimeout(() => {
        setClipoardCopyDone(false);
      }, 1000);
      return () => {
        clearTimeout(timer);
      };
    }
  }, [clipoardCopyDone]);

  const handleCopyShareUrlPress = async () => {
    try {
      if (clipboardText) {
        await Clipboard.setStringAsync(clipboardText);
        setClipoardCopyDone(true);
        toast.show({
          placement: "top",
          duration: TOAST_DURATION.default,
          render: () => (
            <Toast action="success">
              <ToastTitle>{t("app.shared.toastSuccessTitle")}</ToastTitle>
              <ToastDescription>
                {t("app.shared.shareUrlCopiedMessage")}
              </ToastDescription>
            </Toast>
          ),
        });
      }
    } catch (e) {
      logError(e);
      toast.show({
        placement: "top",
        duration: TOAST_DURATION.default,
        render: () => (
          <Toast action="error">
            <ToastTitle>{t("app.shared.toastErrorTitle")}</ToastTitle>
            <ToastDescription>
              {t("app.shared.shareUrlErrorMessage")}
            </ToastDescription>
          </Toast>
        ),
      });
    }
  };

  return (
    <Box className="h-full w-full bg-[#0A0A0C]">
      {/* Dynamic blurred atmospheric backdrop */}
      {coverArtUri ? (
        <Image
          source={{ uri: coverArtUri }}
          style={[
            StyleSheet.absoluteFill,
            { opacity: 0.35, transform: [{ scale: 1.25 }] },
          ]}
          blurRadius={60}
          contentFit="cover"
          transition={400}
        />
      ) : null}
      <LinearGradient
        colors={[
          "rgba(139, 92, 246, 0.15)",
          "rgba(10, 10, 12, 0.75)",
          "#0A0A0C",
          "#0A0A0C",
        ]}
        locations={[0, 0.35, 0.7, 1]}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />

      <AnimatedBox
        className="w-full z-20 absolute top-0 left-0 right-0"
        style={[headerStyle]}
      >
        <Box className="bg-[#0A0A0C]/95 border-b border-white/[0.08]">
          <HStack
            className="items-center justify-between pb-3 px-6"
            style={{ paddingTop: insets.top + (isWideLayout ? 0 : 12) }}
          >
            <FadeOutScaleDown onPress={() => goBackOrHome(router)}>
              <Box className="w-10 h-10 rounded-full bg-white/[0.08] items-center justify-center border border-white/[0.08]">
                <ArrowLeft size={20} color={white} />
              </Box>
            </FadeOutScaleDown>
            <Heading
              numberOfLines={1}
              className="text-white text-center font-bold truncate flex-1 mx-3"
              size="md"
            >
              {data?.album?.name}
            </Heading>
            <Box
              className="w-10 h-10 rounded-full bg-white/[0.08] items-center justify-center border border-white/[0.08]"
              testID="album-header-server-status"
            >
              <ServerStatusIndicator
                size={20}
                color={white}
                icon="server"
                disabled
              />
            </Box>
          </HStack>
        </Box>
      </AnimatedBox>
      <AnimatedLegendList
        recycleItems
        onScroll={scrollHandler}
        contentContainerStyle={{
          paddingBottom: screenBottomPadding + 24,
        }}
        data={isLoading ? loadingData(16) : discRows}
        keyExtractor={(item: AlbumListRow, index: number) =>
          isLoading ? `skeleton-${index}` : item.key
        }
        getItemType={(item: AlbumListRow) => (isLoading ? "track" : item.kind)}
        renderItem={({
          item,
          index,
        }: {
          item: AlbumListRow;
          index: number;
        }) => {
          if (isLoading) {
            return (
              <TrackListItemSkeleton
                index={index}
                showCoverArt={false}
                className="px-6"
              />
            );
          }
          if (item.kind === "disc") {
            return (
              <HStack className="items-center gap-x-2 px-6 mt-6 mb-2">
                <Disc3 size={16} color={gray400} />
                <Heading size="sm" className="text-gray-300">
                  {item.title || t("app.albums.disc", { number: item.disc })}
                </Heading>
              </HStack>
            );
          }
          const trackWithCover =
            item.track.coverArt || !data?.album?.coverArt
              ? item.track
              : { ...item.track, coverArt: data.album.coverArt };
          return (
            <TrackListItem
              track={trackWithCover}
              index={item.trackIndex}
              onPress={handleTrackPress}
              className="px-6 py-2"
              onPlayCallback={handleTrackPressCallback}
              showCoverArt={true}
              showIndex={false}
              showDuration={true}
              disableFirstItemMargin={isMultiDisc}
            />
          );
        }}
        ListHeaderComponent={
          <Box className="w-full">
            {/* Top Navigation Row */}
            <HStack
              className="items-center justify-between px-6 mb-2"
              style={{ paddingTop: insets.top + (isWideLayout ? 0 : 12) }}
            >
              <FadeOutScaleDown
                onPress={() => goBackOrHome(router)}
                className="w-10 h-10 rounded-full bg-white/[0.08] border border-white/[0.08] items-center justify-center"
                testID="album-back-button"
              >
                <ArrowLeft size={20} color={white} />
              </FadeOutScaleDown>
              <Box
                className="w-10 h-10 rounded-full bg-white/[0.08] border border-white/[0.08] items-center justify-center"
                testID="album-top-menu-button"
              >
                <ServerStatusIndicator
                  size={20}
                  color={white}
                  icon="server"
                  disabled
                />
              </Box>
            </HStack>

            {/* Centered Album Artwork */}
            <AnimatedBox
              style={artworkStyle}
              className="self-center items-center justify-center my-3"
            >
              <Box className="relative">
                <Box
                  pointerEvents="none"
                  className="absolute -inset-2 rounded-3xl bg-purple-500/25 blur-lg"
                />
                <ImageWithFallback
                  source={coverArtUri ? { uri: coverArtUri } : undefined}
                  className="w-60 h-60 aspect-square rounded-3xl border border-purple-500/30 overflow-hidden"
                  alt="Album cover"
                  fallback={
                    <Box className="w-60 h-60 aspect-square rounded-3xl bg-zinc-900 border border-purple-500/20 items-center justify-center">
                      <Disc3 size={64} color="#8B5CF6" />
                    </Box>
                  }
                />
              </Box>
            </AnimatedBox>

            {/* Metadata and Actions */}
            <Box className="px-6 mt-3">
              <Heading
                numberOfLines={2}
                className="text-white text-2xl font-bold tracking-tight text-left"
              >
                {data?.album?.name}
              </Heading>

              {/* Release Metadata */}
              <Text className="text-zinc-400 text-sm mt-1.5 mb-5 font-normal">
                {metadataString}
              </Text>

              {/* 4 Action Buttons Row */}
              <HStack className="items-center gap-x-3 mb-5">
                <FadeOutScaleDown
                  onPress={
                    data?.album?.starred
                      ? handleUnfavoritePress
                      : handleFavoritePress
                  }
                  className="w-12 h-12 rounded-2xl bg-white/[0.06] border border-white/[0.1] items-center justify-center active:bg-white/[0.12]"
                  testID="album-favorite-button"
                >
                  <Heart
                    size={20}
                    color={data?.album?.starred ? "#8B5CF6" : "white"}
                    fill={data?.album?.starred ? "#8B5CF6" : "none"}
                  />
                </FadeOutScaleDown>

                <FadeOutScaleDown
                  onPress={
                    albumDownload.status === "all"
                      ? handleRemoveOfflinePress
                      : handleSaveOfflinePress
                  }
                  disabled={!isOnline && albumDownload.status !== "all"}
                  className="w-12 h-12 rounded-2xl bg-white/[0.06] border border-white/[0.1] items-center justify-center active:bg-white/[0.12]"
                  testID="album-download-button"
                >
                  {albumDownload.isRemoving ? (
                    <Spinner size="small" color="#8B5CF6" />
                  ) : albumDownload.status === "downloading" ? (
                    <Box className="w-10 h-10 items-center justify-center">
                      <Svg width={36} height={36} viewBox="0 0 36 36">
                        <SvgCircle
                          cx={18}
                          cy={18}
                          r={14}
                          stroke="rgba(139,92,246,0.25)"
                          strokeWidth={3}
                          fill="transparent"
                        />
                        <SvgCircle
                          cx={18}
                          cy={18}
                          r={14}
                          stroke="#8B5CF6"
                          strokeWidth={3}
                          fill="transparent"
                          strokeDasharray={87.96}
                          strokeDashoffset={
                            87.96 * (1 - albumDownloadPercent / 100)
                          }
                          strokeLinecap="round"
                          transform="rotate(-90 18 18)"
                        />
                      </Svg>
                      <Box className="absolute inset-0 items-center justify-center">
                        <Text className="text-[#8B5CF6] font-bold text-[10px]">
                          {albumDownloadPercent}%
                        </Text>
                      </Box>
                    </Box>
                  ) : albumDownload.status === "all" ? (
                    <DownloadedBadge size={22} />
                  ) : (
                    <Download size={20} color="white" />
                  )}
                </FadeOutScaleDown>

                <FadeOutScaleDown
                  onPress={handleAddToPlaylistPress}
                  className="w-12 h-12 rounded-2xl bg-white/[0.06] border border-white/[0.1] items-center justify-center active:bg-white/[0.12]"
                  testID="album-add-playlist-button"
                >
                  <ListPlus size={20} color="white" />
                </FadeOutScaleDown>

                <FadeOutScaleDown
                  onPress={handlePresentModalPress}
                  className="w-12 h-12 rounded-2xl bg-white/[0.06] border border-white/[0.1] items-center justify-center active:bg-white/[0.12]"
                  testID="album-more-button"
                >
                  <EllipsisVertical size={20} color="white" />
                </FadeOutScaleDown>
              </HStack>

              {/* 2 Playback Buttons: Play All & Shuffle */}
              <HStack className="items-center mb-6">
                <FadeOutScaleDown
                  onPress={handlePlayPress}
                  disabled={!isActiveSource && !hasPlayableTracks}
                  className="flex-1 mr-3 rounded-full overflow-hidden"
                  testID="album-play-all-button"
                >
                  <LinearGradient
                    colors={["#8B5CF6", "#7C3AED"]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={{ borderRadius: 9999, overflow: "hidden" }}
                    className="h-13 rounded-full flex-row items-center justify-center border border-purple-400/30 shadow-lg shadow-purple-500/40"
                  >
                    {isActiveSource && isPlaying ? (
                      <CirclePause size={18} color="white" />
                    ) : (
                      <CirclePlay size={18} color="white" />
                    )}
                    <Text className="text-white font-bold text-base ml-2">
                      {t("app.shared.playAll", { defaultValue: "Play All" })}
                    </Text>
                  </LinearGradient>
                </FadeOutScaleDown>

                <FadeOutScaleDown
                  onPress={handleShuffleAllPress}
                  disabled={!hasPlayableTracks}
                  className="flex-1"
                  testID="album-shuffle-button"
                >
                  <HStack className="h-13 rounded-full border border-purple-500/80 bg-purple-500/10 items-center justify-center active:bg-purple-500/20">
                    <Shuffle size={18} color="white" />
                    <Text className="text-white font-bold text-base ml-2">
                      {t("app.shared.shuffle", { defaultValue: "Shuffle" })}
                    </Text>
                  </HStack>
                </FadeOutScaleDown>
              </HStack>
            </Box>

            {error && <ErrorDisplay error={error} />}
          </Box>
        }
        ListFooterComponent={
          <VStack className="my-6">
            <Text className="text-white font-bold px-6">
              {`${t("app.shared.songCount", { count: data?.album?.songCount ?? 0 })} `}{" "}
              ⦁ {formatDuration(data?.album?.duration || 0)}
            </Text>
            {data?.album?.recordLabels?.map((recordLabel) => (
              <Text
                className="text-primary-100 text-sm px-6"
                key={recordLabel.name}
              >
                © {recordLabel.name}
              </Text>
            ))}
            {(() => {
              const moreAlbums = discoverMoreData?.artist?.album
                ?.filter((album) => album.id !== data?.album?.id)
                ?.slice(0, 4);
              if (
                !discoverMoreIsLoading &&
                !discoverMoreError &&
                !moreAlbums?.length
              ) {
                return null;
              }
              return (
                <VStack>
                  <HStack className="mt-6 mb-4 items-center justify-between gap-x-4 px-6">
                    <Heading
                      numberOfLines={1}
                      size="xl"
                      className="text-white flex-1 truncate"
                    >
                      {t("app.albums.moreFromArtist", {
                        artist: discoverMoreData?.artist?.name,
                      })}
                    </Heading>
                    <FadeOutScaleDown
                      href={{
                        pathname: "/artists/[id]/discography",
                        params: {
                          id: discoverMoreData?.artist?.id ?? "",
                          name: t("app.albums.moreFromArtist", {
                            artist: discoverMoreData?.artist?.name,
                          }),
                        },
                      }}
                    >
                      <Text numberOfLines={1} className="text-gray-200">
                        {t("app.albums.seeAll")}
                      </Text>
                    </FadeOutScaleDown>
                  </HStack>
                  {discoverMoreError ? (
                    <ErrorDisplay error={discoverMoreError} />
                  ) : (
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerClassName="pl-6 mb-6"
                    >
                      {discoverMoreIsLoading
                        ? loadingData(4).map((_, index) => (
                            <AlbumListItemSkeleton
                              key={`discover-more-${index}`}
                              index={index}
                              layout="horizontal"
                            />
                          ))
                        : moreAlbums?.map((album, index) => (
                            <AlbumListItem
                              key={album.id}
                              album={album}
                              index={index}
                              layout="horizontal"
                            />
                          ))}
                    </ScrollView>
                  )}
                </VStack>
              );
            })()}
          </VStack>
        }
        ListEmptyComponent={<EmptyDisplay />}
        // contentContainerStyle={{ paddingHorizontal: 24 }}
        showsVerticalScrollIndicator={false}
      />
      <CenteredBottomSheetModal
        ref={bottomSheetShareModalRef}
        enableHalfExpand={false}
        backgroundStyle={{
          backgroundColor: "rgb(41, 41, 41)",
        }}
        handleIndicatorStyle={{
          backgroundColor: "#b3b3b3",
        }}
      >
        <BottomSheetScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ alignItems: "center" }}
        >
          <Box className="p-6 w-full mb-12">
            <HStack className="items-center">
              <FadeOutScaleDown
                className="flex-row gap-x-4 items-center justify-between flex-1  overflow-hidden"
                onPress={handleCopyShareUrlPress}
              >
                {clipoardCopyDone ? (
                  <ClipboardCheck size={24} color={emerald500} />
                ) : (
                  <ClipboardIcon size={24} color={gray200} />
                )}
                <Text
                  className="text-lg text-gray-200 py-1 px-3 bg-primary-900 rounded-xl  flex-1 grow"
                  ellipsizeMode="tail"
                  numberOfLines={1}
                >
                  {clipboardText}
                </Text>
              </FadeOutScaleDown>
            </HStack>
          </Box>
        </BottomSheetScrollView>
      </CenteredBottomSheetModal>
      <CenteredBottomSheetModal
        ref={bottomSheetModalRef}
        backgroundStyle={{
          backgroundColor: "rgb(41, 41, 41)",
        }}
        handleIndicatorStyle={{
          backgroundColor: "#b3b3b3",
        }}
      >
        <BottomSheetScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ alignItems: "center" }}
        >
          <Box className="p-6 w-full mb-12">
            <HStack className="items-center">
              <ImageWithFallback
                source={
                  data?.album?.coverArt
                    ? { uri: artworkUrl(data?.album?.coverArt) }
                    : undefined
                }
                className="w-16 h-16 rounded-md aspect-square"
                alt="Album cover"
                fallback={
                  <Box className="w-16 h-16 aspect-square rounded-md bg-primary-800 items-center justify-center">
                    <Disc3 size={24} color={white} />
                  </Box>
                }
              />
              <VStack className="ml-4 flex-1">
                <Heading
                  className="text-white font-normal"
                  size="lg"
                  numberOfLines={1}
                >
                  {data?.album?.name}
                </Heading>
                <Text numberOfLines={1} className="text-md text-primary-100">
                  {data?.album?.artist}
                </Text>
              </VStack>
            </HStack>
            <VStack className="mt-6 gap-y-8">
              <FadeOutScaleDown onPress={handleAddAllToFavoritesPress}>
                <HStack className="items-center">
                  <Heart size={24} color={gray200} />
                  <Text className="ml-4 text-lg text-gray-200">
                    {t("app.albums.addAllToFavorites")}
                  </Text>
                </HStack>
              </FadeOutScaleDown>
              <FadeOutScaleDown onPress={handleAddToPlaylistPress}>
                <HStack className="items-center">
                  <PlusCircle size={24} color={gray200} />
                  <Text className="ml-4 text-lg text-gray-200">
                    {t("app.albums.addToPlaylist")}
                  </Text>
                </HStack>
              </FadeOutScaleDown>
              {capabilities.offlineDownload &&
                albumDownload.status !== "none" &&
                albumDownload.drift.added.length +
                  albumDownload.drift.removed.length >
                  0 && (
                  <FadeOutScaleDown
                    onPress={handleUpdateOfflinePress}
                    disabled={!isOnline}
                  >
                    <HStack className="items-center">
                      <RefreshCw size={24} color={gray200} />
                      <Text className="ml-4 text-lg text-gray-200">
                        {t("app.shared.offline.updateDownloads", {
                          added: albumDownload.drift.added.length,
                          removed: albumDownload.drift.removed.length,
                        })}
                      </Text>
                    </HStack>
                  </FadeOutScaleDown>
                )}
              {capabilities.offlineDownload &&
                (albumDownload.isRemoving ? (
                  <HStack className="items-center">
                    <Box className="size-6 items-center justify-center">
                      <Spinner size="small" color={gray400} />
                    </Box>
                    <Text className="ml-4 text-lg text-gray-400">
                      {t("app.shared.offline.removingDownloads")}
                    </Text>
                  </HStack>
                ) : albumDownload.status === "downloading" ? (
                  <HStack className="items-center">
                    <Download size={24} color={gray400} />
                    <Text className="ml-4 text-lg text-gray-400">
                      {t("app.shared.offline.savingForOffline")} (
                      <CollectionDownloadedCount
                        trackedIds={albumDownload.trackedIds}
                      />
                      /{albumDownload.total})
                    </Text>
                  </HStack>
                ) : albumDownload.status === "all" ? (
                  <FadeOutScaleDown onPress={handleRemoveOfflinePress}>
                    <HStack className="items-center">
                      <X size={24} color={red500} />
                      <Text className="ml-4 text-lg text-red-400">
                        {t("app.shared.offline.removeOfflineDownloads")}
                      </Text>
                    </HStack>
                  </FadeOutScaleDown>
                ) : (
                  <>
                    <FadeOutScaleDown
                      onPress={handleSaveOfflinePress}
                      disabled={!isOnline}
                    >
                      <HStack className="items-center">
                        <Box className="size-6 rounded-full bg-emerald-500 items-center justify-center">
                          <ArrowDown size={20} color={black} />
                        </Box>
                        <Text className="ml-4 text-lg text-emerald-400">
                          {t("app.shared.offline.saveForOfflineListening")}
                        </Text>
                      </HStack>
                    </FadeOutScaleDown>
                    {albumDownload.status === "partial" &&
                      albumDownload.isRegistered && (
                        <FadeOutScaleDown onPress={handleRemoveOfflinePress}>
                          <HStack className="items-center">
                            <X size={24} color={red500} />
                            <Text className="ml-4 text-lg text-red-400">
                              {t("app.shared.offline.removeOfflineDownloads")}
                            </Text>
                          </HStack>
                        </FadeOutScaleDown>
                      )}
                  </>
                ))}
              <FadeOutScaleDown
                onPress={handleGoToArtistPress}
                disabled={!artistReachable}
              >
                <HStack className="items-center">
                  <User size={24} color={gray200} />
                  <Text className="ml-4 text-lg text-gray-200">
                    {t("app.albums.goToArtist")}
                  </Text>
                </HStack>
              </FadeOutScaleDown>
              <FadeOutScaleDown onPress={handlePlayNextPress}>
                <HStack className="items-center">
                  <ListStart size={24} color={gray200} />
                  <Text className="ml-4 text-lg text-gray-200">
                    {t("app.albums.playNext")}
                  </Text>
                </HStack>
              </FadeOutScaleDown>
              <FadeOutScaleDown onPress={handleAddToQueuePress}>
                <HStack className="items-center">
                  <ListPlus size={24} color={gray200} />
                  <Text className="ml-4 text-lg text-gray-200">
                    {t("app.albums.addToQueue")}
                  </Text>
                </HStack>
              </FadeOutScaleDown>
              <FadeOutScaleDown
                testID="album-select-multiple-button"
                onPress={handleSelectMultiplePress}
                disabled={!albumTracks?.length}
              >
                <HStack className="items-center">
                  <ListChecks size={24} color={gray200} />
                  <Text className="ml-4 text-lg text-gray-200">
                    {t("app.albums.selectTracks")}
                  </Text>
                </HStack>
              </FadeOutScaleDown>
              {capabilities.setRating && (
                <FadeOutScaleDown onPress={handleRatingPress}>
                  <HStack className="items-center justify-between">
                    <HStack className="items-center">
                      <Star size={24} color={gray200} />
                      <Text className="ml-4 text-lg text-gray-200">
                        {t("app.albums.rate")}
                      </Text>
                    </HStack>
                    <HStack className="items-center">
                      {!!data?.album?.userRating && (
                        <Text className="ml-4 text-lg text-emerald-500">
                          {data?.album?.userRating}/5
                        </Text>
                      )}
                    </HStack>
                  </HStack>
                </FadeOutScaleDown>
              )}
              {capabilities.sharing && (
                <FadeOutScaleDown
                  onPress={handleSharePress}
                  disabled={!isOnline}
                >
                  <HStack className="items-center">
                    <Share2 size={24} color={gray200} />
                    <Text className="ml-4 text-lg text-gray-200">
                      {t("app.albums.share")}
                    </Text>
                  </HStack>
                </FadeOutScaleDown>
              )}
              {data?.album?.musicBrainzId && (
                <FadeOutScaleDown
                  onPress={handleMusicBrainzPress}
                  disabled={!isOnline}
                >
                  <HStack className="items-center">
                    <MusicBrainz width={24} height={24} fill={gray200} />
                    <Text className="ml-4 text-lg text-gray-200">
                      {t("app.albums.musicBrainz")}
                    </Text>
                  </HStack>
                </FadeOutScaleDown>
              )}
              {data?.album?.name && data?.album?.artist && (
                <FadeOutScaleDown
                  onPress={handleLastFMPress}
                  disabled={!isOnline}
                >
                  <HStack className="items-center">
                    <LastFM width={24} height={24} fill={gray200} />
                    <Text className="ml-4 text-lg text-gray-200">
                      {t("app.albums.lastFM")}
                    </Text>
                  </HStack>
                </FadeOutScaleDown>
              )}
            </VStack>
          </Box>
        </BottomSheetScrollView>
      </CenteredBottomSheetModal>
      <RatingModal
        isOpen={showRatingModal}
        onClose={handleCloseRatingModal}
        title={t("app.albums.rateModalTitle")}
        value={data?.album?.userRating || 0}
        onConfirm={handleRatingChange}
        isPending={doSetRating.isPending}
      />
      <RemoveDownloadsDialog
        isOpen={showRemoveDownloadsDialog}
        onClose={() => setShowRemoveDownloadsDialog(false)}
        onConfirm={handleConfirmRemoveOffline}
        trackedIds={albumDownload.trackedIds}
      />
    </Box>
  );
}
