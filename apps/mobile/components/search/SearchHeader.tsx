import { useRouter } from "expo-router";
import Cast from "lucide-react-native/dist/esm/icons/cast.mjs";
import Search from "lucide-react-native/dist/esm/icons/search.mjs";
import Settings from "lucide-react-native/dist/esm/icons/settings.mjs";
import { memo } from "react";
import { useTranslation } from "react-i18next";
import { Pressable } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import ServerStatusIndicator from "@/components/auth/ServerStatusIndicator";
import { openOutputSheet } from "@/components/player/OutputSheet";
import { openServerConnectionDetailsSheet } from "@/components/player/ServerConnectionDetailsSheet";
import { Box } from "@/components/ui/box";
import { HStack } from "@/components/ui/hstack";
import { Text } from "@/components/ui/text";
import { useCapabilities } from "@/hooks/useCapabilities";
import { useIsOnline } from "@/hooks/useIsOnline";
import useCast from "@/stores/cast";
import useJukebox from "@/stores/jukebox";
import useUpnp from "@/stores/upnp";

export interface SearchHeaderProps {
  onSearchPress?: () => void;
}

function SearchHeader({ onSearchPress }: SearchHeaderProps) {
  const router = useRouter();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const capabilities = useCapabilities();
  const isOnline = useIsOnline();
  const jukeboxActive = useJukebox((s) => s.active);
  const upnpConnected = useUpnp((s) => s.connected);
  const casting = useCast((s) => s.active);
  const playingRemotely = jukeboxActive || upnpConnected || casting;
  const hasOutputs = capabilities.jukebox || capabilities.remoteStreamableUrl;

  const handleSettingsPress = () => {
    router.push("/settings");
  };

  const handleInputPress =
    onSearchPress ??
    (() => {
      router.navigate("/(app)/(tabs)/(search)/recent-searches");
    });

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
          paddingHorizontal: 12,
          paddingVertical: 8,
          elevation: 4,
          shadowColor: "#000",
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: 0.25,
          shadowRadius: 10,
        }}
      >
        <HStack className="items-center justify-between">
          {/* Integrated Search Input on the LEFT */}
          <Pressable
            onPress={handleInputPress}
            style={{
              flex: 1,
              height: 40,
              backgroundColor: "rgba(24, 18, 36, 0.65)",
              borderRadius: 20,
              borderWidth: 1,
              borderColor: "rgba(139, 92, 246, 0.35)",
              flexDirection: "row",
              alignItems: "center",
              paddingHorizontal: 12,
              marginRight: 12,
            }}
            accessibilityRole="search"
            accessibilityLabel={t("app.search.title", {
              defaultValue: "Search",
            })}
            accessibilityHint="Tap to search songs, albums, artists and genres"
          >
            <Search size={18} color="#C4B5FD" />
            <Text
              style={{
                color: "#9CA3AF",
                fontSize: 15,
                marginLeft: 10,
                flex: 1,
              }}
            >
              {t("app.search.title", { defaultValue: "Search" })}
            </Text>
          </Pressable>

          {/* Action Icons on the RIGHT */}
          <HStack className="items-center gap-x-2.5">
            {hasOutputs && (
              <Pressable
                hitSlop={12}
                disabled={!isOnline}
                style={{ opacity: isOnline ? 1 : 0.6 }}
                className="p-1 rounded-full active:bg-white/[0.08]"
                onPress={openOutputSheet}
                accessibilityRole="button"
                accessibilityLabel="Cast or output device"
              >
                <Cast size={20} color={playingRemotely ? "#8B5CF6" : "white"} />
              </Pressable>
            )}

            <ServerStatusIndicator
              size={20}
              color="white"
              icon="server"
              onPress={openServerConnectionDetailsSheet}
            />

            <Pressable
              hitSlop={12}
              className="p-1 rounded-full active:bg-white/[0.08]"
              onPress={handleSettingsPress}
              accessibilityRole="button"
              accessibilityLabel="Settings"
            >
              <Settings size={20} color="white" />
            </Pressable>
          </HStack>
        </HStack>
      </Box>
    </Box>
  );
}

export default memo(SearchHeader);
