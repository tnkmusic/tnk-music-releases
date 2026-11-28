import type { BottomSheetModal } from "@gorhom/bottom-sheet";
import { type Href, useRouter } from "expo-router";
import AudioWaveform from "lucide-react-native/dist/esm/icons/audio-waveform.mjs";
import Bell from "lucide-react-native/dist/esm/icons/bell.mjs";
import ChevronRight from "lucide-react-native/dist/esm/icons/chevron-right.mjs";
import Clock from "lucide-react-native/dist/esm/icons/clock.mjs";
import FileText from "lucide-react-native/dist/esm/icons/file-text.mjs";
import Layers from "lucide-react-native/dist/esm/icons/layers.mjs";
import LogOut from "lucide-react-native/dist/esm/icons/log-out.mjs";
import RefreshCw from "lucide-react-native/dist/esm/icons/refresh-cw.mjs";
import Sparkles from "lucide-react-native/dist/esm/icons/sparkles.mjs";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable } from "react-native";
import FadeOutScaleDown from "@/components/FadeOutScaleDown";
import ConfirmActionDialog from "@/components/settings/ConfirmActionDialog";
import SettingsScreenScaffold from "@/components/settings/SettingsScreenScaffold";
import SleepTimerSheet from "@/components/settings/SleepTimerSheet";
import { Box } from "@/components/ui/box";
import { Heading } from "@/components/ui/heading";
import { HStack } from "@/components/ui/hstack";
import { Switch } from "@/components/ui/switch";
import { Text } from "@/components/ui/text";
import { VStack } from "@/components/ui/vstack";
import { useSleepTimer } from "@/services/sleepTimer";
import useApp from "@/stores/app";
import { useAuthBase } from "@/stores/auth";

interface SettingsNavRowProps {
  icon: ReactNode;
  title: string;
  description?: string;
  href?: Href;
  onPress?: () => void;
  showDivider?: boolean;
}

function SettingsNavRow({
  icon,
  title,
  description,
  href,
  onPress,
  showDivider = true,
}: SettingsNavRowProps) {
  const content = (
    <Box className="px-4 py-3.5 active:bg-white/[0.04]">
      <HStack className="items-center justify-between">
        <HStack className="items-center flex-1 mr-3">
          <Box className="w-7 items-center justify-center mr-3">{icon}</Box>
          <VStack className="flex-1">
            <Text className="text-white font-semibold text-sm leading-snug">
              {title}
            </Text>
            {description ? (
              <Text
                className="text-zinc-400 text-xs mt-0.5 leading-snug"
                numberOfLines={1}
              >
                {description}
              </Text>
            ) : null}
          </VStack>
        </HStack>
        <ChevronRight size={18} color="#71717A" />
      </HStack>
    </Box>
  );

  return (
    <Box>
      {href ? (
        <FadeOutScaleDown href={href}>{content}</FadeOutScaleDown>
      ) : (
        <FadeOutScaleDown onPress={onPress}>{content}</FadeOutScaleDown>
      )}
      {showDivider && <Box className="h-[1px] bg-white/[0.06] ml-14 mr-4" />}
    </Box>
  );
}

interface SettingsSwitchRowProps {
  icon: ReactNode;
  title: string;
  description?: string;
  value: boolean;
  onToggle: (val: boolean) => void;
  showDivider?: boolean;
}

function SettingsSwitchRow({
  icon,
  title,
  description,
  value,
  onToggle,
  showDivider = true,
}: SettingsSwitchRowProps) {
  return (
    <Box>
      <Box className="px-4 py-3.5">
        <HStack className="items-center justify-between">
          <HStack className="items-center flex-1 mr-3">
            <Box className="w-7 items-center justify-center mr-3">{icon}</Box>
            <VStack className="flex-1">
              <Text className="text-white font-semibold text-sm leading-snug">
                {title}
              </Text>
              {description ? (
                <Text
                  className="text-zinc-400 text-xs mt-0.5 leading-snug"
                  numberOfLines={1}
                >
                  {description}
                </Text>
              ) : null}
            </VStack>
          </HStack>
          <Switch
            size="md"
            trackColor={{
              false: "#3F3F46",
              true: "#8B5CF6",
            }}
            thumbColor="#FFFFFF"
            value={value}
            onToggle={onToggle}
          />
        </HStack>
      </Box>
      {showDivider && <Box className="h-[1px] bg-white/[0.06] ml-14 mr-4" />}
    </Box>
  );
}

function SettingsCategoryHeader({
  icon,
  title,
}: {
  icon: ReactNode;
  title: string;
}) {
  return (
    <HStack className="items-center gap-x-2.5 mb-2.5 mt-2 px-1">
      {icon}
      <Heading className="text-white font-bold text-base">{title}</Heading>
    </HStack>
  );
}

