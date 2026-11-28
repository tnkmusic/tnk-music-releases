import { useRouter } from "expo-router";
import Cast from "lucide-react-native/dist/esm/icons/cast.mjs";
import Download from "lucide-react-native/dist/esm/icons/download.mjs";
import Settings from "lucide-react-native/dist/esm/icons/settings.mjs";
import { memo } from "react";
import { Pressable } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import ServerStatusIndicator from "@/components/auth/ServerStatusIndicator";
import { openOutputSheet } from "@/components/player/OutputSheet";
import { openServerConnectionDetailsSheet } from "@/components/player/ServerConnectionDetailsSheet";
import { Box } from "@/components/ui/box";
import { HStack } from "@/components/ui/hstack";
import { Text } from "@/components/ui/text";
import useCast from "@/stores/cast";
import useJukebox from "@/stores/jukebox";
import useUpnp from "@/stores/upnp";

function OfflineHeader() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const jukeboxActive = useJukebox((s) => s.active);
  const upnpConnected = useUpnp((s) => s.connected);
  const casting = useCast((s) => s.active);
  const playingRemotely = jukeboxActive || upnpConnected || casting;

  const handleSettingsPress = () => {
    router.push("/settings");
  };

  return (
    <Box
      style={{
        paddingTop: Math.max(insets.top, 12) + 4,
        paddingHorizontal: 16,
        paddingBottom: 8,
      }}
    >
      <Box
        style={{
          backgroundColor: "rgba(18, 14, 28, 0.58)",
          borderRadius: 24,
          borderWidth: 1,
          borderColor: "rgba(255, 255, 255, 0.08)",
          paddingHorizontal: 16,
          paddingVertical: 10,
          elevation: 4,
          shadowColor: "#000",
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: 0.25,
          shadowRadius: 10,
        }}
      >
        <HStack className="items-center justify-between">
          <HStack className="items-center gap-x-2.5">
            <Download size={22} color="#8B5CF6" />
            <Text className="text-white font-bold text-xl tracking-tight">
              Offline Music
            </Text>
          </HStack>

          <HStack className="items-center gap-x-3.5">
            <Pressable
              hitSlop={12}
              accessibilityRole="button"
              accessibilityLabel="Cast or output device"
              onPress={openOutputSheet}
              className="p-1 rounded-full items-center justify-center active:bg-white/[0.08]"
            >
              <Cast size={20} color={playingRemotely ? "#8B5CF6" : "white"} />
            </Pressable>

            <ServerStatusIndicator
              size={20}
              color="white"
              icon="server"
              onPress={openServerConnectionDetailsSheet}
            />

            <Pressable
              hitSlop={12}
              accessibilityRole="button"
              accessibilityLabel="Settings"
              onPress={handleSettingsPress}
              className="p-1 rounded-full items-center justify-center active:bg-white/[0.08]"
            >
              <Settings size={20} color="white" />
            </Pressable>
          </HStack>
        </HStack>
      </Box>
    </Box>
  );
}

export default memo(OfflineHeader);
