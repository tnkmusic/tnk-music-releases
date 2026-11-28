import {
  type BottomSheetModal,
  BottomSheetScrollView,
} from "@gorhom/bottom-sheet";
import { useRouter } from "expo-router";
import ChevronRight from "lucide-react-native/dist/esm/icons/chevron-right.mjs";
import CloudDownload from "lucide-react-native/dist/esm/icons/cloud-download.mjs";
import Drama from "lucide-react-native/dist/esm/icons/drama.mjs";
import Fingerprint from "lucide-react-native/dist/esm/icons/fingerprint-pattern.mjs";
import ListMusic from "lucide-react-native/dist/esm/icons/list-music.mjs";
import Podcast from "lucide-react-native/dist/esm/icons/mic-signal.mjs";
import Plus from "lucide-react-native/dist/esm/icons/plus.mjs";
import Radio from "lucide-react-native/dist/esm/icons/radio.mjs";
import Sparkles from "lucide-react-native/dist/esm/icons/sparkles.mjs";
import Wand2 from "lucide-react-native/dist/esm/icons/wand-sparkles.mjs";
import Waypoints from "lucide-react-native/dist/esm/icons/waypoints.mjs";
import { forwardRef, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import CenteredBottomSheetModal from "@/components/CenteredBottomSheetModal";
import FadeOutScaleDown from "@/components/FadeOutScaleDown";
import { Box } from "@/components/ui/box";
import { Heading } from "@/components/ui/heading";
import { HStack } from "@/components/ui/hstack";
import { Text } from "@/components/ui/text";
import { VStack } from "@/components/ui/vstack";
import { useCapabilities } from "@/hooks/useCapabilities";
import { useIsOnline } from "@/hooks/useIsOnline";
import useAudioMuse, {
  selectAiProvider,
  selectFingerprintAvailable,
  selectSimilarTracksAvailable,
  selectSongPathAvailable,
} from "@/stores/audioMuse";
import useAuth from "@/stores/auth";
import useLidarr from "@/stores/lidarr";
import useSoulSync from "@/stores/soulsync";
import useTidarr from "@/stores/tidarr";
import { supportsSmartPlaylists } from "@/utils/navidromeVersion";

interface AddOptionRowProps {
  icon: ReactNode;
  title: string;
  description: string;
  onPress: () => void;
  disabled?: boolean;
}

function AddOptionRow({
  icon,
  title,
  description,
  onPress,
  disabled = false,
}: AddOptionRowProps) {
  return (
    <FadeOutScaleDown
      onPress={onPress}
      disabled={disabled}
      className={`p-3.5 rounded-xl border border-white/[0.06] bg-[#141318] active:bg-[#1E1733] active:border-purple-500/40 ${
        disabled ? "opacity-50" : ""
      }`}
    >
      <HStack className="items-center justify-between">
        <HStack className="items-center flex-1 mr-3">
          <Box className="w-10 h-10 rounded-xl bg-purple-950/60 border border-purple-500/20 items-center justify-center mr-3.5">
            {icon}
          </Box>
          <VStack className="flex-1">
            <Heading
              numberOfLines={1}
              className="text-white font-semibold text-sm leading-tight"
            >
              {title}
            </Heading>
            <Text
              numberOfLines={1}
              className="text-zinc-400 text-xs mt-0.5 leading-tight"
            >
              {description}
            </Text>
          </VStack>
        </HStack>
        <ChevronRight size={18} color="#71717A" />
      </HStack>
    </FadeOutScaleDown>
  );
}

const AddBottomSheet = forwardRef<BottomSheetModal>((_props, ref) => {
  const { t } = useTranslation();
  const router = useRouter();
  const hasNavidromeNative = useAuth((s) => s.hasNavidromeNative);
  const serverVersion = useAuth((s) => s.serverVersion);
  const capabilities = useCapabilities();
  const isOnline = useIsOnline();

  const isLidarrConnected = useLidarr((s) => s.isConnected);
  const isSoulSyncConnected = useSoulSync((s) => s.isConnected);
  const isTidarrConnected = useTidarr((s) => s.isConnected);
  const hasDownloader =
    isLidarrConnected || isSoulSyncConnected || isTidarrConnected;

  const audioMuseAiProvider = useAudioMuse(selectAiProvider);
  const showAiPlaylist =
    useAudioMuse((s) => s.isConnected) && !!audioMuseAiProvider;
  const showFingerprint = useAudioMuse(selectFingerprintAvailable);
  const showSongPath = useAudioMuse(selectSongPathAvailable);
  const showMoodPlaylist = useAudioMuse(selectSimilarTracksAvailable);
  const showSmartPlaylist =
    capabilities.smartPlaylists &&
    hasNavidromeNative &&
    supportsSmartPlaylists(serverVersion);

  const dismiss = () => {
    if (ref && typeof ref !== "function") {
      ref.current?.dismiss();
    }
  };

  const handleCreatePlaylistPress = () => {
    dismiss();
    router.navigate("/playlists/new");
  };

  const handleCreateSmartPlaylistPress = () => {
    dismiss();
    router.navigate("/playlists/new-smart");
  };

  const handleCreateAiPlaylistPress = () => {
    dismiss();
    router.navigate("/playlists/new-ai");
  };

  const handleCreateFingerprintPlaylistPress = () => {
    dismiss();
    router.navigate("/playlists/new-fingerprint");
  };

  const handleCreateSongPathPress = () => {
    dismiss();
    router.navigate("/playlists/new-path");
  };

  const handleCreateMoodPlaylistPress = () => {
    dismiss();
    router.navigate("/playlists/new-mood");
  };

  const handleCreateInternetRadioStationPress = () => {
    dismiss();
    router.navigate("/internet-radio-stations/new");
  };

  const handleCreatePodcastChannelPress = () => {
    dismiss();
    router.navigate("/podcast-channels/new");
  };

  const handleAddMusicPress = () => {
    dismiss();
    router.navigate("/settings/downloaders");
  };

  return (
    <CenteredBottomSheetModal
      ref={ref}
      enablePanDownToClose={true}
      enableHalfExpand={false}
      backgroundStyle={{
        backgroundColor: "#16141F",
        borderTopWidth: 1,
        borderColor: "rgba(139, 92, 246, 0.25)",
      }}
      handleIndicatorStyle={{
        backgroundColor: "#71717A",
      }}
    >
      <BottomSheetScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ alignItems: "center" }}
      >
        <Box className="p-6 w-full mb-12">
          <HStack className="items-center mb-6">
            <Box className="w-10 h-10 rounded-xl bg-purple-950/60 border border-purple-500/30 items-center justify-center mr-3.5">
              <Plus size={20} color="#A78BFA" />
            </Box>
            <VStack className="flex-1">
              <Heading className="text-white font-bold" size="md">
                {t("app.create.title", { defaultValue: "Add to Library" })}
              </Heading>
              <Text className="text-zinc-400 text-xs mt-0.5">
                Create playlists or add new music
              </Text>
            </VStack>
          </HStack>

          <VStack className="gap-y-2.5">
            <AddOptionRow
              icon={<ListMusic size={22} color="#A78BFA" />}
              title={t("app.create.playlistTitle")}
              description={t("app.create.playlistDescription")}
              onPress={handleCreatePlaylistPress}
              disabled={!isOnline}
            />

            {showSmartPlaylist && (
              <AddOptionRow
                icon={<Wand2 size={22} color="#A78BFA" />}
                title={t("app.create.smartPlaylistTitle")}
                description={t("app.create.smartPlaylistDescription")}
                onPress={handleCreateSmartPlaylistPress}
                disabled={!isOnline}
              />
            )}

            {showAiPlaylist && (
              <AddOptionRow
                icon={<Sparkles size={22} color="#A78BFA" />}
                title={t("app.create.aiPlaylistTitle")}
                description={t("app.create.aiPlaylistDescription")}
                onPress={handleCreateAiPlaylistPress}
                disabled={!isOnline}
              />
            )}

            {showFingerprint && (
              <AddOptionRow
                icon={<Fingerprint size={22} color="#A78BFA" />}
                title={t("app.create.fingerprintTitle")}
                description={t("app.create.fingerprintDescription")}
                onPress={handleCreateFingerprintPlaylistPress}
                disabled={!isOnline}
              />
            )}

            {showSongPath && (
              <AddOptionRow
                icon={<Waypoints size={22} color="#A78BFA" />}
                title={t("app.create.songPathTitle")}
                description={t("app.create.songPathDescription")}
                onPress={handleCreateSongPathPress}
                disabled={!isOnline}
              />
            )}

            {showMoodPlaylist && (
              <AddOptionRow
                icon={<Drama size={22} color="#A78BFA" />}
                title={t("app.create.moodPlaylistTitle")}
                description={t("app.create.moodPlaylistDescription")}
                onPress={handleCreateMoodPlaylistPress}
                disabled={!isOnline}
              />
            )}

            {capabilities.internetRadio && (
              <AddOptionRow
                icon={<Radio size={22} color="#A78BFA" />}
                title={t("app.create.internetRadioStationTitle")}
                description={t("app.create.internetRadioStationDescription")}
                onPress={handleCreateInternetRadioStationPress}
                disabled={!isOnline}
              />
            )}

            {capabilities.podcasts && (
              <AddOptionRow
                icon={<Podcast size={22} color="#A78BFA" />}
                title={t("app.create.podcastChannelTitle")}
                description={t("app.create.podcastChannelDescription")}
                onPress={handleCreatePodcastChannelPress}
                disabled={!isOnline}
              />
            )}

            {hasDownloader && (
              <AddOptionRow
                icon={<CloudDownload size={22} color="#A78BFA" />}
                title={t("app.create.downloaderTitle")}
                description={t("app.create.downloaderDescription")}
                onPress={handleAddMusicPress}
                disabled={!isOnline}
              />
            )}
          </VStack>
        </Box>
      </BottomSheetScrollView>
    </CenteredBottomSheetModal>
  );
});

AddBottomSheet.displayName = "AddBottomSheet";

export default AddBottomSheet;