export default function SettingsMenu() {
  const { t } = useTranslation();
  const router = useRouter();
  const [isSignOutDialogOpen, setIsSignOutDialogOpen] = useState(false);

  const notificationsEnabled = useApp((store) => store.notificationsEnabled);
  const setNotificationsEnabled = useApp(
    (store) => store.setNotificationsEnabled,
  );
  const crossfadeEnabled = useApp((store) => store.crossfadeEnabled);
  const setCrossfadeEnabled = useApp((store) => store.setCrossfadeEnabled);
  const lyricsSource = useApp((store) => store.lyricsSource);
  const setLyricsSource = useApp((store) => store.setLyricsSource);

  const sleepEndsAt = useSleepTimer((s) => s.endsAt);
  const sleepEndOfTrack = useSleepTimer((s) => s.endOfTrack);
  const sleepActive = sleepEndsAt != null || sleepEndOfTrack;
  const [sleepNow, setSleepNow] = useState(() => Date.now());

  useEffect(() => {
    if (sleepEndsAt == null) return;
    const interval = setInterval(() => setSleepNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, [sleepEndsAt]);

  const sleepMinutesLeft =
    sleepEndsAt != null
      ? Math.max(0, Math.round((sleepEndsAt - sleepNow) / 60000))
      : 0;

  const sleepSubtitle = sleepActive
    ? sleepEndOfTrack
      ? "Active • End of track"
      : `Active • ${sleepMinutesLeft} min left`
    : "Stop playback after a set time";

  const bottomSheetSleepTimerModalRef = useRef<BottomSheetModal>(null);

  const handleConfirmSignOut = () => {
    setIsSignOutDialogOpen(false);
    useAuthBase.getState().logout();
    router.replace("/(auth)/login");
  };

  return (
    <SettingsScreenScaffold
      title={t("app.settings.title")}
      overlays={
        <>
          <ConfirmActionDialog
            isOpen={isSignOutDialogOpen}
            onClose={() => setIsSignOutDialogOpen(false)}
            title={t("app.settings.menu.signOut.confirmTitle", {
              defaultValue: "Sign out?",
            })}
            description={t("app.settings.menu.signOut.confirmMessage", {
              defaultValue: "Are you sure you want to sign out of TnK Music?",
            })}
            confirmLabel={t("app.settings.menu.signOut.confirmAction", {
              defaultValue: "Sign out",
            })}
            cancelLabel={t("app.settings.menu.signOut.cancelAction", {
              defaultValue: "Cancel",
            })}
            confirmVariant="danger"
            onConfirm={handleConfirmSignOut}
          />

          <SleepTimerSheet modalRef={bottomSheetSleepTimerModalRef} />
        </>
      }
    >
      <VStack className="gap-y-1">
        {/* Category 1: App & Experience */}
        <SettingsCategoryHeader
          icon={<Layers size={18} color="#8B5CF6" />}
          title="App & Experience"
        />
        <Box className="bg-[#141318] border border-white/[0.08] rounded-2xl overflow-hidden mb-6">
          <SettingsSwitchRow
            icon={<Bell size={20} color="white" />}
            title="Notifications"
            description="Get updates, new releases and more"
            value={notificationsEnabled}
            onToggle={setNotificationsEnabled}
          />
          <SettingsNavRow
            icon={<RefreshCw size={20} color="white" />}
            title={t("app.settings.menu.updates.title", {
              defaultValue: "Updates",
            })}
            description={t("app.settings.menu.updates.description", {
              defaultValue: "Check for and install app updates",
            })}
            href="/settings/updates"
            showDivider={false}
          />
        </Box>

        {/* Category 2: Additional Features */}
        <SettingsCategoryHeader
          icon={<Sparkles size={18} color="#8B5CF6" />}
          title="Additional Features"
        />
        <Box className="bg-[#141318] border border-white/[0.08] rounded-2xl overflow-hidden mb-6">
          <SettingsNavRow
            icon={<Clock size={20} color="white" />}
            title="Sleep timer"
            description={sleepSubtitle}
            onPress={() => bottomSheetSleepTimerModalRef.current?.present()}
          />
          <SettingsSwitchRow
            icon={<FileText size={20} color="white" />}
            title="Lyrics"
            description="Show lyrics for supported songs"
            value={lyricsSource !== "off"}
            onToggle={(active) => setLyricsSource(active ? "all" : "off")}
          />
          <SettingsSwitchRow
            icon={<AudioWaveform size={20} color="white" />}
            title="Crossfade"
            description="Smooth transition between songs"
            value={crossfadeEnabled}
            onToggle={setCrossfadeEnabled}
            showDivider={false}
          />
        </Box>

        {/* Sign out */}
        <Pressable
          testID="settings-sign-out-button"
          onPress={() => setIsSignOutDialogOpen(true)}
          className="mb-8"
        >
          <HStack className="items-center justify-between px-4 py-3.5 rounded-2xl bg-[rgba(239,68,68,0.08)] border border-red-500/30 active:bg-red-950/30 active:border-red-500/50">
            <HStack className="items-center flex-1 mr-3">
              <LogOut size={22} color="#EF4444" />
              <VStack className="ml-3.5 flex-1">
                <Text className="text-[#EF4444] font-bold text-base leading-tight">
                  {t("app.settings.menu.signOut.title", {
                    defaultValue: "Sign out",
                  })}
                </Text>
                <Text className="text-zinc-400 text-xs mt-0.5 leading-tight">
                  {t("app.settings.menu.signOut.description", {
                    defaultValue: "Log out and return to the sign in page",
                  })}
                </Text>
              </VStack>
            </HStack>
            <ChevronRight size={18} color="#EF4444" />
          </HStack>
        </Pressable>
      </VStack>
    </SettingsScreenScaffold>
  );
}
